import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { fetchBootstrapStatic } from '../data/client';
import { normalizeDraftName } from '../db/draftName';
import {
  getDraftsRepository,
  DraftRepositoryError,
  type DraftsRepository,
} from '../db/draftsRepository';
import {
  getRepository,
  type TeamsRepository,
} from '../db/teamsRepository';
import type {
  DraftBaseline,
  DraftChange,
  DraftRecord,
} from '../db/database';
import { useLocale } from '../i18n/LocaleProvider';
import {
  loadFplBaseline,
  nextUnstartedGameweek,
} from '../planner/baseline';
import {
  parsePlayerMetadata,
  type PlayerMetadata,
} from '../planner/playerMetadata';
import {
  runRulesEngine,
  type RuleCheck,
} from '../planner/rulesEngine';
import {
  RULES_SHA256,
  loadedRules,
} from '../rules/loader';
import type { PositionKey } from '../rules/loader';

const selectClass =
  'w-full min-h-11 rounded-xl border border-line bg-canvas px-3.5 py-2 text-base text-ink';
const inputClass =
  'w-full min-h-11 rounded-xl border border-line bg-canvas px-3.5 py-2 text-base text-ink';
const primaryButtonClass =
  'inline-flex min-h-11 items-center justify-center rounded-xl bg-accent-bg px-4 py-2 text-sm font-bold text-on-accent shadow-sm transition motion-safe:hover:opacity-90 disabled:opacity-60';
const secondaryButtonClass =
  'inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink transition motion-safe:hover:border-accent motion-safe:active:scale-95 disabled:opacity-60';
const smallButtonClass =
  'inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-surface px-3 py-2 text-sm font-semibold text-ink transition motion-safe:hover:border-accent disabled:opacity-60';

function formatMessage(
  template: string,
  values: Record<string, string | number>,
  positionLabel?: (position: string) => string,
): string {
  let result = template;
  for (const [key, value] of Object.entries(values)) {
    const rendered =
      key === 'position' && positionLabel
        ? positionLabel(String(value))
        : String(value);
    result = result.split(`{${key}}`).join(rendered);
  }
  return result;
}

function formatPrice(nowCost: number): string {
  return `£${(nowCost / 10).toFixed(1)}`;
}

const POSITIONS: readonly PositionKey[] = ['GK', 'DEF', 'MID', 'FWD'];

interface PlayerPickerProps {
  players: readonly PlayerMetadata[];
  mode: 'manual' | 'transfer';
  pickedIds?: readonly number[];
  onTogglePick?: (player: PlayerMetadata) => void;
  onAddTransferIn?: (player: PlayerMetadata) => void;
  transferInDisabled?: boolean;
}

function PlayerPicker({
  players,
  mode,
  pickedIds = [],
  onTogglePick,
  onAddTransferIn,
  transferInDisabled = false,
}: PlayerPickerProps) {
  const { t } = useLocale();
  const [search, setSearch] = useState('');
  const [positionFilter, setPositionFilter] = useState<string>('all');
  const [clubFilter, setClubFilter] = useState<string>('all');

  const clubs = useMemo(
    () => [...new Set(players.map((player) => player.teamId))].sort((a, b) => a - b),
    [players],
  );
  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return players.filter((player) => {
      if (positionFilter !== 'all' && player.position !== positionFilter) return false;
      if (clubFilter !== 'all' && String(player.teamId) !== clubFilter) return false;
      if (needle && !player.webName.toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [players, search, positionFilter, clubFilter]);
  const visible = filtered.slice(0, 60);

  return (
    <div>
      <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-3">
        <div>
          <label htmlFor={`picker-search-${mode}`} className="mb-2 block text-sm font-bold">
            {t('planner.searchLabel')}
          </label>
          <input
            id={`picker-search-${mode}`}
            type="search"
            value={search}
            placeholder={t('planner.searchPlaceholder')}
            onChange={(event) => setSearch(event.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor={`picker-position-${mode}`} className="mb-2 block text-sm font-bold">
            {t('planner.positionFilterLabel')}
          </label>
          <select
            id={`picker-position-${mode}`}
            value={positionFilter}
            onChange={(event) => setPositionFilter(event.target.value)}
            className={selectClass}
          >
            <option value="all">{t('planner.allPositions')}</option>
            {POSITIONS.map((position) => (
              <option key={position} value={position}>
                {t(`gameweek.positions.${position}`)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`picker-club-${mode}`} className="mb-2 block text-sm font-bold">
            {t('planner.clubFilterLabel')}
          </label>
          <select
            id={`picker-club-${mode}`}
            value={clubFilter}
            onChange={(event) => setClubFilter(event.target.value)}
            className={selectClass}
          >
            <option value="all">{t('planner.allClubs')}</option>
            {clubs.map((club) => (
              <option key={club} value={String(club)}>
                <span dir="ltr">{club}</span>
              </option>
            ))}
          </select>
        </div>
      </div>

      <p className="mt-3 text-sm font-semibold">
        {formatMessage(t('planner.resultsCount'), { count: filtered.length })}
      </p>

      {filtered.length === 0 ? (
        <p className="mt-2 leading-relaxed text-muted">{t('planner.noPlayersFound')}</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2">
          {visible.map((player) => {
            const picked = pickedIds.includes(player.id);
            return (
              <li
                key={player.id}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-line-soft bg-canvas px-3 py-2"
              >
                <span dir="ltr" className="font-bold">{player.webName}</span>
                <span className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-3 text-sm font-bold">
                  {t(`gameweek.positions.${player.position}`)}
                </span>
                <span dir="ltr" className="text-sm font-semibold">{player.teamId}</span>
                <span dir="ltr" className="text-sm font-semibold">{formatPrice(player.nowCost)}</span>
                {picked && (
                  <span className="text-sm font-bold text-accent">{t('planner.selectedPlayer')}</span>
                )}
                <span className="ms-auto">
                  {mode === 'manual' ? (
                    <button
                      type="button"
                      aria-label={formatMessage(
                        picked ? t('planner.removePlayerButton') : t('planner.pickPlayerButton'),
                        { name: player.webName },
                      )}
                      onClick={() => onTogglePick?.(player)}
                      className={smallButtonClass}
                    >
                      {picked ? t('planner.removeChangeButton') : t('planner.pickPlayerButton').replace('{name}', player.webName)}
                    </button>
                  ) : (
                    <button
                      type="button"
                      aria-label={formatMessage(t('planner.pickPlayerButton'), {
                        name: player.webName,
                      })}
                      disabled={transferInDisabled}
                      onClick={() => onAddTransferIn?.(player)}
                      className={smallButtonClass}
                    >
                      {t('planner.addTransferButton')}
                    </button>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function upsertTypedChange(
  changes: readonly DraftChange[],
  next: DraftChange,
): DraftChange[] {
  if (next.type === 'transfer' || next.type === 'chip') {
    return [...changes, next];
  }
  return [...changes.filter((change) => change.type !== next.type), next];
}

export function PlannerPage({
  teamsRepository,
  draftsRepository,
  fetchImpl,
}: {
  teamsRepository?: Pick<TeamsRepository, 'listTeams'>;
  draftsRepository?: DraftsRepository;
  fetchImpl?: typeof fetch;
} = {}) {
  const { t } = useLocale();
  const teamsRepo = teamsRepository ?? getRepository();
  const draftsRepo = draftsRepository ?? getDraftsRepository();

  const teamsQuery = useQuery({
    queryKey: ['teams'],
    queryFn: () => teamsRepo.listTeams(),
  });
  const draftsQuery = useQuery({
    queryKey: ['drafts'],
    queryFn: () => draftsRepo.listDrafts(),
  });
  const bootstrapQuery = useQuery({
    queryKey: ['bootstrapStatic'],
    queryFn: () => fetchBootstrapStatic(fetchImpl),
  });

  const teams = teamsQuery.data ?? [];
  const drafts = draftsQuery.data ?? [];
  const bootstrapEvents = bootstrapQuery.data?.events;
  const playersIndex = useMemo(
    () =>
      parsePlayerMetadata(
        (bootstrapQuery.data ?? { elements: [], element_types: [] }) as unknown as {
          elements?: unknown;
          element_types?: unknown;
        },
      ),
    [bootstrapQuery.data],
  );
  const players = playersIndex.list;

  // Create-form state.
  const [createName, setCreateName] = useState('');
  const [baselineKind, setBaselineKind] = useState<'fpl' | 'manual'>('fpl');
  const [createTeamId, setCreateTeamId] = useState<number | null>(null);
  const [targetGameweek, setTargetGameweek] = useState<number | null>(null);
  const [manualPicks, setManualPicks] = useState<number[]>([]);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const effectiveTargetGameweek =
    targetGameweek ?? nextUnstartedGameweek(bootstrapEvents) ?? 1;
  const effectiveCreateTeamId = createTeamId ?? teams[0]?.teamId ?? null;

  // Editor state.
  const [draft, setDraft] = useState<DraftRecord | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleteArmed, setDeleteArmed] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [transferOutId, setTransferOutId] = useState<number | null>(null);
  const [chipName, setChipName] = useState<string>('');
  const [chipGameweek, setChipGameweek] = useState<number>(1);

  function openDraft(record: DraftRecord): void {
    setDraft(record);
    setRenameValue(record.name);
    setDeleteArmed(false);
    setSaveError(null);
    setTransferOutId(null);
    setChipGameweek(
      record.baseline.kind === 'fpl'
        ? record.baseline.gameweek
        : (nextUnstartedGameweek(bootstrapEvents) ?? 1),
    );
  }

  const chipsAccess = loadedRules.chipsList;
  const chipDefinitions =
    chipsAccess.status === 'verified' ? chipsAccess.value.chips : [];
  const effectiveChipName =
    chipName ||
    chipDefinitions.find((chip) => chip.name.toLowerCase().includes('free hit'))
      ?.name ||
    chipDefinitions[0]?.name ||
    '';

  const engineResult = useMemo(() => {
    if (!draft) return null;
    return runRulesEngine({
      baseline: draft.baseline,
      changes: draft.changes,
      players: playersIndex.byId,
      rules: loadedRules,
    });
  }, [draft, playersIndex]);

  const derived = engineResult?.derived ?? null;

  async function refreshDrafts(): Promise<DraftRecord[]> {
    const fresh = await draftsQuery.refetch();
    return fresh.data ?? [];
  }

  async function persistChanges(nextChanges: DraftChange[]): Promise<void> {
    if (!draft?.id) return;
    const optimistic: DraftRecord = { ...draft, changes: nextChanges };
    setDraft(optimistic);
    setSaveError(null);
    try {
      await draftsRepo.replaceChanges(draft.id, nextChanges);
      const freshList = await refreshDrafts();
      const fresh = freshList.find((record) => record.id === draft.id);
      if (fresh) setDraft(fresh);
    } catch {
      setSaveError(t('planner.saveFailed'));
      const freshList = await refreshDrafts();
      const fresh = freshList.find((record) => record.id === draft.id);
      if (fresh) setDraft(fresh);
    }
  }

  async function handleCreate(): Promise<void> {
    setCreateError(null);
    const normalized = normalizeDraftName(createName);
    if (!normalized.ok) {
      setCreateError(t(`planner.errors.${normalized.error}`));
      return;
    }
    const rulesVersion = loadedRules.rulesVersion;
    if (rulesVersion === null) {
      setCreateError(t('planner.saveFailed'));
      return;
    }

    let baseline: DraftBaseline;
    const teamIdForDraft: number | null = effectiveCreateTeamId;
    if (baselineKind === 'manual') {
      if (manualPicks.length !== 15) {
        setCreateError(t('planner.manualPickHint'));
        return;
      }
      baseline = {
        kind: 'manual',
        playerIds: [...manualPicks],
        captainId: null,
        viceCaptainId: null,
        benchIds: [],
      };
    } else {
      if (effectiveCreateTeamId === null) {
        setCreateError(t('planner.noTeamsHint'));
        return;
      }
      const freeHitName = chipDefinitions.find((chip) =>
        chip.name.toLowerCase().includes('free hit'),
      )?.name;
      if (!freeHitName) {
        setCreateError(t('planner.baselineLoadFailed'));
        return;
      }
      setCreating(true);
      try {
        const loaded = await loadFplBaseline({
          teamId: effectiveCreateTeamId,
          targetGameweek: effectiveTargetGameweek,
          freeHitChipName: freeHitName,
          fetchImpl,
        });
        baseline = loaded.result.baseline;
      } catch {
        setCreating(false);
        // No draft is created around a failed FPL baseline; the
        // labelled manual baseline is the fallback.
        setCreateError(t('planner.baselineLoadFailed'));
        return;
      }
      setCreating(false);
    }

    try {
      const created = await draftsRepo.createDraft({
        name: normalized.value,
        teamId: teamIdForDraft,
        baseline,
        changes: [],
        rulesVersion,
        rulesSha256: RULES_SHA256,
      });
      const freshList = await refreshDrafts();
      const fresh = freshList.find((record) => record.id === created.id) ?? created;
      openDraft(fresh);
      setCreateName('');
      setManualPicks([]);
    } catch (error) {
      if (error instanceof DraftRepositoryError) {
        if (error.code === 'empty' || error.code === 'too_long') {
          setCreateError(t(`planner.errors.${error.code}`));
          return;
        }
      }
      setCreateError(t('planner.saveFailed'));
    }
  }

  async function handleRename(): Promise<void> {
    if (!draft?.id) return;
    try {
      const renamed = await draftsRepo.renameDraft(draft.id, renameValue);
      setDraft(renamed);
      setSaveError(null);
      await refreshDrafts();
    } catch (error) {
      if (error instanceof DraftRepositoryError) {
        setSaveError(t(`planner.errors.${error.code}`));
        return;
      }
      setSaveError(t('planner.saveFailed'));
    }
  }

  async function handleDelete(): Promise<void> {
    if (!draft?.id) return;
    await draftsRepo.deleteDraft(draft.id);
    setDraft(null);
    await refreshDrafts();
  }

  function playerLabel(playerId: number): string {
    return playersIndex.byId.get(playerId)?.webName ?? `#${playerId}`;
  }

  function playerMeta(playerId: number): PlayerMetadata | undefined {
    return playersIndex.byId.get(playerId);
  }

  function checkMessage(
    check: RuleCheck,
    kind: 'reason' | 'detail',
  ): string {
    const code = kind === 'reason' ? check.reasonCode : check.detailCode;
    const params = kind === 'reason' ? check.reasonParams : check.detailParams;
    if (code) {
      const template = t(`planner.checkReasons.${code}`);
      if (template !== `planner.checkReasons.${code}`) {
        const rendered = formatMessage(template, params ?? {}, (position) =>
          t(`gameweek.positions.${position}`),
        );
        const rawDetail = kind === 'detail' ? check.detail : undefined;
        if (rawDetail && rawDetail.includes(';')) {
          return `${rendered} — ${rawDetail}`;
        }
        return rendered;
      }
    }
    const raw = kind === 'reason' ? check.reason : check.detail;
    return raw ?? '';
  }

  return (
    <section
      aria-labelledby="planner-title"
      className="app-card-gradient relative overflow-hidden rounded-2xl border border-line p-6 shadow-sm md:p-8"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-neon-a via-accent to-neon-b"
      />
      <div className="relative">
        <h1 id="planner-title" className="text-3xl font-bold leading-tight">
          {t('pages.planner.title')}
        </h1>
        <p className="mt-3 max-w-prose leading-relaxed text-muted">
          {t('pages.planner.description')}
        </p>
        <p className="mt-4 inline-flex min-h-11 items-center rounded-full border border-neon-b-deep bg-canvas px-4 py-2 text-sm font-bold">
          {t('planner.localDraftLabel')}
        </p>

        {bootstrapQuery.isPending ? (
          <p role="status" className="mt-4 text-sm font-semibold">
            {t('planner.playersLoading')}
          </p>
        ) : bootstrapQuery.isError ? (
          <p role="alert" className="mt-4 leading-relaxed">
            {t('planner.playersUnavailable')}
          </p>
        ) : null}

        {draft === null ? (
          <>
            <div className="mt-6 flex flex-col gap-4">
              <h2 className="text-xl font-bold">{t('planner.createTitle')}</h2>
              <div>
                <label htmlFor="draft-name" className="mb-2 block text-sm font-bold">
                  {t('planner.nameLabel')}
                </label>
                <input
                  id="draft-name"
                  type="text"
                  value={createName}
                  placeholder={t('planner.namePlaceholder')}
                  aria-describedby="draft-name-hint"
                  onChange={(event) => setCreateName(event.target.value)}
                  className={inputClass}
                />
                <p id="draft-name-hint" className="mt-1 text-sm text-muted">
                  {t('planner.nameHint')}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-3">
                <div>
                  <label htmlFor="draft-baseline-kind" className="mb-2 block text-sm font-bold">
                    {t('planner.baselineKindLabel')}
                  </label>
                  <select
                    id="draft-baseline-kind"
                    value={baselineKind}
                    onChange={(event) =>
                      setBaselineKind(event.target.value as 'fpl' | 'manual')
                    }
                    className={selectClass}
                  >
                    <option value="fpl">{t('planner.baselineFpl')}</option>
                    <option value="manual">{t('planner.baselineManual')}</option>
                  </select>
                </div>
                {baselineKind === 'fpl' && (
                  <>
                    <div>
                      <label htmlFor="draft-team" className="mb-2 block text-sm font-bold">
                        {t('planner.teamLabel')}
                      </label>
                      <select
                        id="draft-team"
                        value={effectiveCreateTeamId === null ? '' : String(effectiveCreateTeamId)}
                        disabled={teams.length === 0}
                        onChange={(event) => setCreateTeamId(Number(event.target.value))}
                        className={selectClass}
                      >
                        {teams.map((team) => (
                          <option key={team.teamId} value={String(team.teamId)}>
                            {`${team.nickname ?? t('teams.unnamedTeam')} (${team.teamId})`}
                          </option>
                        ))}
                      </select>
                      {teams.length === 0 && (
                        <p className="mt-1 text-sm text-muted">{t('planner.noTeamsHint')}</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="draft-target-gw" className="mb-2 block text-sm font-bold">
                        {t('planner.targetGameweekLabel')}
                      </label>
                      <select
                        id="draft-target-gw"
                        value={String(effectiveTargetGameweek)}
                        onChange={(event) => setTargetGameweek(Number(event.target.value))}
                        className={selectClass}
                      >
                        {Array.from({ length: 38 }, (_unused, index) => index + 1).map(
                          (gameweek) => (
                            <option key={gameweek} value={String(gameweek)}>
                              {gameweek}
                            </option>
                          ),
                        )}
                      </select>
                    </div>
                  </>
                )}
              </div>

              {baselineKind === 'manual' && (
                <div className="rounded-2xl border border-line bg-surface p-4">
                  <p className="inline-flex min-h-11 items-center rounded-full border border-neon-b-deep bg-canvas px-4 py-2 text-sm font-bold">
                    {t('planner.manualBaselineLabel')}
                  </p>
                  <p className="mt-3 leading-relaxed text-muted">{t('planner.manualPickHint')}</p>
                  <p className="mt-1 text-sm font-semibold">
                    {formatMessage(t('planner.manualSelectedCount'), {
                      count: manualPicks.length,
                    })}
                  </p>
                  <div className="mt-4">
                    <PlayerPicker
                      players={players}
                      mode="manual"
                      pickedIds={manualPicks}
                      onTogglePick={(player) =>
                        setManualPicks((current) =>
                          current.includes(player.id)
                            ? current.filter((id) => id !== player.id)
                            : [...current, player.id],
                        )
                      }
                    />
                  </div>
                </div>
              )}

              {createError && (
                <p role="alert" className="leading-relaxed">{createError}</p>
              )}
              <div>
                <button type="button" disabled={creating} onClick={() => void handleCreate()} className={primaryButtonClass}>
                  {creating ? t('planner.creating') : t('planner.createButton')}
                </button>
              </div>
            </div>

            <h2 className="mt-8 text-xl font-bold">{t('planner.listTitle')}</h2>
            {draftsQuery.isPending ? (
              <p role="status" className="mt-3 text-sm font-semibold">
                {t('teams.states.loading')}
              </p>
            ) : draftsQuery.isError ? (
              <div role="alert" className="mt-3 rounded-xl border border-line bg-canvas p-4">
                <p className="leading-relaxed">{t('teams.states.error')}</p>
                <button
                  type="button"
                  onClick={() => void draftsQuery.refetch()}
                  className={`${secondaryButtonClass} mt-3`}
                >
                  {t('teams.retry')}
                </button>
              </div>
            ) : drafts.length === 0 ? (
              <div className="mt-3 rounded-2xl border border-line bg-canvas p-5 text-center">
                <p className="text-lg font-bold">{t('planner.noDraftsTitle')}</p>
                <p className="mx-auto mt-2 max-w-prose leading-relaxed text-muted">
                  {t('planner.noDraftsBody')}
                </p>
              </div>
            ) : (
              <ul className="mt-3 flex flex-col gap-2">
                {drafts.map((record) => (
                  <li
                    key={record.id}
                    className="flex flex-wrap items-center gap-3 rounded-xl border border-line-soft bg-canvas px-4 py-3"
                  >
                    <span className="font-bold">{record.name}</span>
                    <span dir="ltr" className="text-sm text-muted">
                      {record.teamId === null ? '' : `#${record.teamId}`}
                    </span>
                    <span className="ms-auto">
                      <button
                        type="button"
                        aria-label={`${t('planner.openDraft')}: ${record.name}`}
                        onClick={() => openDraft({ ...record })}
                        className={secondaryButtonClass}
                      >
                        {t('planner.openDraft')}
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          derived !== null && engineResult !== null && (
            <div className="mt-6 flex flex-col gap-8">
              <div>
                <button
                  type="button"
                  onClick={() => setDraft(null)}
                  className={secondaryButtonClass}
                >
                  {t('planner.backToDrafts')}
                </button>
                <h2 className="mt-4 text-2xl font-bold">{draft.name}</h2>
                {draft.baseline.kind === 'manual' && (
                  <p className="mt-3 inline-flex min-h-11 items-center rounded-full border border-neon-b-deep bg-canvas px-4 py-2 text-sm font-bold">
                    {t('planner.manualBaselineLabel')}
                  </p>
                )}
                {engineResult.ready && (
                  <p className="mt-3 inline-flex min-h-11 items-center rounded-full bg-accent-bg px-4 py-2 text-sm font-bold text-on-accent">
                    ✓ {t('planner.readyLabel')}
                  </p>
                )}
              </div>

              <section aria-labelledby="draft-baseline-title">
                <h3 id="draft-baseline-title" className="text-lg font-bold">
                  {t('planner.baselineTitle')}
                </h3>
                {draft.baseline.kind === 'fpl' ? (
                  <p className="mt-2 leading-relaxed text-muted">
                    <span dir="ltr">#{draft.baseline.teamId}</span>
                    {' — '}
                    {formatMessage(t('planner.baselineTarget'), {
                      gameweek: draft.baseline.gameweek,
                    })}
                    {' — '}
                    {formatMessage(t('planner.baselineSource'), {
                      gameweek: draft.baseline.sourceGameweek,
                    })}
                  </p>
                ) : (
                  <p className="mt-2 leading-relaxed text-muted">
                    {t('planner.manualBaselineLabel')}
                  </p>
                )}
              </section>

              <div className="flex flex-col gap-3">
                <div>
                  <label htmlFor="draft-rename" className="mb-2 block text-sm font-bold">
                    {t('planner.renameLabel')}
                  </label>
                  <input
                    id="draft-rename"
                    type="text"
                    value={renameValue}
                    onChange={(event) => setRenameValue(event.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <button type="button" onClick={() => void handleRename()} className={secondaryButtonClass}>
                    {t('planner.renameButton')}
                  </button>
                </div>
              </div>

              <section aria-labelledby="draft-summary-title">
                <h3 id="draft-summary-title" className="text-lg font-bold">
                  {t('planner.squadSummaryTitle')}
                </h3>
                <div className="mt-3 flex flex-wrap gap-2" dir="ltr">
                  {POSITIONS.map((position) => {
                    const squadCount = derived.playerIds.filter(
                      (id) => playerMeta(id)?.position === position,
                    ).length;
                    const xiCount = derived.startingXI.filter(
                      (id) => playerMeta(id)?.position === position,
                    ).length;
                    const quotas = loadedRules.positionQuotas;
                    const expected =
                      quotas.status === 'verified'
                        ? quotas.value.squad[position]
                        : null;
                    return (
                      <span
                        key={position}
                        className="inline-flex min-h-11 items-center rounded-full border border-line bg-canvas px-3 text-sm font-bold"
                      >
                        {`${position} ${squadCount}/${expected ?? '?'} · XI ${xiCount}`}
                      </span>
                    );
                  })}
                </div>

                <h4 className="mt-4 font-bold">{t('gameweek.startingLineup')}</h4>
                <ul className="mt-2 flex flex-col gap-1">
                  {derived.startingXI.map((id) => {
                    const meta = playerMeta(id);
                    return (
                      <li key={id} className="flex flex-wrap items-center gap-2 rounded-lg bg-canvas px-3 py-1">
                        <span dir="ltr" className="font-semibold">{playerLabel(id)}</span>
                        {meta && (
                          <>
                            <span className="text-sm font-bold">{t(`gameweek.positions.${meta.position}`)}</span>
                            <span dir="ltr" className="text-sm text-muted">{meta.teamId}</span>
                            <span dir="ltr" className="text-sm text-muted">{formatPrice(meta.nowCost)}</span>
                          </>
                        )}
                      </li>
                    );
                  })}
                </ul>

                <h4 className="mt-4 font-bold">{t('gameweek.bench')}</h4>
                <ul className="mt-2 flex flex-col gap-1">
                  {derived.bench.map((id) => {
                    const meta = playerMeta(id);
                    return (
                      <li key={id} className="flex flex-wrap items-center gap-2 rounded-lg bg-canvas px-3 py-1">
                        <span dir="ltr" className="font-semibold">{playerLabel(id)}</span>
                        {meta && (
                          <>
                            <span className="text-sm font-bold">{t(`gameweek.positions.${meta.position}`)}</span>
                            <span dir="ltr" className="text-sm text-muted">{meta.teamId}</span>
                            <span dir="ltr" className="text-sm text-muted">{formatPrice(meta.nowCost)}</span>
                          </>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>

              <section aria-labelledby="draft-transfers-title">
                <h3 id="draft-transfers-title" className="text-lg font-bold">
                  {t('planner.transfersTitle')}
                </h3>

                {draft.changes
                  .map((change, index) => ({ change, index }))
                  .filter(({ change }) => change.type === 'transfer')
                  .map(({ change, index }) => {
                    if (change.type !== 'transfer') return null;
                    return (
                      <p key={`${change.elementOut}-${change.elementIn}-${index}`} className="mt-2 flex flex-wrap items-center gap-2">
                        <span dir="ltr" className="font-semibold">{playerLabel(change.elementOut)}</span>
                        <span aria-hidden="true">→</span>
                        <span dir="ltr" className="font-semibold">{playerLabel(change.elementIn)}</span>
                        <button
                          type="button"
                          aria-label={`${t('planner.removeChangeButton')}: ${playerLabel(change.elementIn)}`}
                          onClick={() =>
                            void persistChanges(
                              draft.changes.filter((_, i) => i !== index),
                            )
                          }
                          className={smallButtonClass}
                        >
                          {t('planner.removeChangeButton')}
                        </button>
                      </p>
                    );
                  })}

                <div className="mt-4">
                  <label htmlFor="transfer-out" className="mb-2 block text-sm font-bold">
                    {t('planner.transferOutLabel')}
                  </label>
                  <select
                    id="transfer-out"
                    value={String(transferOutId ?? derived.playerIds[0] ?? '')}
                    disabled={derived.playerIds.length === 0}
                    onChange={(event) => setTransferOutId(Number(event.target.value))}
                    className={selectClass}
                  >
                    {derived.playerIds.map((id) => (
                      <option key={id} value={String(id)}>
                        {playerLabel(id)}
                      </option>
                    ))}
                  </select>
                </div>

                <h4 className="mt-4 font-bold">{t('planner.transferInTitle')}</h4>
                <div className="mt-3">
                  <PlayerPicker
                    players={players}
                    mode="transfer"
                    transferInDisabled={
                      derived.playerIds.length === 0 || players.length === 0
                    }
                    onAddTransferIn={(player) => {
                      const out = transferOutId ?? derived.playerIds[0];
                      if (out === undefined) return;
                      void persistChanges([
                        ...draft.changes,
                        {
                          type: 'transfer',
                          elementIn: player.id,
                          elementOut: out,
                        },
                      ]);
                    }}
                  />
                </div>
              </section>

              <section aria-labelledby="draft-captain-title" className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2">
                <h3 id="draft-captain-title" className="sr-only">
                  {t('planner.captainLabel')}
                </h3>
                <div>
                  <label htmlFor="draft-captain" className="mb-2 block text-sm font-bold">
                    {t('planner.captainLabel')}
                  </label>
                  <select
                    id="draft-captain"
                    aria-label={t('planner.captainLabel')}
                    value={derived.captainId === null ? '' : String(derived.captainId)}
                    onChange={(event) => {
                      const raw = event.target.value;
                      const next: DraftChange =
                        raw === ''
                          ? { type: 'captain', playerId: null }
                          : { type: 'captain', playerId: Number(raw) };
                      void persistChanges(upsertTypedChange(draft.changes, next));
                    }}
                    className={selectClass}
                  >
                    <option value="">{t('planner.selectPlayerPlaceholder')}</option>
                    {derived.startingXI.map((id) => (
                      <option key={id} value={String(id)}>
                        {playerLabel(id)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="draft-vice" className="mb-2 block text-sm font-bold">
                    {t('planner.viceCaptainLabel')}
                  </label>
                  <select
                    id="draft-vice"
                    aria-label={t('planner.viceCaptainLabel')}
                    value={derived.viceCaptainId === null ? '' : String(derived.viceCaptainId)}
                    onChange={(event) => {
                      const raw = event.target.value;
                      const next: DraftChange =
                        raw === ''
                          ? { type: 'viceCaptain', playerId: null }
                          : { type: 'viceCaptain', playerId: Number(raw) };
                      void persistChanges(upsertTypedChange(draft.changes, next));
                    }}
                    className={selectClass}
                  >
                    <option value="">{t('planner.selectPlayerPlaceholder')}</option>
                    {derived.startingXI.map((id) => (
                      <option key={id} value={String(id)}>
                        {playerLabel(id)}
                      </option>
                    ))}
                  </select>
                </div>
              </section>

              <section aria-labelledby="draft-bench-title">
                <h3 id="draft-bench-title" className="text-lg font-bold">
                  {t('planner.benchTitle')}
                </h3>
                <ul className="mt-3 flex flex-col gap-2">
                  {derived.bench.map((id, benchIndex) => (
                    <li key={id} className="flex flex-wrap items-center gap-2">
                      <span dir="ltr" className="font-semibold">{playerLabel(id)}</span>
                      <button
                        type="button"
                        aria-label={formatMessage(t('planner.moveUp'), {
                          name: playerLabel(id),
                        })}
                        disabled={benchIndex === 0}
                        onClick={() => {
                          const nextBench = [...derived.bench];
                          const other = nextBench[benchIndex - 1] as number;
                          nextBench[benchIndex - 1] = id;
                          nextBench[benchIndex] = other;
                          void persistChanges(
                            upsertTypedChange(draft.changes, {
                              type: 'bench',
                              playerIds: nextBench,
                            }),
                          );
                        }}
                        className={smallButtonClass}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        aria-label={formatMessage(t('planner.moveDown'), {
                          name: playerLabel(id),
                        })}
                        disabled={benchIndex === derived.bench.length - 1}
                        onClick={() => {
                          const nextBench = [...derived.bench];
                          const other = nextBench[benchIndex + 1] as number;
                          nextBench[benchIndex + 1] = id;
                          nextBench[benchIndex] = other;
                          void persistChanges(
                            upsertTypedChange(draft.changes, {
                              type: 'bench',
                              playerIds: nextBench,
                            }),
                          );
                        }}
                        className={smallButtonClass}
                      >
                        ↓
                      </button>
                    </li>
                  ))}
                </ul>
              </section>

              <section aria-labelledby="draft-chips-title">
                <h3 id="draft-chips-title" className="text-lg font-bold">
                  {t('planner.chipsTitle')}
                </h3>
                {loadedRules.chipsFirstHalfDeadline.status !== 'verified' && (
                  <p role="note" className="mt-2 leading-relaxed text-muted">
                    {t('planner.chipDeadlineWarning')}{' '}
                    <span dir="ltr">{loadedRules.chipsFirstHalfDeadline.field}</span>
                  </p>
                )}
                {draft.changes
                  .map((change, index) => ({ change, index }))
                  .filter(({ change }) => change.type === 'chip')
                  .map(({ change, index }) => {
                    if (change.type !== 'chip') return null;
                    return (
                      <p key={`chip-${change.name}-${change.gameweek}-${index}`} className="mt-2 flex flex-wrap items-center gap-2">
                        <span dir="ltr" className="font-semibold">{change.name}</span>
                        <span dir="ltr">GW {change.gameweek}</span>
                        <button
                          type="button"
                          aria-label={`${t('planner.removeChangeButton')}: ${change.name}`}
                          onClick={() =>
                            void persistChanges(
                              draft.changes.filter((_, i) => i !== index),
                            )
                          }
                          className={smallButtonClass}
                        >
                          {t('planner.removeChangeButton')}
                        </button>
                      </p>
                    );
                  })}
                {chipsAccess.status === 'verified' ? (
                  <div className="mt-4 grid grid-cols-1 gap-4 min-[420px]:grid-cols-3">
                    <div>
                      <label htmlFor="draft-chip" className="mb-2 block text-sm font-bold">
                        {t('planner.chipLabel')}
                      </label>
                      <select
                        id="draft-chip"
                        value={effectiveChipName}
                        onChange={(event) => setChipName(event.target.value)}
                        className={selectClass}
                      >
                        {chipDefinitions.map((chip) => (
                          <option key={chip.name} value={chip.name}>
                            {chip.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="draft-chip-gw" className="mb-2 block text-sm font-bold">
                        {t('planner.chipGameweekLabel')}
                      </label>
                      <select
                        id="draft-chip-gw"
                        value={String(chipGameweek)}
                        onChange={(event) => setChipGameweek(Number(event.target.value))}
                        className={selectClass}
                      >
                        {Array.from({ length: 38 }, (_unused, index) => index + 1).map(
                          (gameweek) => (
                            <option key={gameweek} value={String(gameweek)}>
                              {gameweek}
                            </option>
                          ),
                        )}
                      </select>
                    </div>
                    <div className="flex items-end">
                      <button
                        type="button"
                        disabled={!effectiveChipName}
                        onClick={() =>
                          void persistChanges([
                            ...draft.changes,
                            {
                              type: 'chip',
                              name: effectiveChipName,
                              gameweek: chipGameweek,
                            },
                          ])
                        }
                        className={secondaryButtonClass}
                      >
                        {t('planner.addChipButton')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-2 leading-relaxed text-muted">
                    {formatMessage(t('planner.checkReasons.rule_unavailable'), {
                      field: chipsAccess.field,
                      status: chipsAccess.status,
                    })}
                  </p>
                )}
              </section>

              <section aria-labelledby="draft-checks-title">
                <h3 id="draft-checks-title" className="text-lg font-bold">
                  {t('planner.checksTitle')}
                </h3>
                <ul className="mt-3 flex flex-col gap-2">
                  {engineResult.checks.map((check) => {
                    const isViolation = check.status === 'violation';
                    const isPass = check.status === 'pass';
                    return (
                      <li
                        key={check.id}
                        data-check-id={check.id}
                        data-status={check.status}
                        className="rounded-xl border border-line bg-canvas px-4 py-3"
                        style={
                          isViolation
                            ? {
                                backgroundColor:
                                  'color-mix(in srgb, var(--neon-b) 16%, transparent)',
                              }
                            : undefined
                        }
                      >
                        <p className="flex flex-wrap items-center gap-2 font-bold">
                          <span aria-hidden="true">{isPass ? '✓' : isViolation ? '⚠' : '?'}</span>
                          <span>
                            {isPass
                              ? t('planner.passLabel')
                              : isViolation
                                ? t('planner.violationLabel')
                                : t('planner.notCheckedLabel')}
                          </span>
                          <span dir="ltr" className="text-sm font-semibold">{check.ruleField}</span>
                        </p>
                        {check.status === 'not_checked' && (
                          <p className="mt-1 leading-relaxed">
                            {formatMessage(t('planner.notCheckedPrefix'), {
                              reason: checkMessage(check, 'reason'),
                            })}
                          </p>
                        )}
                        {check.status === 'violation' && (
                          <p className="mt-1 leading-relaxed">
                            {checkMessage(check, 'detail')}
                          </p>
                        )}
                        {check.status === 'pass' && check.detailCode && (
                          <p className="mt-1 leading-relaxed text-muted">
                            {checkMessage(check, 'detail')}
                          </p>
                        )}
                        <p className="mt-1 text-sm text-muted">
                          {t('planner.checkSourceLabel')}:{' '}
                          {check.sourceUrl ? (
                            <a
                              href={check.sourceUrl}
                              target="_blank"
                              rel="noreferrer"
                              dir="ltr"
                              className="underline decoration-line underline-offset-4"
                            >
                              {check.sourceUrl}
                            </a>
                          ) : (
                            <span dir="ltr">{check.ruleField}</span>
                          )}
                        </p>
                        <p className="mt-1 text-sm text-muted">
                          {t('planner.checkHashLabel')}:{' '}
                          <span dir="ltr">{engineResult.rulesSha256}</span>
                        </p>
                      </li>
                    );
                  })}
                </ul>
              </section>

              {saveError && (
                <p role="alert" className="leading-relaxed">{saveError}</p>
              )}

              <section aria-labelledby="draft-delete-title">
                {!deleteArmed ? (
                  <button
                    type="button"
                    onClick={() => setDeleteArmed(true)}
                    className={secondaryButtonClass}
                  >
                    {t('planner.deleteButton')}
                  </button>
                ) : (
                  <div className="rounded-xl border border-line bg-canvas p-4">
                    <h3 id="draft-delete-title" className="font-bold">
                      {t('planner.deleteConfirmTitle')}
                    </h3>
                    <p className="mt-1 leading-relaxed text-muted">
                      {t('planner.deleteConfirmBody')}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void handleDelete()}
                        className={secondaryButtonClass}
                      >
                        {t('planner.deleteConfirmButton')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteArmed(false)}
                        className={secondaryButtonClass}
                      >
                        {t('teams.cancel')}
                      </button>
                    </div>
                  </div>
                )}
              </section>
            </div>
          )
        )}
      </div>
    </section>
  );
}
