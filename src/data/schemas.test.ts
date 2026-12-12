import { describe, expect, it } from 'vitest';
import {
  entryHistorySchema,
  entryPicksSchema,
  entryTransfersSchema,
  liveSchema,
} from './schemas';

// Fixtures mirror the VERIFIED structures recorded from the owner-run
// probe-gameweek output (finished GW14, 2026-12-12) in DATA_CONTRACT.
// Values here are synthetic test values, never recorded probe values.

const verifiedPick = {
  element: 101,
  element_type: 1,
  position: 1,
  is_captain: false,
  is_vice_captain: false,
  multiplier: 1,
};

const verifiedEntryHistory = {
  event: 14,
  total_points: 60,
  event_transfers_cost: 4,
  bank: 30,
  points: 64,
  overall_rank: 1234,
};

describe('entryPicksSchema (VERIFIED picks shape)', () => {
  it('accepts a verified picks body with active_chip null and empty automatic_subs', () => {
    const parsed = entryPicksSchema.safeParse({
      active_chip: null,
      automatic_subs: [],
      entry_history: verifiedEntryHistory,
      picks: [verifiedPick],
    });
    expect(parsed.success).toBe(true);
  });

  it.each([
    ['a string', 'bench_boost'],
    ['an object', { name: 'wildcard' }],
    ['a number', 7],
  ])(
    'tolerates active_chip as %s without interpreting it',
    (_label, activeChip) => {
      const parsed = entryPicksSchema.safeParse({
        active_chip: activeChip,
        automatic_subs: [{ anything: true }, 'unknown-item-shape'],
        entry_history: verifiedEntryHistory,
        picks: [verifiedPick],
      });
      expect(parsed.success).toBe(true);
    },
  );

  it.each([
    'element',
    'element_type',
    'position',
    'is_captain',
    'is_vice_captain',
    'multiplier',
  ] as const)('requires picks[].%s', (field) => {
    const broken = { ...verifiedPick } as Record<string, unknown>;
    delete broken[field];
    const parsed = entryPicksSchema.safeParse({
      entry_history: verifiedEntryHistory,
      picks: [broken],
    });
    expect(parsed.success).toBe(false);
  });

  it.each(['event', 'total_points', 'event_transfers_cost'] as const)(
    'requires entry_history.%s',
    (field) => {
      const broken = { ...verifiedEntryHistory } as Record<string, unknown>;
      delete broken[field];
      const parsed = entryPicksSchema.safeParse({
        entry_history: broken,
        picks: [verifiedPick],
      });
      expect(parsed.success).toBe(false);
    },
  );

  it('rejects non-number / non-boolean verified pick fields', () => {
    const parsed = entryPicksSchema.safeParse({
      entry_history: verifiedEntryHistory,
      picks: [{ ...verifiedPick, multiplier: '2', is_captain: 'yes' }],
    });
    expect(parsed.success).toBe(false);
  });
});

describe('liveSchema (VERIFIED live shape)', () => {
  it('accepts verified live elements with cards tolerated', () => {
    const parsed = liveSchema.safeParse({
      elements: [
        {
          id: 101,
          modified: false,
          explain: [],
          stats: {
            total_points: 6,
            played: true,
            minutes: 90,
            yellow_cards: 1,
            red_cards: 0,
            goals_scored: 0,
          },
        },
      ],
    });
    expect(parsed.success).toBe(true);
  });

  it.each(['total_points', 'played', 'minutes'] as const)(
    'requires stats.%s',
    (field) => {
      const stats: Record<string, unknown> = {
        total_points: 6,
        played: true,
        minutes: 90,
      };
      delete stats[field];
      const parsed = liveSchema.safeParse({
        elements: [{ id: 101, stats }],
      });
      expect(parsed.success).toBe(false);
    },
  );

  it('requires elements[].id and a stats object', () => {
    expect(liveSchema.safeParse({ elements: [{ stats: { total_points: 1, played: true, minutes: 1 } }] }).success).toBe(false);
    expect(liveSchema.safeParse({ elements: [{ id: 101 }] }).success).toBe(false);
    expect(liveSchema.safeParse({}).success).toBe(false);
  });
});

describe('entryHistorySchema (VERIFIED history shape)', () => {
  it('accepts verified current[] and tolerated past/chips', () => {
    const parsed = entryHistorySchema.safeParse({
      current: [verifiedEntryHistory],
      past: [{ rank: 10, rank_percentage: 50, season_name: '2025/26', total_points: 2000 }],
      chips: [{ event: 3, name: 'Wildcard', time: '2026-01-01T00:00:00.000Z' }],
    });
    expect(parsed.success).toBe(true);
  });

  it.each(['event', 'total_points', 'event_transfers_cost'] as const)(
    'requires current[].%s',
    (field) => {
      const broken = { ...verifiedEntryHistory } as Record<string, unknown>;
      delete broken[field];
      expect(
        entryHistorySchema.safeParse({ current: [broken] }).success,
      ).toBe(false);
    },
  );

  // M4: the chart metric is current[].points, a recorded number key in
  // the probe-gameweek entry_history set. The pre-M4 schema tolerated
  // its absence (unlisted loose key), so M4 requires it on current[]
  // items only.
  it('requires current[].points for the M4 chart metric', () => {
    const broken = { ...verifiedEntryHistory } as Record<string, unknown>;
    delete broken.points;
    expect(
      entryHistorySchema.safeParse({ current: [broken] }).success,
    ).toBe(false);
    expect(
      entryHistorySchema.safeParse({
        current: [{ ...verifiedEntryHistory, points: '64' }],
      }).success,
    ).toBe(false);
  });

  it('does not require points on picks entry_history (M3 set unchanged)', () => {
    const withoutPoints = { ...verifiedEntryHistory } as Record<
      string,
      unknown
    >;
    delete withoutPoints.points;
    const parsed = entryPicksSchema.safeParse({
      active_chip: null,
      automatic_subs: [],
      entry_history: withoutPoints,
      picks: [verifiedPick],
    });
    expect(parsed.success).toBe(true);
  });
});

describe('entryTransfersSchema (VERIFIED transfers shape, tightened in M5)', () => {
  // Item keys/types recorded by owner probe-transfers (2026-12-12):
  // element_in/element_out/event/entry numbers, costs numbers,
  // time string. Values here are synthetic.
  const verifiedTransfer = {
    element_in: 201,
    element_in_cost: 75,
    element_out: 101,
    element_out_cost: 70,
    entry: 123,
    event: 6,
    time: '2026-01-01T00:00:00.000Z',
  };

  it('accepts a verified transfers array and tolerates the optional recorded fields', () => {
    expect(entryTransfersSchema.safeParse([verifiedTransfer]).success).toBe(true);
    const minimal = { element_in: 201, element_out: 101, event: 6 };
    expect(entryTransfersSchema.safeParse([minimal]).success).toBe(true);
    expect(entryTransfersSchema.safeParse([]).success).toBe(true);
  });

  it.each(['element_in', 'element_out', 'event'] as const)(
    'requires transfers[].%s',
    (field) => {
      const broken = { ...verifiedTransfer } as Record<string, unknown>;
      delete broken[field];
      expect(entryTransfersSchema.safeParse([broken]).success).toBe(false);
    },
  );

  it('rejects non-number values for the required transfer fields', () => {
    expect(
      entryTransfersSchema.safeParse([
        { ...verifiedTransfer, event: '6' },
      ]).success,
    ).toBe(false);
  });
});
