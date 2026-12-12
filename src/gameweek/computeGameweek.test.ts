import { describe, expect, it } from 'vitest';
import { loadedRules } from '../rules/loader';
import {
  computeGameweek,
  playerPlayed,
  type ComputeGameweekInput,
  type PickInput,
} from './computeGameweek';
import {
  defaultGameweek,
  gameweekHasStarted,
  gameweekStateFor,
  selectableGameweeks,
} from './selection';
import type { BootstrapRoundEvent } from '../dashboard/roundState';

// Hand-calculated fixtures. Every expected value below is derived by
// hand from the verified rule clauses in rules/2026-27.json
// (autoSubs.rule, captain.multiplier, captain.viceCaptainRule,
// squad.startingXIFormationRules) and the reasoning is written above
// each expectation. Nothing is generated from the code under test.
//
// Default squad (4-4-2): element ids 1 GK; 2-5 DEF; 6-9 MID; 10-11 FWD;
// bench 12 GK, 13 DEF, 14 MID, 15 FWD (pick positions 12-15).
// Default base points: 1:6, 2:4, 3:5, 4:2, 5:3, 6:7, 7:8, 8:1, 9:4,
// 10:5 (captain), 11:9; bench 12:2, 13:3, 14:6, 15:1.
// Hand sum of starter base points: 6+4+5+2+3+7+8+1+4+5+9 = 54.
// Captain element 10 scores 5, so with the verified multiplier the
// no-substitution gross is 54 + 5 (extra copy) = 59.

interface SquadEntry {
  element: number;
  element_type: number;
  position: number;
}

const DEFAULT_SQUAD: SquadEntry[] = [
  { element: 1, element_type: 1, position: 1 },
  { element: 2, element_type: 2, position: 2 },
  { element: 3, element_type: 2, position: 3 },
  { element: 4, element_type: 2, position: 4 },
  { element: 5, element_type: 2, position: 5 },
  { element: 6, element_type: 3, position: 6 },
  { element: 7, element_type: 3, position: 7 },
  { element: 8, element_type: 3, position: 8 },
  { element: 9, element_type: 3, position: 9 },
  { element: 10, element_type: 4, position: 10 },
  { element: 11, element_type: 4, position: 11 },
  { element: 12, element_type: 1, position: 12 },
  { element: 13, element_type: 2, position: 13 },
  { element: 14, element_type: 3, position: 14 },
  { element: 15, element_type: 4, position: 15 },
];

const DEFAULT_POINTS: Record<number, number> = {
  1: 6, 2: 4, 3: 5, 4: 2, 5: 3, 6: 7, 7: 8, 8: 1, 9: 4, 10: 5, 11: 9,
  12: 2, 13: 3, 14: 6, 15: 1,
};

interface PlayerOverride {
  points?: number;
  minutes?: number;
  yellow_cards?: number;
  red_cards?: number;
  played?: boolean;
  pickMultiplier?: number;
}

function makeInput(
  overrides: Record<number, PlayerOverride> = {},
  options: {
    squad?: SquadEntry[];
    points?: Record<number, number>;
    captainElement?: number;
    viceCaptainElement?: number;
    transferCost?: number | null;
    officialTotal?: number | null;
    roundState?: string | null;
  } = {},
): ComputeGameweekInput {
  const squad = options.squad ?? DEFAULT_SQUAD;
  const points = options.points ?? DEFAULT_POINTS;
  const captainElement = options.captainElement ?? 10;
  const viceCaptainElement = options.viceCaptainElement ?? 6;
  const picks: PickInput[] = squad.map((entry) => ({
    element: entry.element,
    element_type: entry.element_type,
    position: entry.position,
    is_captain: entry.element === captainElement,
    is_vice_captain: entry.element === viceCaptainElement,
    // Deliberately wrong on the captain in one test: the computation
    // must ignore picks[].multiplier entirely.
    multiplier: overrides[entry.element]?.pickMultiplier ?? 1,
  }));
  const liveElements = squad.map((entry) => {
    const override = overrides[entry.element] ?? {};
    const dnp = override.minutes === 0;
    return {
      id: entry.element,
      stats: {
        total_points: override.points ?? (dnp ? 0 : (points[entry.element] ?? 0)),
        played: override.played ?? !dnp,
        minutes: override.minutes ?? 90,
        yellow_cards: override.yellow_cards ?? 0,
        red_cards: override.red_cards ?? 0,
      },
    };
  });
  return {
    picks,
    liveElements,
    bootstrapElements: squad.map((entry) => ({
      id: entry.element,
      web_name: `Player${entry.element}`,
      element_type: entry.element_type,
    })),
    bootstrapElementTypes: [
      { id: 1, singular_name: 'Goalkeeper' },
      { id: 2, singular_name: 'Defender' },
      { id: 3, singular_name: 'Midfielder' },
      { id: 4, singular_name: 'Forward' },
    ],
    transferCost: options.transferCost ?? null,
    officialTotal: options.officialTotal ?? null,
    // Explicit null must stay null (round-state-unavailable case);
    // only an omitted option defaults to 'finished'.
    roundState: 'roundState' in options ? (options.roundState ?? null) : 'finished',
  };
}

const DNP: PlayerOverride = { minutes: 0, points: 0 };

describe('did-not-play definition (autoSubs.rule.playingDefinition)', () => {
  it('appearance (minutes>0) counts as played regardless of the played flag', () => {
    // Rule: "making an appearance on the pitch" — minutes decide; the
    // live `played` flag is corroboration only.
    expect(playerPlayed({ total_points: 0, played: false, minutes: 12 })).toBe(true);
    expect(playerPlayed({ total_points: 0, played: true, minutes: 0 })).toBe(false);
  });

  it('a yellow or red card counts as played even with 0 minutes', () => {
    // Rule: "or receiving a yellow / red card".
    expect(
      playerPlayed({ total_points: -1, played: false, minutes: 0, yellow_cards: 1 }),
    ).toBe(true);
    expect(
      playerPlayed({ total_points: -3, played: false, minutes: 0, red_cards: 1 }),
    ).toBe(true);
    expect(
      playerPlayed({ total_points: 0, played: true, minutes: 0, yellow_cards: 0, red_cards: 0 }),
    ).toBe(false);
  });
});

describe('auto-substitutions (hand-calculated)', () => {
  it('no DNP starter: no substitution, captain doubled once', () => {
    const model = computeGameweek(makeInput());
    // Hand: starters base 54 (see header). Captain 10 base 5 x2 = 10,
    // i.e. +5 over base. Gross = 54 + 5 = 59. Nobody is substituted.
    expect(model.substitutions).toEqual([]);
    expect(model.gross).toBe(59);
    expect(model.effectiveCaptainElement).toBe(10);
    expect(
      model.effectiveLineup.find((player) => player.element === 10)?.points,
    ).toBe(10);
  });

  it('one eligible bench player replaces one DNP starter', () => {
    // Defender element 2 did not play (0 pts). Bench order: 12 GK
    // (cannot cover outfield), then 13 DEF played with 3 pts. DEF
    // count stays 4, so 13 replaces 2 (goalkeeper/outfield clauses).
    // Hand gross: played starters base = 54 - 4 (element 2) = 50;
    // + bench 13's 3 = 53; captain extra +5 = 58.
    const model = computeGameweek(makeInput({ 2: DNP }));
    expect(model.substitutions).toEqual([
      {
        inElement: 13,
        inName: 'Player13',
        inPosition: 'DEF',
        outElement: 2,
        outName: 'Player2',
        outPosition: 'DEF',
      },
    ]);
    expect(model.gross).toBe(58);
    expect(model.transferCost).toBeNull();
    expect(model.net).toBeNull();
  });

  it('starting GK DNP: replacement GK who played comes on', () => {
    // Goalkeeper clause: "substituted by the replacement Goalkeeper,
    // if he played". Element 12 (2 pts) replaces element 1.
    // Hand gross: played starters base = 54 - 6 = 48; + 2 = 50;
    // captain extra +5 = 55.
    const model = computeGameweek(makeInput({ 1: DNP }));
    expect(model.substitutions).toHaveLength(1);
    expect(model.substitutions[0]?.inElement).toBe(12);
    expect(model.substitutions[0]?.outElement).toBe(1);
    expect(model.gross).toBe(55);
  });

  it('quota-blocked candidate is skipped for the next eligible bench player', () => {
    // 3-5-2 squad: exactly 3 defenders. Defender element 2 DNP.
    // Bench order: 12 GK, 13 MID (10 pts), 14 DEF (7 pts), 15 FWD.
    // Putting MID 13 on for DEF 2 would leave DEF = 2, below the
    // verified minimum of 3 (startingXIFormationRules), so 13 is
    // skipped and DEF 14 (7 pts) replaces DEF 2 instead.
    // Hand gross: played starters = 2+0+3+4+5+6+2+3+4+5+1 = 35
    // (points map below); + bench 14's 7 = 42; captain 10 base 5
    // extra +5 = 47. Bench MID 13's 10 points are NOT counted.
    const squad352: SquadEntry[] = [
      { element: 1, element_type: 1, position: 1 },
      { element: 2, element_type: 2, position: 2 },
      { element: 3, element_type: 2, position: 3 },
      { element: 4, element_type: 2, position: 4 },
      { element: 5, element_type: 3, position: 5 },
      { element: 6, element_type: 3, position: 6 },
      { element: 7, element_type: 3, position: 7 },
      { element: 8, element_type: 3, position: 8 },
      { element: 9, element_type: 3, position: 9 },
      { element: 10, element_type: 4, position: 10 },
      { element: 11, element_type: 4, position: 11 },
      { element: 12, element_type: 1, position: 12 },
      { element: 13, element_type: 3, position: 13 },
      { element: 14, element_type: 2, position: 14 },
      { element: 15, element_type: 4, position: 15 },
    ];
    const points352: Record<number, number> = {
      1: 2, 2: 9, 3: 3, 4: 4, 5: 5, 6: 6, 7: 2, 8: 3, 9: 4, 10: 5, 11: 1,
      12: 9, 13: 10, 14: 7, 15: 8,
    };
    const model = computeGameweek(
      makeInput(
        { 2: DNP },
        { squad: squad352, points: points352 },
      ),
    );
    expect(model.substitutions).toHaveLength(1);
    expect(model.substitutions[0]?.inElement).toBe(14);
    expect(model.substitutions[0]?.outElement).toBe(2);
    expect(
      model.bench.find((player) => player.element === 13)?.benchUsed,
    ).toBe(false);
    expect(model.gross).toBe(47);
  });

  it('quota-blocked with no other eligible bench player: no change', () => {
    // Same 3-5-2 as above, but bench DEF 14 also did not play and
    // bench MID 13 would break DEF>=3. Rule: "doesn't break the
    // formation rules" — so nobody comes on for defender 2.
    // Hand gross: played starters 35 (as above, element 2 = 0);
    // captain extra +5 = 40.
    const squad352: SquadEntry[] = [
      { element: 1, element_type: 1, position: 1 },
      { element: 2, element_type: 2, position: 2 },
      { element: 3, element_type: 2, position: 3 },
      { element: 4, element_type: 2, position: 4 },
      { element: 5, element_type: 3, position: 5 },
      { element: 6, element_type: 3, position: 6 },
      { element: 7, element_type: 3, position: 7 },
      { element: 8, element_type: 3, position: 8 },
      { element: 9, element_type: 3, position: 9 },
      { element: 10, element_type: 4, position: 10 },
      { element: 11, element_type: 4, position: 11 },
      { element: 12, element_type: 1, position: 12 },
      { element: 13, element_type: 3, position: 13 },
      { element: 14, element_type: 2, position: 14 },
      { element: 15, element_type: 4, position: 15 },
    ];
    const points352: Record<number, number> = {
      1: 2, 2: 9, 3: 3, 4: 4, 5: 5, 6: 6, 7: 2, 8: 3, 9: 4, 10: 5, 11: 1,
      12: 9, 13: 10, 14: 7, 15: 8,
    };
    const model = computeGameweek(
      makeInput(
        { 2: DNP, 14: DNP },
        { squad: squad352, points: points352 },
      ),
    );
    expect(model.substitutions).toEqual([]);
    expect(model.gross).toBe(40);
  });

  it('a bench player who did not play is not used', () => {
    // Defender 2 DNP; bench DEF 13 also DNP, so he is skipped.
    // Bench MID 14 played (6 pts): DEF 4->3 is still legal (>=3), so
    // 14 replaces 2. Hand gross: played starters 50; + 6 = 56;
    // captain extra +5 = 61.
    const model = computeGameweek(makeInput({ 2: DNP, 13: DNP }));
    expect(model.substitutions).toHaveLength(1);
    expect(model.substitutions[0]?.inElement).toBe(14);
    expect(model.substitutions[0]?.outElement).toBe(2);
    expect(
      model.bench.find((player) => player.element === 13)?.benchUsed,
    ).toBe(false);
    expect(model.gross).toBe(61);
  });

  it('captain does not play: vice-captain takes the multiplier', () => {
    // Captain 10 (FWD, 5 pts) DNP -> 0. Vice-captain 6 (MID, 7 pts)
    // played, so viceCaptainRule doubles the vice: 7 x 2 = 14.
    // Substitution: bench DEF 13 (3 pts) is first eligible for the
    // DNP captain (FWD 2->1 still >=1, DEF 4->5). 
    // Hand gross: played starters base = 54 - 5 = 49; + bench 13's
    // 3 = 52; vice extra copy +7 = 59.
    const model = computeGameweek(makeInput({ 10: DNP }));
    expect(model.effectiveCaptainElement).toBe(6);
    expect(
      model.effectiveLineup.find((player) => player.element === 6)?.points,
    ).toBe(14);
    expect(model.gross).toBe(59);
  });

  it('neither captain nor vice-captain plays: no multiplier for anyone', () => {
    // Captain 10 and vice 6 both DNP (0 pts each). viceCaptainRule:
    // "no player's score will be doubled".
    // Subs in starter order: vice MID 6 first — bench DEF 13 (3 pts)
    // replaces him (MID 4->3, DEF 4->5 legal); then captain FWD 10 —
    // bench MID 14 (6 pts) replaces him (FWD 2->1, MID 3->4 legal).
    // Hand gross: played starters base = 54 - 5 - 7 = 42;
    // + 3 + 6 = 51; no multiplier extra.
    const model = computeGameweek(makeInput({ 10: DNP, 6: DNP }));
    expect(model.effectiveCaptainElement).toBeNull();
    expect(model.gross).toBe(51);
    expect(model.substitutions.map((sub) => sub.inElement)).toEqual([13, 14]);
  });

  it('a starter booked with 0 minutes is NOT substituted (card = played)', () => {
    // Defender 2: minutes 0 but yellow_cards 1, total_points 2.
    // playingDefinition counts the card as played, so no sub.
    // Hand gross: starters base = 54 - 4 (old def2) + 2 = 52;
    // captain extra +5 = 57.
    const model = computeGameweek(
      makeInput({ 2: { minutes: 0, points: 2, yellow_cards: 1, played: false } }),
    );
    expect(model.substitutions).toEqual([]);
    expect(model.gross).toBe(57);
  });
});

describe('captain multiplier (rules file, exactly once)', () => {
  it('reads captain.multiplier through the rules loader with a verified source', () => {
    // Hand expectation from the rules file text: "Your captain's
    // score will be doubled." — value 2, status verified. Read
    // through the loader (the only importer of the shipped file).
    expect(loadedRules.captainMultiplier.status).toBe('verified');
    expect(loadedRules.captainMultiplier.value).toBe(2);
    expect(loadedRules.captainMultiplier.sourceUrl).toContain(
      'fantasy.premierleague.com',
    );
    expect(loadedRules.autoSubsRule.status).toBe('verified');
    expect(loadedRules.viceCaptainRule.status).toBe('verified');
  });

  it('captain scoring 5 contributes exactly 5 x rules value (10), never twice', () => {
    // Hand: 5 base x 2 = 10. Applying twice would give 20; reading
    // picks[].multiplier (set to 99 here) must not change anything.
    const model = computeGameweek(
      makeInput({ 10: { pickMultiplier: 99 } }),
    );
    const captain = model.effectiveLineup.find(
      (player) => player.element === 10,
    );
    expect(captain?.basePoints).toBe(5);
    expect(captain?.points).toBe(10);
    expect(model.captainMultiplier).toBe(2);
    expect(model.gross).toBe(59);
  });
});

describe('gross / transfer cost / net and the official check', () => {
  it('gross 60 with transfer cost 4 gives net 56', () => {
    // Hand: default gross 59, plus 1 extra point on element 11
    // (9 -> 10) = gross 60. Cost 4 (verified history field).
    // Net = 60 - 4 = 56. E-26: the official total is compared
    // against NET, so official 56 == net 56 on a finished round
    // -> no mismatch and Final. (Against gross this would have
    // been a false mismatch: 56 != 60.)
    const model = computeGameweek(
      makeInput(
        { 11: { points: 10 } },
        { transferCost: 4, officialTotal: 56, roundState: 'finished' },
      ),
    );
    expect(model.gross).toBe(60);
    expect(model.transferCost).toBe(4);
    expect(model.net).toBe(56);
    expect(model.mismatch).toBe(false);
    expect(model.status).toBe('final');
  });

  it('transfer cost unavailable (null): net is null, never assumed zero', () => {
    // E-26 net-null case: gross 59, cost unavailable -> net null.
    // Official 59 is present and the round is finished, but with
    // net null there is no comparison basis: no mismatch warning
    // (no fabricated calculated number) and never Final.
    const model = computeGameweek(
      makeInput(
        {},
        { transferCost: null, officialTotal: 59, roundState: 'finished' },
      ),
    );
    expect(model.gross).toBe(59);
    expect(model.net).toBeNull();
    expect(model.mismatch).toBe(false);
    expect(model.status).toBe('provisional');
  });

  it('mismatch: calculated net 56 vs official 60 warns and is never final', () => {
    // Hand: element 11 +1 pt -> gross 60; cost 4 -> net 56.
    // E-26 compares against NET: official total_points 60 != net
    // 56 -> mismatch with both numbers (56 vs 60), and "Final"
    // must not be produced even though the round is finished.
    // (60 == gross is irrelevant under the net basis.)
    const model = computeGameweek(
      makeInput(
        { 11: { points: 10 } },
        { transferCost: 4, officialTotal: 60, roundState: 'finished' },
      ),
    );
    expect(model.gross).toBe(60);
    expect(model.net).toBe(56);
    expect(model.officialTotal).toBe(60);
    expect(model.mismatch).toBe(true);
    expect(model.status).toBe('provisional');
  });

  it('Final only on finished (finished+data_checked) AND official present AND equal', () => {
    // Cost-0 basis (unchanged case): gross 59 - cost 0 = net 59,
    // so gross == net and the E-26 net comparison behaves exactly
    // as the old gross comparison did for these sub-cases.
    const costZero = { transferCost: 0, officialTotal: 59 } as const;
    const finished = computeGameweek(
      makeInput({}, { ...costZero, roundState: 'finished' }),
    );
    expect(finished.net).toBe(59);
    expect(finished.status).toBe('final');

    // Same totals but round merely live -> provisional, never final.
    const liveRound = computeGameweek(
      makeInput({}, { ...costZero, roundState: 'live' }),
    );
    expect(liveRound.status).toBe('provisional');

    // Finished but official total absent -> provisional.
    const noOfficial = computeGameweek(
      makeInput(
        {},
        { transferCost: 0, officialTotal: null, roundState: 'finished' },
      ),
    );
    expect(noOfficial.status).toBe('provisional');

    // Finished + pending points (finished, not data_checked) -> provisional.
    const pending = computeGameweek(
      makeInput(
        {},
        { ...costZero, roundState: 'finished_points_pending' },
      ),
    );
    expect(pending.status).toBe('provisional');

    // Round state unavailable -> unavailable status, never final/live.
    const unknown = computeGameweek(
      makeInput({}, { ...costZero, roundState: null }),
    );
    expect(unknown.status).toBe('unavailable');
  });
});

describe('gameweek selection from verified round-state flags', () => {
  const event = (
    overrides: Partial<BootstrapRoundEvent> & { id: number },
  ): BootstrapRoundEvent => ({
    is_current: false,
    is_next: false,
    is_previous: false,
    finished: false,
    data_checked: false,
    ...overrides,
  });

  // Observed pattern (owner probe-shapes, 2026-12-12): GW1 finished,
  // GW14 finished+checked+previous, GW15 current, GW16 next, GW17 none.
  const events: BootstrapRoundEvent[] = [
    event({ id: 1, finished: true, data_checked: true }),
    event({ id: 14, is_previous: true, finished: true, data_checked: true }),
    event({ id: 15, is_current: true }),
    event({ id: 16, is_next: true }),
    event({ id: 17 }),
  ];

  it('started means finished OR is_current only', () => {
    expect(gameweekHasStarted(events[0] as BootstrapRoundEvent)).toBe(true);
    expect(gameweekHasStarted(events[2] as BootstrapRoundEvent)).toBe(true);
    expect(gameweekHasStarted(events[3] as BootstrapRoundEvent)).toBe(false);
    expect(gameweekHasStarted(events[4] as BootstrapRoundEvent)).toBe(false);
  });

  it('selectable gameweeks are exactly the started ones, default is current', () => {
    expect(selectableGameweeks(events)).toEqual([1, 14, 15]);
    expect(defaultGameweek(events)).toBe(15);
  });

  it('per-gameweek state comes from flags, never dates', () => {
    expect(gameweekStateFor(events, 14)).toBe('finished');
    expect(gameweekStateFor(events, 15)).toBe('live');
    expect(gameweekStateFor(events, 16)).toBe('upcoming');
    expect(gameweekStateFor(events, 99)).toBeNull();
  });

  it('unavailable bootstrap: no selection, state unavailable', () => {
    expect(selectableGameweeks(null)).toEqual([]);
    expect(defaultGameweek(null)).toBeNull();
    expect(gameweekStateFor(null, 14)).toBeNull();
    expect(gameweekStateFor(undefined, 14)).toBeNull();
  });
});
