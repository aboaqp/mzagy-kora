import type {
  BootstrapRoundEvent,
  RoundState,
} from '../dashboard/roundState';

// Gameweek selection (M3, D-20): "started" is derived ONLY from the
// verified bootstrap round-state flags — a gameweek has started when
// its event is finished OR is_current. Dates are never consulted.
// When bootstrap events are unavailable the result is null everywhere
// and the UI shows "Round state unavailable" with no selection.
export type GameweekRoundState = RoundState | 'upcoming' | null;

export function gameweekHasStarted(event: BootstrapRoundEvent): boolean {
  return event.finished || event.is_current;
}

export function gameweekStateFor(
  events: readonly BootstrapRoundEvent[] | null | undefined,
  gameweek: number,
): GameweekRoundState {
  if (!events) return null;
  const event = events.find((candidate) => candidate.id === gameweek);
  if (!event) return null;
  if (event.finished && event.data_checked) return 'finished';
  if (event.finished) return 'finished_points_pending';
  if (event.is_current) return 'live';
  return 'upcoming';
}

export function selectableGameweeks(
  events: readonly BootstrapRoundEvent[] | null | undefined,
): number[] {
  if (!events) return [];
  const started = events
    .filter(gameweekHasStarted)
    .map((event) => event.id)
    .filter((id) => Number.isInteger(id) && id >= 1 && id <= 38)
    .sort((a, b) => a - b);
  return started;
}

/**
 * Default selection: the current gameweek when it has started, else
 * the latest started gameweek, else null (nothing selectable).
 */
export function defaultGameweek(
  events: readonly BootstrapRoundEvent[] | null | undefined,
): number | null {
  if (!events) return null;
  const current = events.find((event) => event.is_current);
  if (current && gameweekHasStarted(current)) return current.id;
  const started = selectableGameweeks(events);
  return started.length > 0 ? started[started.length - 1] : null;
}
