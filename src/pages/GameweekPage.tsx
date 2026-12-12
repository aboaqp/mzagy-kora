import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import {
  fetchBootstrapStatic,
  fetchEntryHistory,
  fetchEntryPicks,
  fetchLive,
  ProxyRequestError,
  type ProxyErrorCode,
} from '../data/client';
import { isDemoTeamId } from '../data/provider';
import type { TeamRecord } from '../db/database';
import {
  getRepository,
  type TeamsRepository,
} from '../db/teamsRepository';
import { GameweekView } from '../gameweek/GameweekView';
import { computeGameweek } from '../gameweek/computeGameweek';
import {
  defaultGameweek,
  gameweekStateFor,
  selectableGameweeks,
} from '../gameweek/selection';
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

export function GameweekPage({
  repository,
  fetchImpl,
}: {
  repository?: Pick<TeamsRepository, 'listTeams'>;
  fetchImpl?: typeof fetch;
} = {}) {
  const { t } = useLocale();
  const repo = repository ?? getRepository();
  const [searchParams, setSearchParams] = useSearchParams();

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
  const started = selectableGameweeks(bootstrapEvents);
  const roundStateAvailable =
    bootstrapQuery.isSuccess &&
    bootstrapEvents !== undefined &&
    bootstrapEvents.length > 0;

  const teamParam = parsePositiveIntParam(searchParams.get('team'));
  const selectedTeam: TeamRecord | undefined =
    teams.find((team) => team.teamId === teamParam) ?? teams[0];

  const gwParam = parsePositiveIntParam(searchParams.get('gw'));
  const selectedGameweek: number | null =
    gwParam !== null && gwParam >= 1 && gwParam <= 38 && started.includes(gwParam)
      ? gwParam
      : defaultGameweek(bootstrapEvents);

  const selectedTeamId = selectedTeam?.teamId ?? null;
  const isDemoSelected =
    selectedTeamId !== null && isDemoTeamId(selectedTeamId);
  const canFetch =
    selectedTeamId !== null &&
    selectedGameweek !== null &&
    !isDemoSelected;

  const picksQuery = useQuery({
    queryKey: ['gameweekPicks', selectedTeamId, selectedGameweek],
    queryFn: () => fetchEntryPicks(selectedTeamId as number, selectedGameweek as number, fetchImpl),
    enabled: canFetch,
  });
  const liveQuery = useQuery({
    queryKey: ['gameweekLive', selectedGameweek],
    queryFn: () => fetchLive(selectedGameweek as number, fetchImpl),
    enabled: canFetch,
  });
  // History supplies the official total + transfer cost for the
  // selected gameweek. Its failure degrades to the labelled
  // unavailable fallbacks (official/cost unavailable, provisional)
  // while picks+live still render; a picks/live failure (including
  // zod validation) shows the unavailable_source state instead.
  const historyQuery = useQuery({
    queryKey: ['entryHistory', selectedTeamId],
    queryFn: () => fetchEntryHistory(selectedTeamId as number, fetchImpl),
    enabled: canFetch,
  });

  function updateParams(nextTeamId: number | null, nextGameweek: number | null) {
    const next = new URLSearchParams(searchParams);
    if (nextTeamId !== null) next.set('team', String(nextTeamId));
    else next.delete('team');
    if (nextGameweek !== null) next.set('gw', String(nextGameweek));
    else next.delete('gw');
    setSearchParams(next, { replace: true });
  }

  const historyEntry = historyQuery.data?.current.find(
    (entry) => entry.event === selectedGameweek,
  );
  const model =
    picksQuery.data && liveQuery.data && selectedGameweek !== null
      ? computeGameweek({
          picks: picksQuery.data.picks,
          liveElements: liveQuery.data.elements,
          bootstrapElements: bootstrapQuery.data?.elements ?? [],
          bootstrapElementTypes: bootstrapQuery.data?.element_types ?? [],
          transferCost: historyEntry?.event_transfers_cost ?? null,
          officialTotal: historyEntry?.total_points ?? null,
          roundState: gameweekStateFor(bootstrapEvents, selectedGameweek),
        })
      : null;

  const dataError =
    picksQuery.error ?? (liveQuery.isError ? liveQuery.error : null);
  const isLoadingData =
    !isDemoSelected &&
    selectedTeamId !== null &&
    selectedGameweek !== null &&
    (picksQuery.isPending || liveQuery.isPending);

  return (
    <section
      aria-labelledby="gameweek-title"
      className="app-card-gradient relative overflow-hidden rounded-2xl border border-line p-6 shadow-sm md:p-8"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-neon-a via-accent to-neon-b"
      />
      <div className="relative">
        <h1 id="gameweek-title" className="text-3xl font-bold leading-tight">
          {t('gameweek.title')}
        </h1>
        <p className="mt-3 max-w-prose leading-relaxed text-muted">
          {t('gameweek.description')}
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
            <p className="text-lg font-bold">{t('gameweek.noTeamsTitle')}</p>
            <p className="mx-auto mt-2 max-w-prose leading-relaxed text-muted">
              {t('gameweek.noTeamsBody')}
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
                  htmlFor="gameweek-team"
                  className="mb-2 block text-sm font-bold"
                >
                  {t('gameweek.selectTeam')}
                </label>
                <select
                  id="gameweek-team"
                  aria-label={t('gameweek.selectTeam')}
                  value={selectedTeamId === null ? '' : String(selectedTeamId)}
                  onChange={(event) =>
                    updateParams(Number(event.target.value), selectedGameweek)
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
                  htmlFor="gameweek-number"
                  className="mb-2 block text-sm font-bold"
                >
                  {t('gameweek.selectGameweek')}
                </label>
                <select
                  id="gameweek-number"
                  aria-label={t('gameweek.selectGameweek')}
                  value={selectedGameweek === null ? '' : String(selectedGameweek)}
                  disabled={!roundStateAvailable}
                  onChange={(event) =>
                    updateParams(selectedTeamId, Number(event.target.value))
                  }
                  className={selectClass}
                >
                  {selectedGameweek === null && (
                    <option value="" disabled>
                      {t('gameweek.selectGameweek')}
                    </option>
                  )}
                  {Array.from({ length: 38 }, (_unused, index) => index + 1).map(
                    (gameweek) => (
                      <option
                        key={gameweek}
                        value={String(gameweek)}
                        disabled={!started.includes(gameweek)}
                      >
                        {gameweek}
                      </option>
                    ),
                  )}
                </select>
              </div>
            </div>

            {!roundStateAvailable &&
              (bootstrapQuery.isSuccess ? (
                <p className="mt-3 text-sm font-semibold">
                  {t('gameweek.roundStateUnavailable')}
                </p>
              ) : bootstrapQuery.isError ? (
                <p className="mt-3 text-sm font-semibold">
                  {t('gameweek.roundStateUnavailable')}
                </p>
              ) : (
                <p role="status" className="mt-3 text-sm font-semibold">
                  {t('teams.states.loading')}
                </p>
              ))}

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
                <span className="sr-only">{t('gameweek.loading')}</span>
                <div
                  aria-hidden="true"
                  className="flex flex-col gap-3"
                >
                  {[0, 1].map((index) => (
                    <div
                      key={index}
                      className="h-24 rounded-2xl border border-line bg-canvas motion-safe:animate-pulse"
                    />
                  ))}
                </div>
              </div>
            )}

            {!isDemoSelected && dataError && (
              <div
                role="alert"
                className="mt-5 rounded-xl border border-line bg-canvas p-4"
              >
                <p className="leading-relaxed">{t(errorStateKey(dataError))}</p>
                <button
                  type="button"
                  onClick={() => {
                    void picksQuery.refetch();
                    void liveQuery.refetch();
                  }}
                  className={`${secondaryButtonClass} mt-3`}
                >
                  {t('teams.retry')}
                </button>
              </div>
            )}

            {model && <GameweekView model={model} />}
          </>
        )}
      </div>
    </section>
  );
}
