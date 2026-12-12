import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { TeamsIcon } from '../components/icons';
import type { ProxyErrorCode } from '../data/client';
import {
  createEntryValidator,
  DEMO_MIN_TEAM_ID,
  isDemoTeamId,
  type DataMode,
} from '../data/provider';
import {
  DATA_MODE_PREFERENCE_KEY,
  getRepository,
  type TeamsRepository,
  type PreferencesRepository,
} from '../db/teamsRepository';
import { useLocale } from '../i18n/LocaleProvider';
import { addTeam, type AddTeamResult } from '../teams/addTeam';
import { normalizeNickname } from '../teams/nickname';
import type { ParseTeamIdError } from '../teams/parseTeamId';

type Repository = TeamsRepository & PreferencesRepository;

type AddErrorView =
  | { kind: 'parse'; error: ParseTeamIdError }
  | { kind: 'duplicate' }
  | { kind: 'nickname_too_long' }
  | { kind: 'demo_id_required' }
  | { kind: 'real_mode_demo_id' }
  | { kind: 'proxy'; code: ProxyErrorCode };

function errorMessageKey(error: AddErrorView): string {
  if (error.kind === 'parse') return `teams.errors.${error.error}`;
  if (error.kind === 'proxy') return `teams.states.${error.code}`;
  return `teams.errors.${error.kind}`;
}

function isRetryable(error: AddErrorView): boolean {
  return error.kind === 'proxy' && error.code !== 'not_found';
}

function toErrorView(result: AddTeamResult): AddErrorView | null {
  switch (result.outcome) {
    case 'added':
      return null;
    case 'parse_error':
      return { kind: 'parse', error: result.error };
    case 'nickname_too_long':
      return { kind: 'nickname_too_long' };
    case 'duplicate':
      return { kind: 'duplicate' };
    case 'demo_id_required':
      return { kind: 'demo_id_required' };
    case 'real_mode_demo_id':
      return { kind: 'real_mode_demo_id' };
    case 'proxy_error':
      return { kind: 'proxy', code: result.code };
  }
}

const DEMO_QUICK_ADD_IDS = [DEMO_MIN_TEAM_ID + 1, DEMO_MIN_TEAM_ID + 2];

const inputClass =
  'w-full min-h-11 rounded-xl border border-line bg-canvas px-3.5 py-2 text-base text-ink placeholder:text-muted';
const primaryButtonClass =
  'inline-flex min-h-11 items-center justify-center rounded-xl bg-accent-bg px-4 py-2 text-sm font-bold text-on-accent transition motion-safe:hover:-translate-y-px motion-safe:active:scale-95 disabled:opacity-60';
const secondaryButtonClass =
  'inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink transition motion-safe:hover:border-accent motion-safe:active:scale-95';

export function TeamsPage({
  repository,
  fetchImpl,
}: {
  repository?: Repository;
  fetchImpl?: typeof fetch;
} = {}) {
  const { locale, t } = useLocale();
  const queryClient = useQueryClient();
  const repo: Repository = repository ?? getRepository();

  const [modeOverride, setModeOverride] = useState<DataMode | null>(null);
  const [teamIdInput, setTeamIdInput] = useState('');
  const [nicknameInput, setNicknameInput] = useState('');
  const [addError, setAddError] = useState<AddErrorView | null>(null);
  const [lastAttempt, setLastAttempt] = useState<{
    rawId: string;
    rawNickname: string;
    mode: DataMode;
  } | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editValue, setEditValue] = useState('');
  const [editTooLong, setEditTooLong] = useState(false);
  const [confirmingRemoveId, setConfirmingRemoveId] = useState<number | null>(
    null,
  );

  const modeQuery = useQuery({
    queryKey: ['dataMode'],
    queryFn: () => repo.getPreference(DATA_MODE_PREFERENCE_KEY),
  });
  const storedMode: DataMode =
    modeQuery.data === 'demo' ? 'demo' : 'real';
  const mode: DataMode = modeOverride ?? storedMode;

  const teamsQuery = useQuery({
    queryKey: ['teams'],
    queryFn: () => repo.listTeams(),
  });

  const invalidateTeams = () =>
    queryClient.invalidateQueries({ queryKey: ['teams'] });

  const addMutation = useMutation({
    mutationFn: async (attempt: {
      rawId: string;
      rawNickname: string;
      mode: DataMode;
    }) =>
      addTeam(attempt.rawId, attempt.rawNickname, {
        repository: repo,
        mode: attempt.mode,
        validateEntry: createEntryValidator(attempt.mode, fetchImpl),
      }),
    onSuccess: (result) => {
      const view = toErrorView(result);
      setAddError(view);
      if (result.outcome === 'added') {
        setTeamIdInput('');
        setNicknameInput('');
        setLastAttempt(null);
        void invalidateTeams();
      }
    },
    onError: () => {
      setAddError({ kind: 'proxy', code: 'unavailable_source' });
    },
  });

  const renameMutation = useMutation({
    mutationFn: async (input: { teamId: number; nickname: string | null }) =>
      repo.updateNickname(input.teamId, input.nickname),
    onSuccess: () => {
      setEditingId(null);
      setEditTooLong(false);
      void invalidateTeams();
    },
  });

  const removeMutation = useMutation({
    mutationFn: async (teamId: number) => repo.removeTeam(teamId),
    onSuccess: () => {
      setConfirmingRemoveId(null);
      void invalidateTeams();
    },
  });

  function submitAdd(rawId: string, rawNickname: string) {
    const attempt = { rawId, rawNickname, mode };
    setLastAttempt(attempt);
    setAddError(null);
    addMutation.mutate(attempt);
  }

  function changeMode(next: DataMode) {
    setModeOverride(next);
    setAddError(null);
    void repo.setPreference(DATA_MODE_PREFERENCE_KEY, next).catch(() => {
      // The toggle still applies for this session if storage fails.
    });
  }

  function startEdit(teamId: number, current: string | null) {
    setEditingId(teamId);
    setEditValue(current ?? '');
    setEditTooLong(false);
    setConfirmingRemoveId(null);
  }

  function saveEdit(teamId: number) {
    const normalized = normalizeNickname(editValue);
    if (!normalized.ok) {
      setEditTooLong(true);
      return;
    }
    renameMutation.mutate({ teamId, nickname: normalized.value });
  }

  const teams = teamsQuery.data ?? [];
  const isDemoMode = mode === 'demo';
  const dateLocale = locale === 'ar' ? 'ar-u-nu-latn' : 'en';

  return (
    <section
      aria-labelledby="teams-title"
      className="app-card-gradient relative overflow-hidden rounded-2xl border border-line p-6 shadow-sm md:p-8"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-neon-a via-accent to-neon-b"
      />
      <div className="relative">
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-line bg-canvas text-neon-a">
          <TeamsIcon className="h-6 w-6" duotone />
        </span>
        <h1 id="teams-title" className="mt-5 text-3xl font-bold leading-tight">
          {t('pages.teams.title')}
        </h1>
        <p className="mt-3 max-w-prose leading-relaxed text-muted">
          {t('pages.teams.description')}
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-sm font-bold">{t('teams.modeLabel')}</span>
          <div role="group" aria-label={t('teams.modeLabel')} className="flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={!isDemoMode}
              onClick={() => changeMode('real')}
              className={
                !isDemoMode
                  ? 'inline-flex min-h-11 items-center rounded-xl bg-accent-bg px-4 py-2 text-sm font-bold text-on-accent shadow-sm'
                  : secondaryButtonClass
              }
            >
              {t('teams.modeReal')}
            </button>
            <button
              type="button"
              aria-pressed={isDemoMode}
              onClick={() => changeMode('demo')}
              className={
                isDemoMode
                  ? 'inline-flex min-h-11 items-center rounded-xl bg-accent-bg px-4 py-2 text-sm font-bold text-on-accent shadow-sm'
                  : secondaryButtonClass
              }
            >
              {t('teams.modeDemo')}
            </button>
          </div>
        </div>

        {isDemoMode && (
          <p className="mt-4 inline-flex min-h-11 items-center rounded-full border border-neon-b-deep bg-canvas px-4 py-2 text-sm font-bold text-ink">
            {t('teams.demoLabel')}
          </p>
        )}

        <form
          className="mt-6 flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            submitAdd(teamIdInput, nicknameInput);
          }}
        >
          <div>
            <label htmlFor="team-id" className="mb-2 block text-sm font-bold">
              {t('teams.teamIdLabel')}
            </label>
            <input
              id="team-id"
              type="text"
              inputMode="numeric"
              dir="ltr"
              autoComplete="off"
              value={teamIdInput}
              placeholder={t('teams.teamIdPlaceholder')}
              onChange={(event) => setTeamIdInput(event.target.value)}
              className={inputClass}
              aria-describedby="team-id-hint"
            />
            <p id="team-id-hint" className="mt-1.5 text-sm text-muted">
              {t('teams.teamIdHint')}
            </p>
          </div>
          <div>
            <label
              htmlFor="team-nickname"
              className="mb-2 block text-sm font-bold"
            >
              {t('teams.nicknameLabel')}
            </label>
            <input
              id="team-nickname"
              type="text"
              autoComplete="off"
              value={nicknameInput}
              placeholder={t('teams.nicknamePlaceholder')}
              onChange={(event) => setNicknameInput(event.target.value)}
              className={inputClass}
              aria-describedby="nickname-hint"
            />
            <p id="nickname-hint" className="mt-1.5 text-sm text-muted">
              {t('teams.nicknameHint')}
            </p>
          </div>
          {isDemoMode && (
            <div>
              <p className="text-sm text-muted">{t('teams.demoHint')}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {DEMO_QUICK_ADD_IDS.map((demoId) => (
                  <button
                    key={demoId}
                    type="button"
                    onClick={() => setTeamIdInput(String(demoId))}
                    className={secondaryButtonClass}
                  >
                    {t('teams.demoQuickAdd')}{' '}
                    <span dir="ltr" className="[unicode-bidi:isolate]">
                      {demoId}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
          <button
            type="submit"
            disabled={addMutation.isPending}
            className={primaryButtonClass}
          >
            {addMutation.isPending ? t('teams.adding') : t('teams.addButton')}
          </button>
        </form>

        {addError && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-line bg-canvas p-4"
          >
            <p className="leading-relaxed">{t(errorMessageKey(addError))}</p>
            {isRetryable(addError) && lastAttempt && (
              <button
                type="button"
                onClick={() => submitAdd(lastAttempt.rawId, lastAttempt.rawNickname)}
                className={`${secondaryButtonClass} mt-3`}
              >
                {t('teams.retry')}
              </button>
            )}
          </div>
        )}

        <h2 className="mt-8 text-xl font-bold">{t('teams.listTitle')}</h2>

        {teamsQuery.isPending ? (
          <div aria-busy="true" role="status" className="mt-4">
            <span className="sr-only">{t('teams.states.loading')}</span>
            <div aria-hidden="true" className="flex flex-col gap-3">
              {[0, 1, 2].map((index) => (
                <div
                  key={index}
                  className="h-24 rounded-2xl border border-line bg-canvas motion-safe:animate-pulse"
                />
              ))}
            </div>
          </div>
        ) : teamsQuery.isError ? (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-line bg-canvas p-4"
          >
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
          <div className="mt-4 rounded-2xl border border-line bg-canvas p-6 text-center">
            <TeamsIcon className="mx-auto h-10 w-10 text-neon-a" />
            <p className="mt-3 text-lg font-bold">{t('teams.states.emptyTitle')}</p>
            <p className="mx-auto mt-2 max-w-prose leading-relaxed text-muted">
              {t('teams.states.emptyBody')}
            </p>
          </div>
        ) : (
          <ul className="mt-4 flex flex-col gap-4">
            {teams.map((team) => {
              const demo = isDemoTeamId(team.teamId);
              const formattedDate = new Intl.DateTimeFormat(dateLocale, {
                dateStyle: 'medium',
              }).format(new Date(team.createdAt));
              return (
                <li
                  key={team.teamId}
                  className="app-card-gradient rounded-2xl border border-line p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="break-words text-xl font-bold leading-snug [overflow-wrap:anywhere]">
                        {team.nickname ?? t('teams.unnamedTeam')}
                      </h3>
                      <p className="mt-1 text-muted">
                        {t('teams.teamIdLabel')}:{' '}
                        <span
                          dir="ltr"
                          className="font-bold text-ink [unicode-bidi:isolate]"
                        >
                          {team.teamId}
                        </span>
                      </p>
                      <p className="mt-1 text-sm text-muted">
                        {t('teams.added')}{' '}
                        <time dateTime={team.createdAt}>{formattedDate}</time>
                      </p>
                    </div>
                    {demo && (
                      <span className="inline-flex min-h-11 items-center rounded-full border border-neon-b-deep bg-surface px-3.5 py-1.5 text-sm font-bold">
                        {t('teams.demoBadge')}
                      </span>
                    )}
                  </div>

                  {editingId === team.teamId ? (
                    <div className="mt-4">
                      <label
                        htmlFor={`edit-nickname-${team.teamId}`}
                        className="mb-2 block text-sm font-bold"
                      >
                        {t('teams.nicknameInputLabel')}
                      </label>
                      <input
                        id={`edit-nickname-${team.teamId}`}
                        type="text"
                        autoComplete="off"
                        value={editValue}
                        onChange={(event) => {
                          setEditValue(event.target.value);
                          setEditTooLong(false);
                        }}
                        className={inputClass}
                      />
                      {editTooLong && (
                        <p role="alert" className="mt-2 leading-relaxed">
                          {t('teams.errors.nickname_too_long')}
                        </p>
                      )}
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => saveEdit(team.teamId)}
                          className={primaryButtonClass}
                        >
                          {t('teams.save')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(null);
                            setEditTooLong(false);
                          }}
                          className={secondaryButtonClass}
                        >
                          {t('teams.cancel')}
                        </button>
                      </div>
                    </div>
                  ) : confirmingRemoveId === team.teamId ? (
                    <div className="mt-4 rounded-xl border border-line bg-surface p-4">
                      <p className="font-bold">{t('teams.removeConfirmTitle')}</p>
                      <p className="mt-1 leading-relaxed text-muted">
                        {t('teams.removeConfirmBody')}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => removeMutation.mutate(team.teamId)}
                          className={primaryButtonClass}
                        >
                          {t('teams.removeConfirmButton')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmingRemoveId(null)}
                          className={secondaryButtonClass}
                        >
                          {t('teams.cancel')}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Link
                        to={`/gameweek?team=${team.teamId}`}
                        className={secondaryButtonClass}
                      >
                        {t('gameweek.viewForTeam')}
                      </Link>
                      <Link
                        to={`/history?team=${team.teamId}`}
                        className={secondaryButtonClass}
                      >
                        {t('history.viewForTeam')}
                      </Link>
                      <button
                        type="button"
                        onClick={() => startEdit(team.teamId, team.nickname)}
                        className={secondaryButtonClass}
                      >
                        {t('teams.edit')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmingRemoveId(team.teamId);
                          setEditingId(null);
                        }}
                        className={secondaryButtonClass}
                      >
                        {t('teams.remove')}
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
