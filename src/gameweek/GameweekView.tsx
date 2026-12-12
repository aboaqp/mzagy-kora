import { useState } from 'react';
import { useLocale } from '../i18n/LocaleProvider';
import type {
  GameweekModel,
  GameweekPlayer,
  PositionKey,
} from './computeGameweek';

// Display-only views over ONE computed model (M3): switching between
// list and pitch never recalculates anything — both views read the
// same figures from the same model object.
//
// List view is the screen-reader equivalent of the pitch: every row
// and every pitch slot is focusable (tabIndex 0) and carries an
// accessible name with position + name + points (plus captain /
// substitution markers as text, never colour alone).
//
// Pitch graphics are never mirrored: the pitch container is pinned
// dir="ltr" in both locales (only the slot text follows the locale
// via dir="auto"), the goalkeeper line is last in the column in
// both LTR and RTL, and no mirror transform is applied anywhere.

type ViewMode = 'list' | 'pitch';

const LINE_ORDER: readonly PositionKey[] = ['GK', 'DEF', 'MID', 'FWD'];
const PITCH_LINE_ORDER: readonly PositionKey[] = ['FWD', 'MID', 'DEF', 'GK'];

function format(
  template: string,
  values: Record<string, string | number>,
): string {
  let result = template;
  for (const [key, value] of Object.entries(values)) {
    result = result.split(`{${key}}`).join(String(value));
  }
  return result;
}

function captainMarker(
  player: GameweekPlayer,
  model: GameweekModel,
  t: (path: string) => string,
): string | null {
  if (player.element !== model.effectiveCaptainElement) return null;
  return player.isViceCaptain && !player.isCaptain
    ? t('gameweek.viceCaptain')
    : t('gameweek.captain');
}

function slotAriaLabel(
  player: GameweekPlayer,
  model: GameweekModel,
  t: (path: string) => string,
): string {
  const parts: string[] = [
    format(t('gameweek.slotLabel'), {
      position: t(`gameweek.positions.${player.position}`),
      name: player.name,
      points: `${player.points} ${t('gameweek.points')}`,
    }),
  ];
  const marker = captainMarker(player, model, t);
  if (marker) parts.push(marker);
  if (player.substitutedInForName) {
    parts.push(
      format(t('gameweek.substitutedInFor'), {
        name: player.substitutedInForName,
      }),
    );
  }
  return parts.join(', ');
}

const chipClass = (position: PositionKey): string =>
  `gameweek-chip-${position.toLowerCase()}`;

function PlayerMarkers({
  player,
  model,
}: {
  player: GameweekPlayer;
  model: GameweekModel;
}) {
  const { t } = useLocale();
  const marker = captainMarker(player, model, t);
  return (
    <>
      {marker && (
        <span className="text-xs font-bold">
          ({marker})
        </span>
      )}
      {player.substitutedInForName && (
        <span className="text-xs font-semibold">
          {format(t('gameweek.substitutedInFor'), {
            name: player.substitutedInForName,
          })}
        </span>
      )}
    </>
  );
}

export function GameweekFigures({ model }: { model: GameweekModel }) {
  const { t } = useLocale();
  const roundStateUnavailable = model.roundState === null;
  const effectiveCaptain = model.effectiveLineup.find(
    (player) => player.element === model.effectiveCaptainElement,
  );

  return (
    <div className="flex flex-col gap-3">
      {roundStateUnavailable ? (
        <p className="inline-flex min-h-11 items-center rounded-full border border-line bg-canvas px-4 py-2 text-sm font-bold">
          {t('gameweek.roundStateUnavailable')}
        </p>
      ) : (
        <p className="flex flex-wrap gap-2">
          <span className="inline-flex min-h-11 items-center rounded-full border border-line bg-canvas px-4 py-2 text-sm font-bold">
            {model.status === 'final'
              ? t('gameweek.final')
              : t('gameweek.provisional')}
          </span>
          {model.roundState === 'live' && (
            <span className="inline-flex min-h-11 items-center rounded-full border border-line bg-canvas px-4 py-2 text-sm font-bold">
              {t('gameweek.live')}
            </span>
          )}
        </p>
      )}

      <dl className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-3">
        <div className="rounded-xl border border-line bg-canvas p-3">
          <dt className="text-sm font-bold text-muted">
            {t('gameweek.gross')}
          </dt>
          <dd className="mt-1 text-2xl font-bold">
            <span dir="ltr" className="[unicode-bidi:isolate]">
              {model.gross}
            </span>
          </dd>
        </div>
        <div className="rounded-xl border border-line bg-canvas p-3">
          <dt className="text-sm font-bold text-muted">
            {t('gameweek.transferCost')}
          </dt>
          <dd className="mt-1 text-2xl font-bold">
            {model.transferCost === null ? (
              <span className="text-base">{t('gameweek.transferCostUnavailable')}</span>
            ) : (
              <span dir="ltr" className="[unicode-bidi:isolate]">
                {model.transferCost}
              </span>
            )}
          </dd>
        </div>
        {model.net !== null && (
          <div className="rounded-xl border border-line bg-canvas p-3">
            <dt className="text-sm font-bold text-muted">
              {t('gameweek.net')}
            </dt>
            <dd className="mt-1 text-2xl font-bold">
              <span dir="ltr" className="[unicode-bidi:isolate]">
                {model.net}
              </span>
            </dd>
          </div>
        )}
      </dl>

      {effectiveCaptain && (
        <p className="text-sm font-semibold">
          {format(t('gameweek.captainMultiplier'), {
            multiplier: model.captainMultiplier,
          })}
          {': '}
          <span dir="auto">{effectiveCaptain.name}</span>
        </p>
      )}
      {!effectiveCaptain && model.captainElement !== null && (
        <p className="text-sm font-semibold">
          {t('gameweek.captainNotApplied')}
        </p>
      )}

      <p className="text-sm text-muted">
        {model.officialTotal === null ? (
          t('gameweek.officialUnavailable')
        ) : (
          <>
            {t('gameweek.officialTotal')}:{' '}
            <span dir="ltr" className="font-bold text-ink [unicode-bidi:isolate]">
              {model.officialTotal}
            </span>
          </>
        )}
      </p>

      {/* E-26: "calculated" in the warning is the NET figure. The
          net!==null guard is belt-and-braces (mismatch is already
          false when net is null) so no number is ever fabricated. */}
      {model.mismatch && model.officialTotal !== null && model.net !== null && (
        <p
          role="alert"
          className="rounded-xl border border-line bg-surface p-3 leading-relaxed"
        >
          {format(t('gameweek.mismatchWarning'), {
            official: model.officialTotal,
            calculated: model.net,
          })}
        </p>
      )}
    </div>
  );
}

function ListRow({
  player,
  model,
}: {
  player: GameweekPlayer;
  model: GameweekModel;
}) {
  const { t } = useLocale();
  return (
    <li
      tabIndex={0}
      aria-label={slotAriaLabel(player, model, t)}
      className="flex min-h-11 flex-wrap items-center gap-2 rounded-xl border border-line bg-canvas px-3 py-2"
    >
      <span
        className={`${chipClass(player.position)} inline-flex min-h-8 items-center rounded-full px-2.5 py-1 text-xs font-bold`}
      >
        {t(`gameweek.positions.${player.position}`)}
      </span>
      <span dir="auto" className="min-w-0 flex-1 break-words font-semibold">
        {player.name}
      </span>
      <PlayerMarkers player={player} model={model} />
      <span className="text-sm text-muted">
        {t('gameweek.points')}:{' '}
        <span dir="ltr" className="font-bold text-ink [unicode-bidi:isolate]">
          {player.points}
        </span>
      </span>
    </li>
  );
}

export function GameweekListView({ model }: { model: GameweekModel }) {
  const { t } = useLocale();
  return (
    <div className="flex flex-col gap-5">
      <section aria-label={t('gameweek.startingLineup')}>
        <h3 className="text-lg font-bold">{t('gameweek.startingLineup')}</h3>
        {LINE_ORDER.map((position) => {
          const players = model.effectiveLineup.filter(
            (player) => player.position === position,
          );
          if (players.length === 0) return null;
          return (
            <div key={position} className="mt-3">
              <h4 className="text-sm font-bold text-muted">
                {t(`gameweek.positions.${position}`)}
              </h4>
              <ul className="mt-2 flex flex-col gap-2">
                {players.map((player) => (
                  <ListRow key={player.element} player={player} model={model} />
                ))}
              </ul>
            </div>
          );
        })}
      </section>

      <section aria-label={t('gameweek.bench')}>
        <h3 className="text-lg font-bold">{t('gameweek.bench')}</h3>
        <ul className="mt-3 flex flex-col gap-2">
          {model.bench.map((player) => (
            <ListRow key={player.element} player={player} model={model} />
          ))}
        </ul>
      </section>

      {model.substitutions.length > 0 && (
        <section aria-label={t('gameweek.substitutions')}>
          <h3 className="text-lg font-bold">{t('gameweek.substitutions')}</h3>
          <ul className="mt-2 flex flex-col gap-1">
            {model.substitutions.map((sub) => (
              <li key={`${sub.outElement}-${sub.inElement}`} className="text-sm font-semibold">
                {format(t('gameweek.substitutionLine'), {
                  inName: sub.inName,
                  outName: sub.outName,
                })}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function PitchSlot({
  player,
  model,
}: {
  player: GameweekPlayer;
  model: GameweekModel;
}) {
  const { t } = useLocale();
  return (
    <div
      tabIndex={0}
      aria-label={slotAriaLabel(player, model, t)}
      data-position={player.position}
      data-element={player.element}
      className={`${chipClass(player.position)} flex min-w-24 flex-1 flex-col items-center gap-0.5 rounded-xl px-2 py-2 text-center shadow-sm sm:min-w-28`}
    >
      <span className="text-[11px] font-bold uppercase" dir="auto">
        {t(`gameweek.positions.${player.position}`)}
      </span>
      <span className="break-words text-sm font-bold leading-tight" dir="auto">
        {player.name}
      </span>
      <span className="text-sm font-bold">
        <span dir="ltr" className="[unicode-bidi:isolate]">
          {player.points}
        </span>{' '}
        <span className="text-xs font-semibold">{t('gameweek.points')}</span>
      </span>
      <PlayerMarkers player={player} model={model} />
    </div>
  );
}

export function GameweekPitchView({ model }: { model: GameweekModel }) {
  return (
    <div
      data-testid="gameweek-pitch"
      dir="ltr"
      className="gameweek-pitch relative flex flex-col gap-3 overflow-hidden rounded-2xl border border-line p-4"
    >
      {/* Decorative pitch markings only (aria-hidden): graphics never
          carry meaning and never mirror — the container stays LTR. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-6 top-1/2 h-px bg-line-soft"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full border border-line-soft"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-10 bottom-3 h-14 rounded-t-xl border border-b-0 border-line-soft"
      />
      <div className="relative flex flex-col gap-3">
        {PITCH_LINE_ORDER.map((position) => {
          const players = model.effectiveLineup.filter(
            (player) => player.position === position,
          );
          if (players.length === 0) return null;
          return (
            <div
              key={position}
              className="flex flex-wrap justify-center gap-2"
            >
              {players.map((player) => (
                <PitchSlot key={player.element} player={player} model={model} />
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const toggleButtonClass = (active: boolean): string =>
  active
    ? 'inline-flex min-h-11 items-center justify-center rounded-xl bg-accent-bg px-4 py-2 text-sm font-bold text-on-accent shadow-sm'
    : 'inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink transition motion-safe:hover:border-accent motion-safe:active:scale-95 disabled:opacity-60';

export function GameweekView({ model }: { model: GameweekModel }) {
  const { t } = useLocale();
  const [view, setView] = useState<ViewMode>('list');

  return (
    <div className="flex flex-col gap-5">
      <GameweekFigures model={model} />

      <div
        role="group"
        aria-label={t('gameweek.viewModeLabel')}
        className="flex flex-wrap gap-2"
      >
        <button
          type="button"
          aria-pressed={view === 'list'}
          onClick={() => setView('list')}
          className={toggleButtonClass(view === 'list')}
        >
          {t('gameweek.listView')}
        </button>
        <button
          type="button"
          aria-pressed={view === 'pitch'}
          onClick={() => setView('pitch')}
          className={toggleButtonClass(view === 'pitch')}
        >
          {t('gameweek.pitchView')}
        </button>
      </div>

      {view === 'list' ? (
        <GameweekListView model={model} />
      ) : (
        <GameweekPitchView model={model} />
      )}
    </div>
  );
}
