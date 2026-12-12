import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  fetchBootstrapStatic,
  fetchEntryHistory,
  ProxyRequestError,
  type ProxyErrorCode,
} from '../data/client';
import { isDemoTeamId } from '../data/provider';
import type { TeamRecord } from '../db/database';
import {
  getRepository,
  type TeamsRepository,
} from '../db/teamsRepository';
import { HistoryChartTable, type HistoryViewMode } from '../history/HistoryView';
import {
  completedHistoryPoints,
  selectHistoryRange,
  type HistoryRange,
} from '../history/historyModel';
import { useLocale } from '../i18n/LocaleProvider';

const selectClass =
  'w-full min-h-11 rounded-xl border border-line bg-canvas px-3.5 py-2 text-base text-ink';
const secondaryButtonClass =
  'inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink transition motion-safe:hover:border-accent motion-safe:active:scale-95 disabled:opacity-60';

function parsePositiveIntParam(raw: string | null): number | null {
  if (raw === null || !/^[0-9]+$/.test(raw)) return null;
  const value = Number(raw);
  return Number.isSafeInteger(value) && value >= 1 ? value : null;
}

function errorStateKey(error: unknown): string {
  if (error instanceof ProxyRequestError) {
    const code: ProxyErrorCode = error.code;
    return code === 'method_not_allowed'
      ? 'teams.states.unavailable_source'
      : `teams.states.${code}`;
  }
  return 'teams.states.unavailable_source';
}

export function HistoryPage({
  repository,
  fetchImpl,
}: {
  repository?: Pick<TeamsRepository, 'listTeams'>;
  fetchImpl?: typeof fetch;
} = {}) {
  const { t } = useLocale();
  const repo = repository ?? getRepository();
  const [searchParams, setSearchParams] = useSearchParams();
  const [range, setRange] = useState<HistoryRange>('last5');

  const teamsQuery = useQuery({
    queryKey: ['teams'],
    queryFn: () => repo.listTeams(),
  });
  const bootstrapQuery = useQuery({
    queryKey: ['bootstrapStatic'],
    queryFn: () => fetchBootstrapStatic(fetchImpl),
  });

  const teams: TeamRecord[] = teamsQuery.data ?? [];
  const bootstrapEvents = bootstrapQuery.data?.events;
  // Round state must be verified before anything is plotted: a bootstrap
  // error, or a body without usable events, keeps "Round state
  // unavailable" and the history route is not even fetched (mirrors the
  // M3 gameweek page gating). Completion is never derived from dates.
  const roundStateAvailable =
    bootstrapQuery.isSuccess &&
    bootstrapEvents !== undefined &&
    bootstrapEvents.length > 0;

  const teamParam = parsePositiveIntParam(searchParams.get('team'));
  const selectedTeam: TeamRecord | undefined =
    teams.find((team) => team.teamId === teamParam) ?? teams[0];
  const selectedTeamId = selectedTeam?.teamId ?? null;
  const isDemoSelected =
    selectedTeamId !== null && isDemoTeamId(selectedTeamId);

  const view: HistoryViewMode =
    searchParams.get('view') === 'table' ? 'table' : 'chart';

  const canFetchHistory =
    selectedTeamId !== null && !isDemoSelected && roundStateAvailable;

  const historyQuery = useQuery({
    queryKey: ['entryHistory', selectedTeamId],
    queryFn: () => fetchEntryHistory(selectedTeamId as number, fetchImpl),
    enabled: canFetchHistory,
  });

  function updateParams(next: {
    team?: number | null;
    view?: HistoryViewMode;
  }) {
    const params = new URLSearchParams(searchParams);
    if (next.team !== undefined) {
      if (next.team !== null) params.set('team', String(next.team));
      else params.delete('team');
    }
    if (next.view !== undefined) params.set('view', next.view);
    setSearchParams(params, { replace: true });
  }

  const completed = historyQuery.data
    ? completedHistoryPoints(historyQuery.data.current, bootstrapEvents)
    : [];
  const selection =
    historyQuery.data && completed.length > 0
      ? selectHistoryRange(completed, range)
      : null;

  const isLoadingData =
    !isDemoSelected &&
    selectedTeamId !== null &&
    (bootstrapQuery.isPending ||
      (canFetchHistory && historyQuery.isPending));

  return (
    <section
      aria-labelledby="history-title"
      className="app-card-gradient relative overflow-hidden rounded-2xl border border-line p-6 shadow-sm md:p-8"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-neon-a via-accent to-neon-b"
      />
      <div className="relative">
        <h1 id="history-title" className="text-3xl font-bold leading-tight">
          {t('history.title')}
        </h1>
        <p className="mt-3 max-w-prose leading-relaxed text-muted">
          {t('history.description')}
        </p>

        {teamsQuery.isPending ? (
          <div aria-busy="true" role="status" className="mt-5">
            <span className="sr-only">{t('teams.states.loading')}</span>
            <div
              aria-hidden="true"
              className="h-24 rounded-2xl border border-line bg-canvas motion-safe:animate-pulse"
            />
          </div>
        ) : teamsQuery.isError ? (
          <div role="alert" className="mt-5 rounded-xl border border-line bg-canvas p-4">
            <p className="leading-relaxed">{t('teams.states.error')}</p>
            <button
              type="button"
              onClick={() => void teamsQuery.refetch()}
              className={`${secondaryButtonClass} mt-3`}
            >
              {t('teams.retry')}
            </button>
          </div>
        ) : teams.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-line bg-canvas p-5 text-center">
            <p className="text-lg font-bold">{t('history.noTeamsTitle')}</p>
            <p className="mx-auto mt-2 max-w-prose leading-relaxed text-muted">
              {t('history.noTeamsBody')}
            </p>
            <Link to="/teams" className={`${secondaryButtonClass} mt-3`}>
              {t('nav.teams')}
            </Link>
          </div>
        ) : (
          <>
            <div className="mt-5 grid grid-cols-1 gap-4 min-[420px]:grid-cols-2">
              <div>
                <label
                  htmlFor="history-team"
                  className="mb-2 block text-sm font-bold"
                >
                  {t('history.selectTeam')}
                </label>
                <select
                  id="history-team"
                  aria-label={t('history.selectTeam')}
                  value={selectedTeamId === null ? '' : String(selectedTeamId)}
                  onChange={(event) =>
                    updateParams({ team: Number(event.target.value) })
                  }
                  className={selectClass}
                >
                  {teams.map((team) => (
                    <option key={team.teamId} value={String(team.teamId)}>
                      {`${team.nickname ?? t('teams.unnamedTeam')} (${team.teamId})`}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="history-range"
                  className="mb-2 block text-sm font-bold"
                >
                  {t('history.selectRange')}
                </label>
                <select
                  id="history-range"
                  aria-label={t('history.selectRange')}
                  value={range}
                  onChange={(event) =>
                    setRange(event.target.value as HistoryRange)
                  }
                  className={selectClass}
                >
                  <option value="last5">{t('history.rangeLast5')}</option>
                  <option value="last10">{t('history.rangeLast10')}</option>
                  <option value="full">{t('history.rangeFull')}</option>
                </select>
              </div>
            </div>

            {!roundStateAvailable &&
              !bootstrapQuery.isPending &&
              !isDemoSelected && (
                <p className="mt-3 text-sm font-semibold">
                  {t('history.roundStateUnavailable')}
                </p>
              )}

            {isDemoSelected && (
              <div className="mt-5 flex flex-col gap-2">
                <p className="inline-flex min-h-11 items-center rounded-full border border-neon-b-deep bg-canvas px-4 py-2 text-sm font-bold">
                  {t('teams.demoLabel')}
                </p>
                <p role="alert" className="leading-relaxed">
                  {t('teams.states.unavailable_source')}
                </p>
              </div>
            )}

            {!isDemoSelected && isLoadingData && (
              <div aria-busy="true" role="status" className="mt-5">
                <span className="sr-only">{t('history.loading')}</span>
                <div
                  aria-hidden="true"
                  className="h-24 rounded-2xl border border-line bg-canvas motion-safe:animate-pulse"
                />
              </div>
            )}

            {!isDemoSelected && historyQuery.isError && (
              <div
                role="alert"
                className="mt-5 rounded-xl border border-line bg-canvas p-4"
              >
                <p className="leading-relaxed">
                  {t(errorStateKey(historyQuery.error))}
                </p>
                <button
                  type="button"
                  onClick={() => void historyQuery.refetch()}
                  className={`${secondaryButtonClass} mt-3`}
                >
                  {t('teams.retry')}
                </button>
              </div>
            )}

            {!isDemoSelected &&
              historyQuery.isSuccess &&
              roundStateAvailable &&
              completed.length === 0 && (
                <div className="mt-5 rounded-2xl border border-line bg-canvas p-5 text-center">
                  <p className="text-lg font-bold">{t('history.emptyTitle')}</p>
                  <p className="mx-auto mt-2 max-w-prose leading-relaxed text-muted">
                    {t('history.emptyBody')}
                  </p>
                </div>
              )}

            {selection && (
              <div className="mt-5">
                <HistoryChartTable
                  points={selection.points}
                  view={view}
                  onViewChange={(nextView) => updateParams({ view: nextView })}
                  partial={selection.partial}
                />
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
