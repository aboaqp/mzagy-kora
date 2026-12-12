import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { fetchLeagueStandings, ProxyRequestError, type ProxyErrorCode } from '../data/client';
import type { PublicLeaguesRepository } from '../db/groupsRepository';
import { useLocale } from '../i18n/LocaleProvider';
import { addPublicLeague, type AddPublicLeagueResult } from '../leagues/addPublicLeague';
import {
  canGoToNextStandingsPage,
  canGoToPreviousStandingsPage,
  PUBLIC_LEAGUES_VERIFIED,
} from '../leagues/leagueStandings';

type AddLeagueErrorView =
  | { kind: 'parse'; error: 'empty' | 'not_integer' | 'out_of_range' }
  | { kind: 'duplicate' }
  | { kind: 'proxy'; code: ProxyErrorCode };

function errorMessageKey(error: AddLeagueErrorView): string {
  if (error.kind === 'parse') return `dashboard.leagues.errors.${error.error}`;
  if (error.kind === 'proxy') return `teams.states.${error.code}`;
  return 'dashboard.leagues.errors.duplicate';
}

function toErrorView(result: AddPublicLeagueResult): AddLeagueErrorView | null {
  switch (result.outcome) {
    case 'added':
      return null;
    case 'parse_error':
      return { kind: 'parse', error: result.error };
    case 'duplicate':
      return { kind: 'duplicate' };
    case 'proxy_error':
      return { kind: 'proxy', code: result.code };
  }
}

function standingsErrorKey(code: ProxyErrorCode): string {
  return code === 'method_not_allowed'
    ? 'teams.states.unavailable_source'
    : `teams.states.${code}`;
}

const inputClass =
  'w-full min-h-11 rounded-xl border border-line bg-canvas px-3.5 py-2 text-base text-ink placeholder:text-muted';
const primaryButtonClass =
  'inline-flex min-h-11 items-center justify-center rounded-xl bg-accent-bg px-4 py-2 text-sm font-bold text-on-accent transition motion-safe:hover:-translate-y-px motion-safe:active:scale-95 disabled:opacity-60';
const secondaryButtonClass =
  'inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink transition motion-safe:hover:border-accent motion-safe:active:scale-95 disabled:opacity-60';

// Public FPL leagues (D-34): only rendered when the verified flag is on.
// When off, the section is absent entirely — no placeholder, no dead
// button. Standings are paged by has_next with a hard cap of 5 pages;
// total_pages is absent from the verified shape and is never read.
// club_badge_src is tolerated by the schema but badge images are not
// rendered in this phase.
export function PublicLeaguesSection({
  repository,
  fetchImpl,
  enabled = PUBLIC_LEAGUES_VERIFIED,
}: {
  repository: PublicLeaguesRepository;
  fetchImpl?: typeof fetch;
  enabled?: boolean;
}) {
  const { t } = useLocale();
  const queryClient = useQueryClient();

  const [leagueIdInput, setLeagueIdInput] = useState('');
  const [addError, setAddError] = useState<AddLeagueErrorView | null>(null);
  const [activeLeagueId, setActiveLeagueId] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const cachedNameRef = useRef<string | null>(null);

  const leaguesQuery = useQuery({
    queryKey: ['publicLeagues'],
    queryFn: () => repository.listPublicLeagues(),
    enabled,
  });
  const savedLeagues = leaguesQuery.data ?? [];

  const standingsQuery = useQuery({
    queryKey: ['leagueStandings', activeLeagueId, page],
    queryFn: () => {
      if (activeLeagueId === null) {
        throw new Error('No active league');
      }
      return fetchLeagueStandings(activeLeagueId, page, fetchImpl);
    },
    enabled: enabled && activeLeagueId !== null,
  });

  const activeStandings = standingsQuery.data;
  const cachedLeagueName = activeStandings?.league.name;
  useEffect(() => {
    if (activeLeagueId === null || cachedLeagueName === undefined) return;
    const marker = `${activeLeagueId}:${cachedLeagueName}`;
    if (cachedNameRef.current === marker) return;
    cachedNameRef.current = marker;
    void repository
      .savePublicLeague(activeLeagueId, cachedLeagueName)
      .then(() => {
        void queryClient.invalidateQueries({ queryKey: ['publicLeagues'] });
      })
      .catch(() => {
        // Caching the name is best-effort; standings still display.
      });
  }, [activeLeagueId, cachedLeagueName, queryClient, repository]);

  const addMutation = useMutation({
    mutationFn: (rawLeagueId: string) =>
      addPublicLeague(rawLeagueId, { repository, fetchImpl }),
    onSuccess: (result) => {
      setAddError(toErrorView(result));
      if (result.outcome === 'added') {
        setLeagueIdInput('');
        setActiveLeagueId(result.league.leagueId);
        setPage(1);
        cachedNameRef.current = `${result.league.leagueId}:${result.league.name ?? ''}`;
        void queryClient.invalidateQueries({ queryKey: ['publicLeagues'] });
      }
    },
    onError: () => {
      setAddError({ kind: 'proxy', code: 'unavailable_source' });
    },
  });

  const removeMutation = useMutation({
    mutationFn: (leagueId: number) => repository.removePublicLeague(leagueId),
    onSuccess: (_result, leagueId) => {
      if (activeLeagueId === leagueId) {
        setActiveLeagueId(null);
        setPage(1);
      }
      void queryClient.invalidateQueries({ queryKey: ['publicLeagues'] });
    },
  });

  if (!enabled) {
    return null;
  }

  const selectLeague = (leagueId: number) => {
    setActiveLeagueId(leagueId);
    setPage(1);
  };

  const entries = activeStandings?.standings.results ?? [];
  const hasNext = activeStandings?.standings.has_next ?? false;

  return (
    <section
      aria-labelledby="public-leagues-title"
      className="app-card-gradient relative overflow-hidden rounded-2xl border border-line p-5 shadow-sm md:p-6"
    >
      <span className="inline-flex min-h-11 items-center rounded-full border border-neon-b-deep bg-canvas px-4 py-2 text-sm font-bold text-ink">
        {t('dashboard.leagues.sectionLabel')}
      </span>
      <h2 id="public-leagues-title" className="mt-4 text-xl font-bold">
        {t('dashboard.leagues.title')}
      </h2>
      <p className="mt-2 max-w-prose leading-relaxed text-muted">
        {t('dashboard.leagues.intro')}
      </p>

      <form
        className="mt-5 flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          setAddError(null);
          addMutation.mutate(leagueIdInput);
        }}
      >
        <div>
          <label htmlFor="public-league-id" className="mb-2 block text-sm font-bold">
            {t('dashboard.leagues.leagueIdLabel')}
          </label>
          <input
            id="public-league-id"
            type="text"
            inputMode="numeric"
            dir="ltr"
            autoComplete="off"
            value={leagueIdInput}
            placeholder={t('dashboard.leagues.leagueIdPlaceholder')}
            onChange={(event) => setLeagueIdInput(event.target.value)}
            className={inputClass}
            aria-describedby="public-league-id-hint"
          />
          <p id="public-league-id-hint" className="mt-1.5 text-sm text-muted">
            {t('dashboard.leagues.leagueIdHint')}
          </p>
        </div>
        <button
          type="submit"
          disabled={addMutation.isPending}
          className={primaryButtonClass}
        >
          {addMutation.isPending
            ? t('dashboard.leagues.adding')
            : t('dashboard.leagues.addButton')}
        </button>
      </form>

      {addError && (
        <div role="alert" className="mt-4 rounded-xl border border-line bg-canvas p-4">
          <p className="leading-relaxed">{t(errorMessageKey(addError))}</p>
        </div>
      )}

      <h3 className="mt-6 text-lg font-bold">{t('dashboard.leagues.savedTitle')}</h3>
      {leaguesQuery.isPending ? (
        <div aria-busy="true" role="status" className="mt-3">
          <span className="sr-only">{t('dashboard.leagues.loading')}</span>
          <div
            aria-hidden="true"
            className="h-20 rounded-2xl border border-line bg-canvas motion-safe:animate-pulse"
          />
        </div>
      ) : leaguesQuery.isError ? (
        <div role="alert" className="mt-3 rounded-xl border border-line bg-canvas p-4">
          <p className="leading-relaxed">{t('dashboard.leagues.loadError')}</p>
          <button
            type="button"
            onClick={() => void leaguesQuery.refetch()}
            className={`${secondaryButtonClass} mt-3`}
          >
            {t('dashboard.leagues.retry')}
          </button>
        </div>
      ) : savedLeagues.length === 0 ? (
        <div className="mt-3 rounded-2xl border border-line bg-canvas p-5 text-center">
          <p className="text-lg font-bold">{t('dashboard.leagues.noLeaguesTitle')}</p>
          <p className="mx-auto mt-2 max-w-prose leading-relaxed text-muted">
            {t('dashboard.leagues.noLeaguesBody')}
          </p>
        </div>
      ) : (
        <ul className="mt-3 flex flex-col gap-3">
          {savedLeagues.map((league) => {
            const isActive = league.leagueId === activeLeagueId;
            const leagueButtonLabel = t('dashboard.leagues.viewLeagueNamed').replace(
              '{id}',
              String(league.leagueId),
            );
            const removeLeagueLabel = t('dashboard.leagues.removeLeagueNamed').replace(
              '{id}',
              String(league.leagueId),
            );
            return (
              <li
                key={league.leagueId}
                className="rounded-2xl border border-line bg-canvas p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="break-words text-lg font-bold leading-snug [overflow-wrap:anywhere]">
                      {league.name ?? t('dashboard.leagues.leagueIdLabel')}{' '}
                      <span dir="ltr" className="font-bold text-ink [unicode-bidi:isolate]">
                        {league.leagueId}
                      </span>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      aria-label={leagueButtonLabel}
                      aria-pressed={isActive}
                      onClick={() => selectLeague(league.leagueId)}
                      className={isActive ? primaryButtonClass : secondaryButtonClass}
                    >
                      {t('dashboard.leagues.viewLeague')}
                    </button>
                    <button
                      type="button"
                      aria-label={removeLeagueLabel}
                      onClick={() => removeMutation.mutate(league.leagueId)}
                      className={secondaryButtonClass}
                    >
                      {t('dashboard.leagues.removeLeague')}
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {activeLeagueId !== null && (
        <div className="mt-6">
          {standingsQuery.isPending ? (
            <div aria-busy="true" role="status">
              <span className="sr-only">{t('dashboard.leagues.loading')}</span>
              <div aria-hidden="true" className="flex flex-col gap-3">
                {[0, 1, 2].map((index) => (
                  <div
                    key={index}
                    className="h-20 rounded-2xl border border-line bg-canvas motion-safe:animate-pulse"
                  />
                ))}
              </div>
            </div>
          ) : standingsQuery.isError ? (
            <div role="alert" className="rounded-xl border border-line bg-canvas p-4">
              <p className="leading-relaxed">
                {standingsQuery.error instanceof ProxyRequestError
                  ? t(standingsErrorKey(standingsQuery.error.code))
                  : t('dashboard.leagues.loadError')}
              </p>
              <button
                type="button"
                onClick={() => void standingsQuery.refetch()}
                className={`${secondaryButtonClass} mt-3`}
              >
                {t('dashboard.leagues.retry')}
              </button>
            </div>
          ) : activeStandings ? (
            <>
              <h3 className="break-words text-lg font-bold leading-snug [overflow-wrap:anywhere]">
                {activeStandings.league.name}{' '}
                <span dir="ltr" className="font-bold text-muted [unicode-bidi:isolate]">
                  {activeStandings.league.id}
                </span>
              </h3>
              {entries.length === 0 ? (
                <div className="mt-3 rounded-2xl border border-line bg-canvas p-5 text-center">
                  <p className="text-lg font-bold">{t('dashboard.leagues.emptyTitle')}</p>
                  <p className="mx-auto mt-2 max-w-prose leading-relaxed text-muted">
                    {t('dashboard.leagues.emptyBody')}
                  </p>
                </div>
              ) : (
                <ul className="mt-3 flex flex-col gap-3">
                  {entries.map((entry) => (
                    <li
                      key={`${entry.entry}-${entry.rank_sort}`}
                      className="rounded-2xl border border-line bg-canvas p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="break-words text-lg font-bold leading-snug [overflow-wrap:anywhere]">
                            {entry.entry_name}
                          </p>
                          <p className="mt-1 break-words leading-relaxed text-muted [overflow-wrap:anywhere]">
                            <span className="font-bold">{`${t('dashboard.leagues.columns.manager')}: `}</span>
                            {entry.player_name}
                          </p>
                        </div>
                        <span
                          dir="ltr"
                          className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm font-bold [unicode-bidi:isolate]"
                        >
                          {entry.rank}
                        </span>
                      </div>
                      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                        <div>
                          <dt className="font-bold text-muted">
                            {t('dashboard.leagues.columns.rank')}
                          </dt>
                          <dd dir="ltr" className="mt-1 text-base font-bold [unicode-bidi:isolate]">
                            {entry.rank}
                          </dd>
                        </div>
                        <div>
                          <dt className="font-bold text-muted">
                            {t('dashboard.leagues.columns.eventTotal')}
                          </dt>
                          <dd dir="ltr" className="mt-1 text-base font-bold [unicode-bidi:isolate]">
                            {entry.event_total}
                          </dd>
                        </div>
                        <div>
                          <dt className="font-bold text-muted">
                            {t('dashboard.leagues.columns.total')}
                          </dt>
                          <dd dir="ltr" className="mt-1 text-base font-bold [unicode-bidi:isolate]">
                            {entry.total}
                          </dd>
                        </div>
                        <div>
                          <dt className="font-bold text-muted">
                            {t('dashboard.leagues.columns.team')}
                          </dt>
                          <dd dir="ltr" className="mt-1 text-base font-bold [unicode-bidi:isolate]">
                            {entry.entry}
                          </dd>
                        </div>
                      </dl>
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={!canGoToPreviousStandingsPage(page)}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  className={secondaryButtonClass}
                >
                  {t('dashboard.leagues.previous')}
                </button>
                <p className="text-base font-bold">
                  {t('dashboard.leagues.pageLabel')
                    .split('{page}')
                    .reduce<React.ReactNode[]>((nodes, part, index) => {
                      if (index > 0) {
                        nodes.push(
                          <span
                            key={`page-number-${index}`}
                            dir="ltr"
                            className="font-bold [unicode-bidi:isolate]"
                          >
                            {page}
                          </span>,
                        );
                      }
                      if (part) nodes.push(part);
                      return nodes;
                    }, [])}
                </p>
                <button
                  type="button"
                  disabled={!canGoToNextStandingsPage(page, hasNext)}
                  onClick={() =>
                    setPage((current) =>
                      Math.min(5, current + 1),
                    )
                  }
                  className={secondaryButtonClass}
                >
                  {t('dashboard.leagues.next')}
                </button>
              </div>
            </>
          ) : null}
        </div>
      )}
    </section>
  );
}
