// Round state fields in bootstrap-static/ are UNVERIFIED (D-20,
// STATUS.md). No field name may be guessed and no state may be derived
// from dates. The only accepted input is a source object that is
// explicitly marked verified; production passes null, so the UI shows
// "Round state unavailable". A "live" state can therefore appear only
// when a verified source flag affirmatively reports it (D-21) — there
// is no such source in production data yet.
export type RoundState =
  | 'upcoming'
  | 'live'
  | 'finished'
  | 'finished_points_pending';

export interface VerifiedRoundStateSource {
  readonly verified: true;
  readonly state: RoundState;
}

export const PRODUCTION_ROUND_STATE_SOURCE: VerifiedRoundStateSource | null =
  null;

export function resolveRoundState(
  source: VerifiedRoundStateSource | null | undefined,
): RoundState | null {
  if (source === null || source === undefined) {
    return null;
  }
  return source.verified === true ? source.state : null;
}
