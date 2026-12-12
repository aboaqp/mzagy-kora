import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { DashboardIcon, TeamsIcon } from '../components/icons';
import {
  fetchBootstrapStatic,
  fetchEntry,
  ProxyRequestError,
  type ProxyErrorCode,
} from '../data/client';
import { isDemoTeamId } from '../data/provider';
import { aggregateOverallPoints, OVERALL_POINTS_FIELD_VERIFIED } from '../dashboard/aggregate';
import { resolveRoundState } from '../dashboard/roundState';
import type { GroupRecord, TeamRecord } from '../db/database';
import type { DashboardRepository } from '../db/dashboardRepository';
import { getDashboardRepository } from '../db/dashboardRepository';
import { GroupRepositoryError } from '../db/groupsRepository';
import { useLocale } from '../i18n/LocaleProvider';
import { PublicLeaguesSection } from './PublicLeaguesSection';

export type DashboardTeamRowState =
  | { kind: 'ready'; team: TeamRecord; points?: number }
  | { kind: 'loading'; team: TeamRecord }
  | { kind: 'error'; team: TeamRecord }
  | { kind: 'proxy_error'; team: TeamRecord; code: ProxyErrorCode };

const inputClass =
  'w-full min-h-11 rounded-xl border border-line bg-canvas px-3.5 py-2 text-base text-ink placeholder:text-muted';
const selectClass =
  'w-full min-h-11 rounded-xl border border-line bg-canvas px-3.5 py-2 text-base text-ink';
const primaryButtonClass =
  'inline-flex min-h-11 items-center justify-center rounded-xl bg-accent-bg px-4 py-2 text-sm font-bold text-on-accent transition motion-safe:hover:-translate-y-px motion-safe:active:scale-95 disabled:opacity-60';
const secondaryButtonClass =
  'inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink transition motion-safe:hover:border-accent motion-safe:active:scale-95 disabled:opacity-60';

function formatCount(template: string, values: Record<string, string | number>): string {
  let result = template;
  for (const [key, value] of Object.entries(values)) {
    result = result.split(`{${key}}`).join(String(value));
  }
  return result;
}

function groupErrorKey(error: unknown): string {
  if (error instanceof GroupRepositoryError) {
    return `dashboard.groups.errors.${error.code}`;
  }
  return 'dashboard.groups.errors.save_failed';
}

function rowStateMessageKey(row: DashboardTeamRowState): string {
  switch (row.kind) {
    case 'proxy_error':
      return row.code === 'method_not_allowed'
        ? 'teams.states.unavailable_source'
        : `teams.states.${row.code}`;
    case 'error':
      return 'teams.states.error';
    case 'loading':
      return 'teams.states.loading';
    case 'ready':
      return 'teams.states.loading';
  }
}

function teamDisplayName(
  team: TeamRecord,
  unnamedTeamLabel: string,
): string {
  return team.nickname ?? unnamedTeamLabel;
}

// One dashboard row. Rows are rendered independently, so a failing row
// (loading/error/proxy state for that team's entry fetch) never hides
// the others; an error row may carry its own retry for that team only.
// The official entry name is never rendered (M1 regime) — the row shows
// the local nickname plus the verified overall-points value when ready.
export function DashboardTeamRow({
  row,
  onRetry,
}: {
  row: DashboardTeamRowState;
  onRetry?: () => void;
}) {
  const { locale, t } = useLocale();
  const dateLocale = locale === 'ar' ? 'ar-u-nu-latn' : 'en';
  const formattedDate = new Intl.DateTimeFormat(dateLocale, {
    dateStyle: 'medium',
  }).format(new Date(row.team.createdAt));
  const demo = isDemoTeamId(row.team.teamId);

  return (
    <li className="rounded-2xl border border-line bg-canvas p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="break-words text-lg font-bold leading-snug [overflow-wrap:anywhere]">
            {teamDisplayName(row.team, t('teams.unnamedTeam'))}
          </h3>
          <p className="mt-1 text-sm text-muted">
            {t('teams.teamIdLabel')}:{' '}
            <span dir="ltr" className="font-bold text-ink [unicode-bidi:isolate]">
              {row.team.teamId}
            </span>
          </p>
          <p className="mt-1 text-sm text-muted">
            {t('teams.added')}{' '}
            <time dateTime={row.team.createdAt}>{formattedDate}</time>
          </p>
          {row.kind === 'ready' && row.points !== undefined && (
            <p className="mt-1 text-sm text-muted">
              {t('dashboard.aggregateTitle')}:{' '}
              <span dir="ltr" className="font-bold text-ink [unicode-bidi:isolate]">
                {row.points}
              </span>
            </p>
          )}
        </div>
        {demo && (
          <span className="inline-flex min-h-11 items-center rounded-full border border-neon-b-deep bg-surface px-3.5 py-1.5 text-sm font-bold">
            {t('teams.demoBadge')}
          </span>
        )}
      </div>

      {row.kind === 'loading' && (
        <div aria-busy="true" role="status" className="mt-3">
          <span className="sr-only">{t(rowStateMessageKey(row))}</span>
          <div
            aria-hidden="true"
            className="h-14 rounded-xl border border-line bg-surface motion-safe:animate-pulse"
          />
        </div>
      )}
      {(row.kind === 'error' || row.kind === 'proxy_error') && (
        <div role="alert" className="mt-3 rounded-xl border border-line bg-surface p-3">
          <p className="leading-relaxed">{t(rowStateMessageKey(row))}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className={`${secondaryButtonClass} mt-2`}
            >
              {t('teams.retry')}
            </button>
          )}
        </div>
      )}
    </li>
  );
}

export function DashboardTeamRows({
  rows,
  onRetryTeam,
}: {
  rows: DashboardTeamRowState[];
  onRetryTeam?: (teamId: number) => void;
}) {
  return (
    <ul className="mt-4 flex flex-col gap-3">
      {rows.map((row) => (
        <DashboardTeamRow
          key={row.team.teamId}
          row={row}
          onRetry={
            onRetryTeam ? () => onRetryTeam(row.team.teamId) : undefined
          }
        />
      ))}
    </ul>
  );
}

type IdentifiedGroup = GroupRecord & { id: number };

export function DashboardPage({
  repository,
  fetchImpl,
  publicLeaguesEnabled,
}: {
  repository?: DashboardRepository;
  fetchImpl?: typeof fetch;
  publicLeaguesEnabled?: boolean;
} = {}) {
  const { t } = useLocale();
  const queryClient = useQueryClient();
  const repo: DashboardRepository = repository ?? getDashboardRepository();

  const [searchParams, setSearchParams] = useSearchParams();
  const [groupNameInput, setGroupNameInput] = useState('');
  const [createErrorKey, setCreateErrorKey] = useState<string | null>(null);
  const [editingGroupId, setEditingGroupId] = useState<number | null>(null);
  const [editGroupValue, setEditGroupValue] = useState('');
  const [renameErrorKey, setRenameErrorKey] = useState<string | null>(null);
  const [confirmingDeleteGroupId, setConfirmingDeleteGroupId] = useState<
    number | null
  >(null);
  const [groupActionErrorKey, setGroupActionErrorKey] = useState<string | null>(
    null,
  );

  const teamsQuery = useQuery({
    queryKey: ['teams'],
    queryFn: () => repo.listTeams(),
  });
  const groupsQuery = useQuery({
    queryKey: ['groups'],
    queryFn: () => repo.listGroups(),
  });
  const membershipsQuery = useQuery({
    queryKey: ['memberships'],
    queryFn: () => repo.listMemberships(),
  });
  // Verified round-state source (bootstrap events, D-20): on error the
  // query stays in error state and the resolver input is absent, so the
  // UI keeps "Round state unavailable" and never shows "live" (D-21).
  const bootstrapQuery = useQuery({
    queryKey: ['bootstrapStatic'],
    queryFn: () => fetchBootstrapStatic(fetchImpl),
  });

  const invalidateGroups = () => {
    void queryClient.invalidateQueries({ queryKey: ['groups'] });
    void queryClient.invalidateQueries({ queryKey: ['memberships'] });
  };

  const createGroupMutation = useMutation({
    mutationFn: (rawName: string) => repo.createGroup(rawName),
    onSuccess: () => {
      setGroupNameInput('');
      setCreateErrorKey(null);
      invalidateGroups();
    },
    onError: (error) => {
      setCreateErrorKey(groupErrorKey(error));
    },
  });

  const renameGroupMutation = useMutation({
    mutationFn: (input: { groupId: number; rawName: string }) =>
      repo.renameGroup(input.groupId, input.rawName),
    onSuccess: () => {
      setEditingGroupId(null);
      setRenameErrorKey(null);
      invalidateGroups();
    },
    onError: (error) => {
      setRenameErrorKey(groupErrorKey(error));
    },
  });

  const deleteGroupMutation = useMutation({
    mutationFn: (groupId: number) => repo.deleteGroup(groupId),
    onSuccess: (_result, groupId) => {
      setConfirmingDeleteGroupId(null);
      if (editingGroupId === groupId) {
        setEditingGroupId(null);
      }
      if (searchParams.get('group') === String(groupId)) {
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete('group');
        setSearchParams(nextParams, { replace: true });
      }
      invalidateGroups();
    },
    onError: () => {
      setGroupActionErrorKey('dashboard.groups.errors.save_failed');
    },
  });

  const assignMutation = useMutation({
    mutationFn: (input: { groupId: number; teamId: number; assigned: boolean }) =>
      input.assigned
        ? repo.assignTeamToGroup(input.groupId, input.teamId)
        : repo.unassignTeamFromGroup(input.groupId, input.teamId),
    onSuccess: () => {
      setGroupActionErrorKey(null);
      void queryClient.invalidateQueries({ queryKey: ['memberships'] });
    },
    onError: () => {
      setGroupActionErrorKey('dashboard.groups.errors.save_failed');
    },
  });

  const teams = teamsQuery.data ?? [];
  const groups: IdentifiedGroup[] = (groupsQuery.data ?? []).filter(
    (group): group is IdentifiedGroup => typeof group.id === 'number',
  );
  const memberships = membershipsQuery.data ?? [];

  // Filter state lives in the URL (?group=<id>) so it is visible and
  // survives in-session navigation away from and back to the dashboard.
  const rawGroupParam = searchParams.get('group');
  const parsedGroupId =
    rawGroupParam !== null && /^[0-9]+$/.test(rawGroupParam)
      ? Number(rawGroupParam)
      : null;
  const effectiveGroupId =
    parsedGroupId !== null &&
    groups.some((group) => group.id === parsedGroupId)
      ? parsedGroupId
      : groupsQuery.isPending && parsedGroupId !== null
        ? parsedGroupId
        : null;

  function updateGroupParam(nextGroupId: number | null): void {
    const nextParams = new URLSearchParams(searchParams);
    if (nextGroupId === null) {
      nextParams.delete('group');
    } else {
      nextParams.set('group', String(nextGroupId));
    }
    setSearchParams(nextParams, { replace: true });
  }

  const selectedTeams =
    effectiveGroupId === null
      ? teams
      : teams.filter((team) =>
          memberships.some(
            (row) => row.groupId === effectiveGroupId && row.teamId === team.teamId,
          ),
        );

  // Per-team verified overall points (summary_overall_points): each
  // selected non-demo team fetches its own entry through the proxy, so
  // one failing team stays an isolated row state and counts as missing
  // in the aggregate (partial). Demo-range IDs are never sent to the
  // real proxy (M1 invariant) and count as missing rather than as a
  // synthetic value. A validated entry whose required field is absent
  // fails schema validation upstream in the client and likewise counts
  // as missing. The official entry name is extracted by nobody here:
  // only summary_overall_points is read.
  const fetchableTeams = selectedTeams.filter(
    (team) => !isDemoTeamId(team.teamId),
  );
  const entryQueries = useQueries({
    queries: fetchableTeams.map((team) => ({
      queryKey: ['entry', team.teamId],
      queryFn: () => fetchEntry(team.teamId, fetchImpl),
    })),
  });
  const entryQueryByTeamId = new Map(
    fetchableTeams.map((team, index) => [team.teamId, entryQueries[index]]),
  );
  const aggregate = aggregateOverallPoints(
    selectedTeams.map((team) => {
      if (isDemoTeamId(team.teamId)) return null;
      const query = entryQueryByTeamId.get(team.teamId);
      return query?.isSuccess ? query.data.summary_overall_points : null;
    }),
  );
  const aggregatePending = entryQueries.some((query) => query.isPending);
  const roundState = resolveRoundState(bootstrapQuery.data?.events);

  return (
    <div className="flex flex-col gap-5">
      <section
        aria-labelledby="dashboard-title"
        className="app-card-gradient relative overflow-hidden rounded-2xl border border-line p-6 shadow-sm md:p-8"
      >
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-neon-a via-accent to-neon-b"
        />
        <div className="relative">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-line bg-canvas text-neon-a">
            <DashboardIcon className="h-6 w-6" duotone />
          </span>
          <h1 id="dashboard-title" className="mt-5 text-3xl font-bold leading-tight">
            {t('pages.dashboard.title')}
          </h1>
          <p className="mt-3 max-w-prose leading-relaxed text-muted">
            {t('pages.dashboard.description')}
          </p>
          <p className="mt-4 inline-flex min-h-11 items-center rounded-full border border-line bg-canvas px-4 py-2 text-sm font-bold">
            {roundState === null
              ? t('dashboard.roundStateUnavailable')
              : t(`dashboard.roundStates.${roundState}`)}
          </p>

          <div
            aria-labelledby="dashboard-aggregate-title"
            className="mt-5 rounded-2xl border border-line bg-canvas p-4"
          >
            <h2 id="dashboard-aggregate-title" className="text-lg font-bold">
              {t('dashboard.aggregateTitle')}
            </h2>
            <p className="mt-1 leading-relaxed text-muted">
              {t('dashboard.aggregateLabel')}
            </p>
            {aggregatePending ? (
              <p className="mt-3 text-lg font-bold">{t('teams.states.loading')}</p>
            ) : !OVERALL_POINTS_FIELD_VERIFIED || aggregate.counted === 0 ? (
              // No counted team carries a verified overall-points value
              // (all missing/failed/demo, or the field were unverified):
              // show the fallback and no sum anywhere in the DOM.
              <p className="mt-3 text-lg font-bold">{t('dashboard.notAvailableYet')}</p>
            ) : (
              <>
                <p className="mt-3 text-lg font-bold">
                  <span dir="ltr" className="[unicode-bidi:isolate]">
                    {aggregate.sum}
                  </span>
                </p>
                {aggregate.partial && (
                  <p className="mt-1 leading-relaxed text-muted">
                    {formatCount(t('dashboard.partialLabel'), {
                      count: aggregate.counted,
                      total: aggregate.total,
                    })}
                  </p>
                )}
              </>
            )}
            <p className="mt-2 text-sm text-muted">
              {formatCount(t('dashboard.selectedTeamsLabel'), {
                count: selectedTeams.length,
              })}
            </p>
          </div>

          <div className="mt-5">
            <label htmlFor="dashboard-filter" className="mb-2 block text-sm font-bold">
              {t('dashboard.filterLabel')}
            </label>
            <select
              id="dashboard-filter"
              aria-label={t('dashboard.filterLabel')}
              value={effectiveGroupId === null ? 'all' : String(effectiveGroupId)}
              onChange={(event) => {
                const value = event.target.value;
                updateGroupParam(value === 'all' ? null : Number(value));
              }}
              className={selectClass}
            >
              <option value="all">{t('dashboard.filterAllTeams')}</option>
              {groups.map((group) => (
                <option key={group.id} value={String(group.id)}>
                  {group.name}
                </option>
              ))}
            </select>
          </div>

          {teamsQuery.isPending ? (
            <div aria-busy="true" role="status" className="mt-4">
              <span className="sr-only">{t('teams.states.loading')}</span>
              <div aria-hidden="true" className="flex flex-col gap-3">
                {[0, 1].map((index) => (
                  <div
                    key={index}
                    className="h-24 rounded-2xl border border-line bg-canvas motion-safe:animate-pulse"
                  />
                ))}
              </div>
            </div>
          ) : teamsQuery.isError ? (
            <div role="alert" className="mt-4 rounded-xl border border-line bg-canvas p-4">
              <p className="leading-relaxed">{t('teams.states.error')}</p>
              <button
                type="button"
                onClick={() => void teamsQuery.refetch()}
                className={`${secondaryButtonClass} mt-3`}
              >
                {t('teams.retry')}
              </button>
            </div>
          ) : selectedTeams.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-line bg-canvas p-5 text-center">
              <TeamsIcon className="mx-auto h-10 w-10 text-neon-a" />
              <p className="mt-3 text-lg font-bold">
                {t('dashboard.emptySelectionTitle')}
              </p>
              <p className="mx-auto mt-2 max-w-prose leading-relaxed text-muted">
                {t('dashboard.emptySelectionBody')}
              </p>
            </div>
          ) : (
            <DashboardTeamRows
              rows={selectedTeams.map((team): DashboardTeamRowState => {
                if (isDemoTeamId(team.teamId)) {
                  return { kind: 'ready', team };
                }
                const query = entryQueryByTeamId.get(team.teamId);
                if (!query || query.isPending) {
                  return { kind: 'loading', team };
                }
                if (query.isError) {
                  return {
                    kind: 'proxy_error',
                    team,
                    code:
                      query.error instanceof ProxyRequestError
                        ? query.error.code
                        : 'unavailable_source',
                  };
                }
                return {
                  kind: 'ready',
                  team,
                  points: query.data.summary_overall_points,
                };
              })}
              onRetryTeam={(teamId) => {
                void entryQueryByTeamId.get(teamId)?.refetch();
              }}
            />
          )}
        </div>
      </section>

      <section
        aria-labelledby="dashboard-groups-title"
        className="app-card-gradient relative overflow-hidden rounded-2xl border border-line p-5 shadow-sm md:p-6"
      >
        <h2 id="dashboard-groups-title" className="text-xl font-bold">
          {t('dashboard.groups.title')}
        </h2>
        <p className="mt-2 max-w-prose leading-relaxed text-muted">
          {t('dashboard.groups.intro')}
        </p>

        <form
          className="mt-5 flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            setCreateErrorKey(null);
            createGroupMutation.mutate(groupNameInput);
          }}
        >
          <div>
            <label htmlFor="group-name" className="mb-2 block text-sm font-bold">
              {t('dashboard.groups.nameLabel')}
            </label>
            <input
              id="group-name"
              type="text"
              autoComplete="off"
              value={groupNameInput}
              placeholder={t('dashboard.groups.namePlaceholder')}
              onChange={(event) => {
                setGroupNameInput(event.target.value);
                setCreateErrorKey(null);
              }}
              className={inputClass}
              aria-describedby="group-name-hint"
            />
            <p id="group-name-hint" className="mt-1.5 text-sm text-muted">
              {t('dashboard.groups.nameHint')}
            </p>
          </div>
          {createErrorKey && (
            <div role="alert" className="rounded-xl border border-line bg-canvas p-4">
              <p className="leading-relaxed">{t(createErrorKey)}</p>
            </div>
          )}
          <button
            type="submit"
            disabled={createGroupMutation.isPending}
            className={primaryButtonClass}
          >
            {createGroupMutation.isPending
              ? t('dashboard.groups.creating')
              : t('dashboard.groups.createButton')}
          </button>
        </form>

        {groupActionErrorKey && (
          <div role="alert" className="mt-4 rounded-xl border border-line bg-canvas p-4">
            <p className="leading-relaxed">{t(groupActionErrorKey)}</p>
          </div>
        )}

        {groupsQuery.isPending ? (
          <div aria-busy="true" role="status" className="mt-4">
            <span className="sr-only">{t('dashboard.groups.loading')}</span>
            <div aria-hidden="true" className="flex flex-col gap-3">
              {[0, 1].map((index) => (
                <div
                  key={index}
                  className="h-24 rounded-2xl border border-line bg-canvas motion-safe:animate-pulse"
                />
              ))}
            </div>
          </div>
        ) : groupsQuery.isError ? (
          <div role="alert" className="mt-4 rounded-xl border border-line bg-canvas p-4">
            <p className="leading-relaxed">{t('dashboard.groups.loadError')}</p>
            <button
              type="button"
              onClick={() => void groupsQuery.refetch()}
              className={`${secondaryButtonClass} mt-3`}
            >
              {t('dashboard.groups.retry')}
            </button>
          </div>
        ) : groups.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-line bg-canvas p-5 text-center">
            <p className="text-lg font-bold">{t('dashboard.groups.noGroupsTitle')}</p>
            <p className="mx-auto mt-2 max-w-prose leading-relaxed text-muted">
              {t('dashboard.groups.noGroupsBody')}
            </p>
          </div>
        ) : (
          <ul className="mt-4 flex flex-col gap-4">
            {groups.map((group) => {
              const memberIds = new Set(
                memberships
                  .filter((row) => row.groupId === group.id)
                  .map((row) => row.teamId),
              );
              const isRenaming = editingGroupId === group.id;
              const isConfirmingDelete = confirmingDeleteGroupId === group.id;
              return (
                <li
                  key={group.id}
                  className="rounded-2xl border border-line bg-canvas p-4"
                >
                  <h3 className="break-words text-lg font-bold leading-snug [overflow-wrap:anywhere]">
                    {group.name}
                  </h3>
                  <p className="mt-2 inline-flex min-h-11 items-center rounded-full border border-neon-b-deep bg-surface px-3.5 py-1.5 text-sm font-bold">
                    {t('dashboard.groups.localLabel')}
                  </p>
                  <p className="mt-2 text-sm text-muted">
                    {formatCount(t('dashboard.groups.teamsCountLabel'), {
                      count: memberIds.size,
                    })}
                  </p>

                  {isRenaming ? (
                    <form
                      className="mt-4"
                      onSubmit={(event) => {
                        event.preventDefault();
                        setRenameErrorKey(null);
                        renameGroupMutation.mutate({
                          groupId: group.id,
                          rawName: editGroupValue,
                        });
                      }}
                    >
                      <label
                        htmlFor={`rename-group-${group.id}`}
                        className="mb-2 block text-sm font-bold"
                      >
                        {t('dashboard.groups.newNameLabel')}
                      </label>
                      <input
                        id={`rename-group-${group.id}`}
                        type="text"
                        autoComplete="off"
                        value={editGroupValue}
                        onChange={(event) => {
                          setEditGroupValue(event.target.value);
                          setRenameErrorKey(null);
                        }}
                        className={inputClass}
                      />
                      {renameErrorKey && (
                        <div
                          role="alert"
                          className="mt-2 rounded-xl border border-line bg-surface p-3"
                        >
                          <p className="leading-relaxed">{t(renameErrorKey)}</p>
                        </div>
                      )}
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="submit"
                          disabled={renameGroupMutation.isPending}
                          className={primaryButtonClass}
                        >
                          {t('dashboard.groups.save')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingGroupId(null);
                            setRenameErrorKey(null);
                          }}
                          className={secondaryButtonClass}
                        >
                          {t('dashboard.groups.cancel')}
                        </button>
                      </div>
                    </form>
                  ) : isConfirmingDelete ? (
                    <div className="mt-4 rounded-xl border border-line bg-surface p-4">
                      <p className="font-bold">
                        {t('dashboard.groups.deleteConfirmTitle')}
                      </p>
                      <p className="mt-1 leading-relaxed text-muted">
                        {t('dashboard.groups.deleteConfirmBody')}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={deleteGroupMutation.isPending}
                          onClick={() => deleteGroupMutation.mutate(group.id)}
                          className={primaryButtonClass}
                        >
                          {t('dashboard.groups.deleteConfirmButton')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmingDeleteGroupId(null)}
                          className={secondaryButtonClass}
                        >
                          {t('dashboard.groups.cancel')}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingGroupId(group.id);
                          setEditGroupValue(group.name);
                          setRenameErrorKey(null);
                          setConfirmingDeleteGroupId(null);
                        }}
                        className={secondaryButtonClass}
                      >
                        {t('dashboard.groups.renameButton')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmingDeleteGroupId(group.id);
                          setEditingGroupId(null);
                        }}
                        className={secondaryButtonClass}
                      >
                        {t('dashboard.groups.deleteButton')}
                      </button>
                    </div>
                  )}

                  <fieldset className="mt-4">
                    <legend className="text-sm font-bold">
                      {t('dashboard.groups.assignLegend')}
                    </legend>
                    {teams.length === 0 ? (
                      <div className="mt-2 rounded-xl border border-line bg-surface p-3">
                        <p className="font-bold">
                          {t('dashboard.groups.noTeamsToAssignTitle')}
                        </p>
                        <p className="mt-1 leading-relaxed text-muted">
                          {t('dashboard.groups.noTeamsToAssignBody')}
                        </p>
                        <Link
                          to="/teams"
                          className={`${secondaryButtonClass} mt-3`}
                        >
                          {t('nav.teams')}
                        </Link>
                      </div>
                    ) : (
                      <>
                        {memberIds.size === 0 && (
                          <p className="mt-2 text-sm leading-relaxed text-muted">
                            {t('dashboard.groups.emptyGroupBody')}
                          </p>
                        )}
                        <ul className="mt-2 flex flex-col gap-1">
                          {teams.map((team) => {
                            const inputId = `group-${group.id}-team-${team.teamId}`;
                            return (
                              <li key={team.teamId}>
                                <label
                                  htmlFor={inputId}
                                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2 py-1.5"
                                >
                                  <input
                                    id={inputId}
                                    type="checkbox"
                                    checked={memberIds.has(team.teamId)}
                                    onChange={(event) =>
                                      assignMutation.mutate({
                                        groupId: group.id,
                                        teamId: team.teamId,
                                        assigned: event.target.checked,
                                      })
                                    }
                                    className="h-5 w-5 shrink-0"
                                  />
                                  <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                                    {teamDisplayName(team, t('teams.unnamedTeam'))}{' '}
                                    <span
                                      dir="ltr"
                                      className="font-bold text-muted [unicode-bidi:isolate]"
                                    >
                                      {team.teamId}
                                    </span>
                                  </span>
                                </label>
                              </li>
                            );
                          })}
                        </ul>
                      </>
                    )}
                  </fieldset>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-4 text-sm text-muted">
          {t('dashboard.groups.localLabel')}
        </p>
      </section>

      <PublicLeaguesSection
        repository={repo}
        fetchImpl={fetchImpl}
        enabled={publicLeaguesEnabled}
      />
    </div>
  );
}
