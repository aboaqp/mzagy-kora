import { describe, expect, it, vi } from 'vitest';
import {
  buildFplBaseline,
  freeHitGameweeksFromHistory,
  lastNonFreeHitGameweek,
  loadFplBaseline,
  nextUnstartedGameweek,
  type BaselinePick,
} from './baseline';

// TEST FIXTURE. Not 2026/27 values. Hand-calculated D-23 season:
//
// Fixture season (ids are invented element ids):
// - GW3: Wildcard played. Transfer event 3: element_out 3 ->
//   element_in 103. (The Wildcard itself is not a transfer-list
//   marker; its transfers are ordinary entries and are kept.)
// - GW4 picks (after the Wildcard): squad
//   [1, 2, 4, 5, 6, 103, 7, 8, 9, 10, 11, 12, 13, 14, 15]
//   in pick positions 1..15, captain 11 (position 11), vice 10,
//   bench positions 12..15 = [12, 13, 14, 15].
// - GW5: Free Hit played. Temporary transfers event 5:
//   1 -> 201 and 103 -> 202. These must be EXCLUDED from any
//   baseline built across GW5.
// - GW6 transfers: 2 -> 203 and 11 -> 204. These are kept.
//
// Baseline for target GW6:
//   Step 1: G' = last non-Free-Hit gameweek before 6. GW5 is a
//     Free Hit gameweek, so G' = 4.
//   Step 2: Start from GW4 picks above (Wildcard player 103 is
//     already in it via step 2 — the Wildcard transfers are kept
//     because no rule removes them; they predate G').
//   Step 3: Apply transfers with 4 < event <= 6, excluding event
//     5 (Free Hit): event 5 transfers (1->201, 103->202) are
//     excluded (2 excluded); event 6 transfers apply in their
//     slots: position of 2 becomes 203, position of 11 becomes
//     204 (2 applied).
//   Expected final squad:
//     [1, 203, 4, 5, 6, 103, 7, 8, 9, 10, 204, 12, 13, 14, 15]
//
// Baseline for target GW5 (Free Hit gameweek itself):
//   G' = 4 (GW4 is not a Free Hit gameweek). Transfers with
//   4 < event <= 5 excluding Free Hit events: the event 5
//   transfers are Free Hit transfers, so both are excluded and
//   the baseline is exactly the GW4 picks squad.

const GW4_SQUAD = [1, 2, 4, 5, 6, 103, 7, 8, 9, 10, 11, 12, 13, 14, 15];

function picksFor(squad: readonly number[]): BaselinePick[] {
  return squad.map((element, index) => ({
    element,
    position: index + 1,
    is_captain: element === 11,
    is_vice_captain: element === 10,
  }));
}

const FIXTURE_TRANSFERS = [
  { element_in: 103, element_out: 3, event: 3 },
  { element_in: 201, element_out: 1, event: 5 },
  { element_in: 202, element_out: 103, event: 5 },
  { element_in: 203, element_out: 2, event: 6 },
  { element_in: 204, element_out: 11, event: 6 },
];

describe('D-23 baseline construction (hand-calculated fixture)', () => {
  it('target GW6: GW4 picks + post-GW4 transfers minus Free Hit GW5 transfers, Wildcard kept', () => {
    const result = buildFplBaseline({
      teamId: 123,
      targetGameweek: 6,
      sourcePicks: picksFor(GW4_SQUAD),
      transfers: FIXTURE_TRANSFERS,
      freeHitGameweeks: new Set([5]),
    });
    expect(result.baseline.playerIds).toEqual([
      1, 203, 4, 5, 6, 103, 7, 8, 9, 10, 204, 12, 13, 14, 15,
    ]);
    expect(result.baseline.sourceGameweek).toBe(4);
    expect(result.baseline.gameweek).toBe(6);
    expect(result.baseline.captainId).toBe(11);
    expect(result.baseline.viceCaptainId).toBe(10);
    expect(result.baseline.benchIds).toEqual([12, 13, 14, 15]);
    expect(result.appliedTransfers).toBe(2);
    expect(result.excludedFreeHitTransfers).toBe(2);
    expect(result.skippedTransfers).toBe(0);
    // Wildcard transfer kept: 103 (bought in the GW3 Wildcard)
    // survived into the baseline and was not removed by the GW5
    // Free Hit transfer that temporarily replaced him.
    expect(result.baseline.playerIds).toContain(103);
  });

  it('target GW5 (the Free Hit gameweek): baseline is exactly the GW4 picks', () => {
    const result = buildFplBaseline({
      teamId: 123,
      targetGameweek: 5,
      sourcePicks: picksFor(GW4_SQUAD),
      transfers: FIXTURE_TRANSFERS,
      freeHitGameweeks: new Set([5]),
    });
    expect(result.baseline.playerIds).toEqual(GW4_SQUAD);
    expect(result.baseline.sourceGameweek).toBe(4);
    expect(result.appliedTransfers).toBe(0);
    expect(result.excludedFreeHitTransfers).toBe(2);
  });

  it('skips a transfer whose outgoing player is not in the baseline', () => {
    const result = buildFplBaseline({
      teamId: 123,
      targetGameweek: 6,
      sourcePicks: picksFor(GW4_SQUAD),
      transfers: [
        ...FIXTURE_TRANSFERS,
        { element_in: 205, element_out: 999, event: 6 },
      ],
      freeHitGameweeks: new Set([5]),
    });
    expect(result.skippedTransfers).toBe(1);
    expect(result.baseline.playerIds).not.toContain(205);
  });

  it('lastNonFreeHitGameweek walks back over Free Hit gameweeks', () => {
    expect(lastNonFreeHitGameweek(6, new Set([5]))).toBe(4);
    expect(lastNonFreeHitGameweek(5, new Set([5]))).toBe(4);
    expect(lastNonFreeHitGameweek(6, new Set([5, 4, 3]))).toBe(2);
    expect(lastNonFreeHitGameweek(1, new Set())).toBeNull();
  });
});

describe('nextUnstartedGameweek (verified round-state flags only)', () => {
  const event = (overrides: Record<string, unknown>) => ({
    id: 1,
    is_current: false,
    is_next: false,
    is_previous: false,
    finished: false,
    data_checked: false,
    ...overrides,
  });

  it('prefers the is_next event', () => {
    expect(
      nextUnstartedGameweek([
        event({ id: 15, is_current: true }),
        event({ id: 16, is_next: true }),
      ]),
    ).toBe(16);
  });

  it('falls back to the lowest unfinished non-current event', () => {
    expect(
      nextUnstartedGameweek([
        event({ id: 1, is_current: true }),
        event({ id: 3 }),
        event({ id: 2 }),
      ]),
    ).toBe(2);
  });

  it('returns null when events are unavailable', () => {
    expect(nextUnstartedGameweek(undefined)).toBeNull();
    expect(nextUnstartedGameweek([])).toBeNull();
  });
});

describe('freeHitGameweeksFromHistory (verified chips[] keys)', () => {
  it('collects only items naming the Free Hit chip', () => {
    const gameweeks = freeHitGameweeksFromHistory(
      [
        { event: 5, name: 'Free Hit', time: 'fixture' },
        { event: 3, name: 'Wildcard', time: 'fixture' },
        { event: 'bad', name: 'Free Hit' },
        null,
      ],
      'Free Hit',
    );
    expect([...gameweeks]).toEqual([5]);
  });
});

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('loadFplBaseline (proxy reads only, mocks)', () => {
  function routedFetch(options: { transfersStatus?: number } = {}) {
    const calls: string[] = [];
    const fetchImpl = vi.fn(async (input: unknown) => {
      const url = String(input);
      calls.push(url);
      if (url.includes('/history/')) {
        return jsonResponse({
          current: [
            { event: 4, points: 10, total_points: 10, event_transfers_cost: 0 },
          ],
          past: [],
          chips: [
            { event: 5, name: 'Free Hit', time: 'fixture' },
            { event: 3, name: 'Wildcard', time: 'fixture' },
          ],
        });
      }
      if (url.includes('/transfers/')) {
        if (options.transfersStatus && options.transfersStatus !== 200) {
          return jsonResponse({ error: 'unavailable_source' }, options.transfersStatus);
        }
        return jsonResponse(FIXTURE_TRANSFERS);
      }
      if (url.includes('/event/4/picks/')) {
        return jsonResponse({
          active_chip: null,
          automatic_subs: [],
          entry_history: { event: 4, total_points: 10, event_transfers_cost: 0 },
          picks: picksFor(GW4_SQUAD).map((pick) => ({
            element: pick.element,
            element_type: 2,
            position: pick.position,
            is_captain: pick.is_captain,
            is_vice_captain: pick.is_vice_captain,
            multiplier: 1,
          })),
        });
      }
      return jsonResponse({ error: 'not_found' }, 404);
    }) as unknown as typeof fetch;
    return { fetchImpl, calls };
  }

  it('reads history, transfers and GW4 picks through /api and builds the hand baseline', async () => {
    const { fetchImpl, calls } = routedFetch();
    const loaded = await loadFplBaseline({
      teamId: 123,
      targetGameweek: 6,
      freeHitChipName: 'Free Hit',
      fetchImpl,
    });
    expect(loaded.result.baseline.playerIds).toEqual([
      1, 203, 4, 5, 6, 103, 7, 8, 9, 10, 204, 12, 13, 14, 15,
    ]);
    expect(loaded.result.baseline.sourceGameweek).toBe(4);
    expect(calls).toContain('/api/entry/123/history/');
    expect(calls).toContain('/api/entry/123/transfers/');
    expect(calls).toContain('/api/entry/123/event/4/picks/');
  });

  it('rejects when transfers are unavailable at runtime (manual fallback only)', async () => {
    const { fetchImpl } = routedFetch({ transfersStatus: 502 });
    await expect(
      loadFplBaseline({
        teamId: 123,
        targetGameweek: 6,
        freeHitChipName: 'Free Hit',
        fetchImpl,
      }),
    ).rejects.toBeTruthy();
  });
});
