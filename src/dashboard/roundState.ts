// Round-state fields are VERIFIED (owner-run probe-shapes output
// 2026-12-12, recorded in docs/DATA_CONTRACT.md): bootstrap-static
// events[] carry id:number and the booleans is_current, is_next,
// is_previous, finished and data_checked. Observed pattern that day
// (season state, league-independent): GW1-14 finished + data_checked
// (GW14 also is_previous), GW15 is_current only, GW16 is_next (+
// can_enter/can_manage), GW17-38 released only. No state is ever
// derived from dates.
//
// The resolver picks the CURRENT round first (the is_current event),
// because finished gameweeks always remain in the list after the
// season starts. Within the relevant event the mapping is:
//   finished && data_checked      -> finished
//   finished && !data_checked     -> finished_points_pending
//   is_current && !finished       -> live
//   is_next (and not current)     -> upcoming
// With no current/next event it falls back to the finished rules over
// any finished event; with no usable flags it returns null and the UI
// shows "Round state unavailable". "live" therefore appears only when
// a validated bootstrap event affirmatively carries is_current=true
// (D-21): a query error or absent flags can never produce it.
export type RoundState =
  | 'upcoming'
  | 'live'
  | 'finished'
  | 'finished_points_pending';

export interface BootstrapRoundEvent {
  readonly id: number;
  readonly is_current: boolean;
  readonly is_next: boolean;
  readonly is_previous: boolean;
  readonly finished: boolean;
  readonly data_checked: boolean;
}

function stateForEvent(event: BootstrapRoundEvent): RoundState {
  if (event.finished && event.data_checked) return 'finished';
  if (event.finished) return 'finished_points_pending';
  return event.is_current ? 'live' : 'upcoming';
}

export function resolveRoundState(
  events: readonly BootstrapRoundEvent[] | null | undefined,
): RoundState | null {
  if (events === null || events === undefined || events.length === 0) {
    return null;
  }

  const current = events.find((event) => event.is_current);
  if (current) {
    return stateForEvent(current);
  }

  const next = events.find((event) => event.is_next);
  if (next) {
    return stateForEvent(next);
  }

  const finishedChecked = events.find(
    (event) => event.finished && event.data_checked,
  );
  if (finishedChecked) return 'finished';

  const finishedUnchecked = events.find(
    (event) => event.finished && !event.data_checked,
  );
  if (finishedUnchecked) return 'finished_points_pending';

  return null;
}
