// TEST FIXTURE. Not 2026/27 values.
//
// Every number in this factory is invented for hand-calculated
// tests and deliberately differs from the shipped rules:
// - squad size 12 (quotas GK 2 / DEF 4 / MID 4 / FWD 2), max 2 per
//   club, starting-XI minima GK 1 (exact), DEF 2, MID 2, FWD 1
//   (the engine derives XI maxima only from the definitional XI
//   total of 11 plus these minima);
// - budget amount 10 (£10m = 100 tenths), selling keeps a quarter
//   of a rise rounded down, 2 free transfers, rollover cap 2,
//   hit cost 3 points, max 9 transfers without a chip, 1 of each
//   chip.
// The mutation tests change these values and expect engine results
// to change, proving the engine reads rules from the loader object
// instead of embedding constants. The ONLY test allowed to assert
// real 2026/27 values is the real-file test in
// src/rules/loader.test.ts.

export interface RulesFixtureOverrides {
  squadSize?: { status?: string; value?: unknown };
  maxPlayersPerClub?: { status?: string; value?: unknown };
  positionQuotas?: { status?: string; value?: unknown };
  startingXIFormationRules?: { status?: string; value?: unknown };
  budgetInitial?: { status?: string; value?: unknown };
  sellingPriceRule?: { status?: string; value?: unknown };
  freePerGameweek?: { status?: string; value?: unknown };
  rollover?: { status?: string; value?: unknown };
  hitPoints?: { status?: string; value?: unknown };
  maxPerGameweekWithoutChip?: { status?: string; value?: unknown };
  chipsList?: { status?: string; value?: unknown };
  captainMultiplier?: { status?: string; value?: unknown };
  viceCaptainRule?: { status?: string; value?: unknown };
}

function field(
  value: unknown,
  override?: { status?: string; value?: unknown },
  sourceUrl: string | null = 'https://fixture.invalid/rules',
): Record<string, unknown> {
  const status = override?.status ?? 'verified';
  const resolvedValue =
    override?.value !== undefined
      ? override.value
      : status === 'verified'
        ? value
        : null;
  return {
    value: resolvedValue,
    status,
    sourceUrl: status === 'verified' ? sourceUrl : null,
    quote: status === 'verified' ? 'TEST FIXTURE. Not 2026/27 values.' : null,
  };
}

export function makeRulesFixtureJson(
  overrides: RulesFixtureOverrides = {},
): Record<string, unknown> {
  const startingXI = {
    GK: { min: 1, max: 1 },
    DEF: { min: 2 },
    MID: { min: 2 },
    FWD: { min: 1 },
  };
  return {
    season: field('2099/00'),
    squad: {
      size: field(12, overrides.squadSize),
      maxPlayersPerClub: field(2, overrides.maxPlayersPerClub),
      positionQuotas: field(
        {
          squad: { GK: 2, DEF: 4, MID: 4, FWD: 2 },
          startingXI,
        },
        overrides.positionQuotas,
      ),
      startingXIFormationRules: field(
        startingXI,
        overrides.startingXIFormationRules,
      ),
    },
    budget: {
      initial: field(
        { amount: 10, currency: 'GBP', unit: 'million' },
        overrides.budgetInitial,
      ),
    },
    sellingPrice: {
      rule: field(
        {
          onPriceRise:
            'keep one quarter of the increase, rounded down to the nearest unit',
          fractionOfRiseKept: 0.25,
          rounding: 'down to the nearest unit',
          example: 'TEST FIXTURE. Not 2026/27 values.',
          onPriceFall: 'selling price is the current price',
        },
        overrides.sellingPriceRule,
      ),
    },
    transfers: {
      freePerGameweek: field(
        { afterFirstDeadline: 2, beforeFirstDeadline: 'unlimited at no cost' },
        overrides.freePerGameweek,
      ),
      rollover: field(
        { allowed: true, carriedOverUntilUsed: true, maxStored: 2 },
        overrides.rollover,
      ),
      hitPoints: field(3, overrides.hitPoints),
      maxPerGameweekWithoutChip: field(
        9,
        overrides.maxPerGameweekWithoutChip,
      ),
    },
    chips: {
      list: field(
        {
          chips: [
            { name: 'Fixture Chip A', countPerSeason: 1, effect: 'fixture' },
            {
              name: 'Fixture Free Hit',
              countPerSeason: 1,
              effect: 'fixture free transfers for one gameweek',
              restrictions: [
                'cannot be played in Gameweek 1',
                'cannot be played in consecutive Gameweeks',
              ],
            },
            {
              name: 'Fixture Wildcard',
              countPerSeason: 1,
              effect: 'all transfers free',
              restrictions: ['cannot be played in Gameweek 1'],
            },
          ],
          usageRules: { oneChipPerGameweek: true },
        },
        overrides.chipsList,
      ),
      firstHalfDeadline: {
        value: null,
        status: 'conflict',
        sourceUrl: null,
        quote: [
          { url: 'https://fixture.invalid/a', quote: 'TEST FIXTURE.' },
          { url: 'https://fixture.invalid/b', quote: 'TEST FIXTURE.' },
        ],
      },
    },
    captain: {
      multiplier: field(2, overrides.captainMultiplier),
      viceCaptainRule: field(
        {
          captainPlaysNoMinutes: 'passes to vice-captain',
          bothPlayNoMinutes: 'nobody is doubled',
        },
        overrides.viceCaptainRule,
      ),
    },
    autoSubs: {
      rule: field({
        playingDefinition: 'appearance or card',
        goalkeeper: 'fixture gk clause',
        outfield: 'fixture outfield clause',
        priorityOrder: 'bench order',
      }),
    },
    deadlines: {
      rule: field({ definition: 'fixture deadline' }),
    },
  };
}
