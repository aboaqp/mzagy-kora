import { describe, expect, it } from 'vitest';
import {
  PRODUCTION_ROUND_STATE_SOURCE,
  resolveRoundState,
  type VerifiedRoundStateSource,
} from './roundState';

describe('resolveRoundState', () => {
  it('returns null (unavailable) for the production source', () => {
    // No verified bootstrap-static round-state source exists yet, so
    // production passes null and the UI shows "Round state unavailable".
    expect(PRODUCTION_ROUND_STATE_SOURCE).toBeNull();
    expect(resolveRoundState(PRODUCTION_ROUND_STATE_SOURCE)).toBeNull();
    expect(resolveRoundState(null)).toBeNull();
    expect(resolveRoundState(undefined)).toBeNull();
  });

  it('returns a state only from an explicitly verified source flag', () => {
    const live: VerifiedRoundStateSource = { verified: true, state: 'live' };
    expect(resolveRoundState(live)).toBe('live');
    expect(
      resolveRoundState({ verified: true, state: 'upcoming' }),
    ).toBe('upcoming');
    expect(
      resolveRoundState({ verified: true, state: 'finished' }),
    ).toBe('finished');
  });

  it('never derives "live" from an unverified or forged source object', () => {
    // A source that is not marked verified must not produce a live
    // label, however it was constructed. Dates are never consulted:
    // this module accepts no date input at all.
    const forged = { state: 'live' } as unknown as VerifiedRoundStateSource;
    expect(resolveRoundState(forged)).toBeNull();
    const unverified = {
      verified: false,
      state: 'live',
    } as unknown as VerifiedRoundStateSource;
    expect(resolveRoundState(unverified)).toBeNull();
  });
});
