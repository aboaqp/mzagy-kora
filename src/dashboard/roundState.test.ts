import { describe, expect, it } from 'vitest';
import {
  resolveRoundState,
  type BootstrapRoundEvent,
} from './roundState';

// Fixtures mirror the owner probe-shapes pattern observed 2026-12-12
// (league-independent season state): GW1-14 finished + data_checked
// (GW14 also is_previous), GW15 is_current only, GW16 is_next
// (+ can_enter/can_manage), GW17-38 released only (all flags false).
function event(
  overrides: Partial<BootstrapRoundEvent> & { id: number },
): BootstrapRoundEvent {
  return {
    is_current: false,
    is_next: false,
    is_previous: false,
    finished: false,
    data_checked: false,
    ...overrides,
  };
}

describe('resolveRoundState from verified bootstrap events', () => {
  it('returns null for absent or empty events (UI shows unavailable)', () => {
    expect(resolveRoundState(null)).toBeNull();
    expect(resolveRoundState(undefined)).toBeNull();
    expect(resolveRoundState([])).toBeNull();
  });

  it('maps the observed 2026-12-12 pattern to live (GW15 current)', () => {
    // Finished GW1-14 and upcoming GW16 are also present: the resolver
    // must pick the CURRENT round, not any finished event.
    const events = [
      event({ id: 1, finished: true, data_checked: true }),
      event({
        id: 14,
        is_previous: true,
        finished: true,
        data_checked: true,
      }),
      event({ id: 15, is_current: true }),
      event({ id: 16, is_next: true }),
      event({ id: 17 }),
    ];
    expect(resolveRoundState(events)).toBe('live');
  });

  it('maps a current finished+checked event to finished', () => {
    expect(
      resolveRoundState([
        event({ id: 15, is_current: true, finished: true, data_checked: true }),
      ]),
    ).toBe('finished');
  });

  it('maps a current finished-but-unchecked event to finished_points_pending', () => {
    expect(
      resolveRoundState([
        event({ id: 15, is_current: true, finished: true, data_checked: false }),
      ]),
    ).toBe('finished_points_pending');
  });

  it('maps is_next with no current event to upcoming', () => {
    expect(
      resolveRoundState([
        event({ id: 14, finished: true, data_checked: true }),
        event({ id: 15, is_next: true }),
      ]),
    ).toBe('upcoming');
  });

  it('falls back to finished rules when no current/next event exists', () => {
    expect(
      resolveRoundState([
        event({ id: 14, finished: true, data_checked: true }),
        event({ id: 15 }),
      ]),
    ).toBe('finished');
    expect(
      resolveRoundState([
        event({ id: 14, finished: true, data_checked: false }),
      ]),
    ).toBe('finished_points_pending');
  });

  it('returns null when no event carries any usable flag (never guesses)', () => {
    // Released-only future events: no current/next/finished evidence.
    // Dates are never consulted — this module accepts no date input.
    expect(resolveRoundState([event({ id: 17 }), event({ id: 18 })])).toBeNull();
    expect(
      resolveRoundState([event({ id: 14, is_previous: true, finished: true, data_checked: true })]),
    ).toBe('finished');
  });
});
