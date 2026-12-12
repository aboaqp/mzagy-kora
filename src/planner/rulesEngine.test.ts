import { describe, expect, it } from 'vitest';
import type { DraftBaseline, DraftChange } from '../db/database';
import { createRulesLoader, type LoadedRules } from '../rules/loader';
import { makeRulesFixtureJson } from '../test/rulesFixture';
import type { PlayerMetadata } from './playerMetadata';
import {
  runRulesEngine,
  sellingPriceTenths,
  type EngineInput,
} from './rulesEngine';

// TEST FIXTURE. Not 2026/27 values.
//
// Fixture rules (src/test/rulesFixture.ts): squad 12 with quotas
// GK 2 / DEF 4 / MID 4 / FWD 2, max 2 per club, XI minima GK 1
// (exact), DEF 2, MID 2, FWD 1, budget 100 tenths, selling keeps
// 1/4 of a rise rounded down, 2 free transfers, rollover cap 2,
// hit 3 points, max 9 transfers without a chip, 1 of each chip.
//
// Default fixture squad (12 players, distinct clubs unless a test
// overrides them):
//   GK: 1 (club 1), 2 (club 2)
//   DEF: 3 (3), 4 (4), 5 (5), 6 (6)
//   MID: 7 (7), 8 (8), 9 (9), 10 (10)
//   FWD: 11 (11), 12 (12)
// Bench by baseline benchIds [2] (the second GK), so the XI is
// GK 1, DEF 4, MID 4, FWD 2 (total 11).
// Derived XI maxima from total 11 minus other minima:
//   DEF max = 11 - (GK 1 + MID 2 + FWD 1) = 7
//   MID max = 11 - (GK 1 + DEF 2 + FWD 1) = 7
//   FWD max = 11 - (GK 1 + DEF 2 + MID 2) = 6
//   GK max  = recorded 1 (also <= derived 8)
// Captain 11, vice 10 for a fully passing baseline draft.

function meta(
  id: number,
  position: PlayerMetadata['position'],
  teamId: number,
  nowCost = 50,
): PlayerMetadata {
  return { id, elementType: 1, position, teamId, nowCost, webName: `P${id}` };
}

function defaultPlayers(): Map<number, PlayerMetadata> {
  const players = new Map<number, PlayerMetadata>();
  const add = (player: PlayerMetadata) => players.set(player.id, player);
  add(meta(1, 'GK', 1));
  add(meta(2, 'GK', 2));
  add(meta(3, 'DEF', 3));
  add(meta(4, 'DEF', 4));
  add(meta(5, 'DEF', 5));
  add(meta(6, 'DEF', 6));
  add(meta(7, 'MID', 7));
  add(meta(8, 'MID', 8));
  add(meta(9, 'MID', 9));
  add(meta(10, 'MID', 10));
  add(meta(11, 'FWD', 11));
  add(meta(12, 'FWD', 12));
  return players;
}

function defaultBaseline(): DraftBaseline {
  return {
    kind: 'manual',
    playerIds: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    captainId: 11,
    viceCaptainId: 10,
    benchIds: [2],
  };
}

function run(
  overrides: Partial<EngineInput> & { rules?: LoadedRules } = {},
): ReturnType<typeof runRulesEngine> {
  const players = overrides.players ?? defaultPlayers();
  return runRulesEngine({
    baseline: overrides.baseline ?? defaultBaseline(),
    changes: overrides.changes ?? [],
    players,
    rules: overrides.rules ?? createRulesLoader(makeRulesFixtureJson()),
    bankTenths:
      overrides.bankTenths !== undefined ? overrides.bankTenths : 10,
    purchasePrices: overrides.purchasePrices ?? new Map(),
    storedFreeTransfers:
      overrides.storedFreeTransfers !== undefined
        ? overrides.storedFreeTransfers
        : 0,
  });
}

function check(result: ReturnType<typeof runRulesEngine>, id: string) {
  const found = result.checks.find((entry) => entry.id === id);
  if (!found) throw new Error(`missing check ${id}`);
  return found;
}

function transfers(count: number): DraftChange[] {
  // Out ids 3.. (DEF/MID), in ids 101.. with metadata added by tests.
  return Array.from({ length: count }, (_unused, index) => ({
    type: 'transfer' as const,
    elementOut: 3 + index,
    elementIn: 101 + index,
  }));
}

function playersWithIns(count: number, nowCost = 50): Map<number, PlayerMetadata> {
  const players = defaultPlayers();
  for (let index = 0; index < count; index += 1) {
    players.set(101 + index, meta(101 + index, 'DEF', 50 + index, nowCost));
  }
  return players;
}

describe('rules engine hand-calculated checks (TEST FIXTURE)', () => {
  it('a fully passing draft is Ready (every check pass, none not_checked)', () => {
    // Hand: squad 12 = size 12; quotas GK2 DEF4 MID4 FWD2 exact;
    // clubs all count 1 <= 2; XI GK1 DEF4 MID4 FWD2 within minima
    // and derived maxima (DEF <= 7, MID <= 7, FWD <= 6, GK = 1);
    // 0 transfers <= 2 free (stored 0), hit 0; no chips; captain
    // 11 and vice 10 are in the XI; budget bank 10, spend 0.
    const result = run();
    expect(result.derived.startingXI).toEqual([1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(result.derived.bench).toEqual([2]);
    expect(result.checks.every((entry) => entry.status === 'pass')).toBe(true);
    expect(result.ready).toBe(true);
  });

  it('squad size: exactly at the limit passes, one above and below fail', () => {
    // Hand: fixture size 12. Baseline has 12 -> pass. 11 -> violation
    // with actual 11. 13 (add player 13, a FWD) -> violation actual 13.
    expect(check(run(), 'squad.size').status).toBe('pass');

    const eleven = defaultBaseline();
    if (eleven.kind === 'manual') eleven.playerIds = eleven.playerIds.slice(0, 11);
    const below = check(run({ baseline: eleven }), 'squad.size');
    expect(below.status).toBe('violation');
    expect(below.detailParams).toEqual({ actual: 11, expected: 12 });

    const players = defaultPlayers();
    players.set(13, meta(13, 'FWD', 13));
    const thirteen = defaultBaseline();
    if (thirteen.kind === 'manual') thirteen.playerIds = [...thirteen.playerIds, 13];
    const above = check(run({ baseline: thirteen, players }), 'squad.size');
    expect(above.status).toBe('violation');
    expect(above.detailParams).toEqual({ actual: 13, expected: 12 });
  });

  it('club maximum: count at the maximum passes, one above fails', () => {
    // Hand: fixture max 2 per club. Players 1 and 2 both club 1 ->
    // count 2 = max -> pass. Adding player 3 to club 1 -> count 3
    // > 2 -> violation for club 1.
    const atMax = defaultPlayers();
    atMax.set(2, meta(2, 'GK', 1));
    expect(check(run({ players: atMax }), 'squad.maxPlayersPerClub').status).toBe('pass');

    const overMax = defaultPlayers();
    overMax.set(2, meta(2, 'GK', 1));
    overMax.set(3, meta(3, 'DEF', 1));
    const violation = check(run({ players: overMax }), 'squad.maxPlayersPerClub');
    expect(violation.status).toBe('violation');
    expect(violation.detailParams).toEqual({ club: 1, count: 3, max: 2 });
  });

  it('XI quota violated while squad quota satisfied is reported in the XI check only', () => {
    // Hand: squad stays GK2 DEF4 MID4 FWD2 (squad quota passes).
    // Bench = DEF 3,4,5 and FWD 12, so the XI has DEF 1 (only
    // player 6): 1 < XI DEF minimum 2 -> XI quota violation.
    // The squad quota check must still pass.
    const baseline = defaultBaseline();
    if (baseline.kind === 'manual') baseline.benchIds = [3, 4, 5, 12];
    const result = run({ baseline });
    expect(result.derived.startingXI).toEqual([1, 2, 6, 7, 8, 9, 10, 11]);
    expect(check(result, 'squad.positionQuotas.squad').status).toBe('pass');
    const xi = check(result, 'squad.positionQuotas.startingXI');
    expect(xi.status).toBe('violation');
    expect(xi.detailParams).toEqual({ position: 'DEF', actual: 1, min: 2 });
  });

  it('an unlisted formation fails (two goalkeepers in the XI)', () => {
    // Hand: bench = MID 10, so the XI is GK 1+2, DEF 3-6, MID 7-9,
    // FWD 11+12 = GK 2, DEF 4, MID 3, FWD 2. GK maximum is the
    // recorded 1, so the formation is not allowed.
    const baseline = defaultBaseline();
    if (baseline.kind === 'manual') baseline.benchIds = [10];
    const result = run({ baseline });
    const formation = check(result, 'squad.startingXIFormationRules');
    expect(formation.status).toBe('violation');
    expect(formation.detail).toContain('GK');
    expect(check(result, 'squad.positionQuotas.startingXI').detailParams).toEqual({
      position: 'GK',
      actual: 2,
      max: 1,
    });
    // Captain 11 is still in this XI, vice 10 is now benched.
    expect(check(result, 'captain.viceCaptainRule').status).toBe('violation');
  });

  it('derived XI maxima come only from total 11 minus other minima', () => {
    // Hand (mutated fixture quotas): squad GK1 DEF9 MID2 FWD1 = 13.
    // Bench one DEF (player 2): XI = GK1 DEF8 MID2 FWD1, every
    // minimum met (1/2/2/1), but DEF derived max = 11 - (GK min 1 +
    // MID min 2 + FWD min 1) = 7, and DEF 8 > 7 -> XI quota max
    // violation from the derivation alone.
    const rules = createRulesLoader(
      makeRulesFixtureJson({
        positionQuotas: {
          value: {
            squad: { GK: 1, DEF: 9, MID: 2, FWD: 1 },
            startingXI: {
              GK: { min: 1, max: 1 },
              DEF: { min: 2 },
              MID: { min: 2 },
              FWD: { min: 1 },
            },
          },
        },
      }),
    );
    const players = new Map<number, PlayerMetadata>();
    players.set(1, meta(1, 'GK', 1));
    for (let id = 2; id <= 10; id += 1) players.set(id, meta(id, 'DEF', id));
    players.set(11, meta(11, 'MID', 11));
    players.set(12, meta(12, 'MID', 12));
    players.set(13, meta(13, 'FWD', 13));
    const baseline: DraftBaseline = {
      kind: 'manual',
      playerIds: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
      captainId: 3,
      viceCaptainId: 11,
      benchIds: [2],
    };
    const result = run({ rules, players, baseline });
    const xi = check(result, 'squad.positionQuotas.startingXI');
    expect(xi.status).toBe('violation');
    expect(xi.detailParams).toEqual({ position: 'DEF', actual: 8, max: 7 });
  });

  it('hit cost: transfers beyond free allowance yield the hand hit', () => {
    // Hand: fixture free = 2, stored = 0, hit = 3 points each.
    // 3 transfers -> extra = 3 - 2 = 1 -> hit cost 1 x 3 = 3.
    // Purchases: outs 3,4,5 bought at 50, current 50 -> selling 50
    // each (no rise), ins cost 50 each, net spend 0 <= bank 10.
    const purchases = new Map([
      [3, 50],
      [4, 50],
      [5, 50],
    ]);
    const result = run({
      players: playersWithIns(3),
      changes: transfers(3),
      purchasePrices: purchases,
    });
    const free = check(result, 'transfers.freePerGameweek');
    expect(free.status).toBe('violation');
    expect(free.detailParams).toEqual({ transfers: 3, free: 2 });
    const hit = check(result, 'transfers.hitPoints');
    expect(hit.status).toBe('violation');
    expect(hit.value).toBe(3);
    expect(hit.detailParams).toEqual({ extra: 1, each: 3, cost: 3 });
  });

  it('rollover applies only up to the fixture cap', () => {
    // Hand: base free 2 + stored capped at maxStored 2 = 4 free.
    // Stored input 5 -> rollover check violation (5 > cap 2) but
    // the effective allowance is still capped at 4: 4 transfers
    // pass the free check with hit 0; 5 transfers -> extra 1 ->
    // hit 1 x 3 = 3.
    const purchases = new Map([
      [3, 50],
      [4, 50],
      [5, 50],
      [6, 50],
      [7, 50],
    ]);
    const four = run({
      players: playersWithIns(5),
      changes: transfers(4),
      purchasePrices: purchases,
      storedFreeTransfers: 5,
    });
    expect(check(four, 'transfers.freePerGameweek').status).toBe('pass');
    expect(check(four, 'transfers.hitPoints').value).toBe(0);
    const rollover = check(four, 'transfers.rollover');
    expect(rollover.status).toBe('violation');
    expect(rollover.detailParams).toEqual({ stored: 5, max: 2 });

    const five = run({
      players: playersWithIns(5),
      changes: transfers(5),
      purchasePrices: purchases,
      storedFreeTransfers: 5,
    });
    expect(check(five, 'transfers.hitPoints').value).toBe(3);
    expect(check(five, 'transfers.hitPoints').detailParams).toEqual({
      extra: 1,
      each: 3,
      cost: 3,
    });

    // Stored within cap: stored 1 -> effective free 2 + 1 = 3,
    // 3 transfers pass free and hit checks, rollover passes.
    const within = run({
      players: playersWithIns(3),
      changes: transfers(3),
      purchasePrices: purchases,
      storedFreeTransfers: 1,
    });
    expect(check(within, 'transfers.freePerGameweek').status).toBe('pass');
    expect(check(within, 'transfers.rollover').status).toBe('pass');
  });

  it('chip overuse fails the chips check', () => {
    // Hand: fixture allows Fixture Chip A once per season. Two
    // entries (GW 6 and GW 7) -> count 2 > 1 -> violation.
    const result = run({
      changes: [
        { type: 'chip', name: 'Fixture Chip A', gameweek: 6 },
        { type: 'chip', name: 'Fixture Chip A', gameweek: 7 },
      ],
    });
    const chips = check(result, 'chips.list');
    expect(chips.status).toBe('violation');
    expect(chips.detailParams).toEqual({
      name: 'Fixture Chip A',
      count: 2,
      max: 1,
    });
  });

  it('captain absent from the XI fails the captain check', () => {
    // Hand: player 2 is on the bench (baseline benchIds [2]).
    // Setting captain to 2 -> captain not in XI -> violation.
    const result = run({
      changes: [{ type: 'captain', playerId: 2 }],
    });
    const captain = check(result, 'captain.viceCaptainRule');
    expect(captain.status).toBe('violation');
    expect(captain.detailCode).toBe('captain_not_in_xi');
  });

  it('not_checked is never a pass: not_found budget blocks Ready', () => {
    const rules = createRulesLoader(
      makeRulesFixtureJson({ budgetInitial: { status: 'not_found' } }),
    );
    const result = run({ rules });
    const budget = check(result, 'budget.initial');
    expect(budget.status).toBe('not_checked');
    expect(budget.reasonCode).toBe('rule_unavailable');
    expect(budget.reasonParams).toEqual({
      field: 'budget.initial',
      status: 'not_found',
    });
    expect(result.ready).toBe(false);
    expect(result.checks.some((entry) => entry.status === 'not_checked')).toBe(
      true,
    );
  });

  it('mutation: raising the fixture free allowance changes the free/hit results', () => {
    // Same draft as the hit-cost test (3 transfers). With the
    // mutated fixture free allowance 5 (was 2): 3 <= 5 -> free
    // passes, extra = max(0, 3 - 5) = 0 -> hit cost 0. This proves
    // the engine reads the rules object, not embedded constants.
    const purchases = new Map([
      [3, 50],
      [4, 50],
      [5, 50],
    ]);
    const mutated = createRulesLoader(
      makeRulesFixtureJson({
        freePerGameweek: { value: { afterFirstDeadline: 5 } },
      }),
    );
    const result = run({
      rules: mutated,
      players: playersWithIns(3),
      changes: transfers(3),
      purchasePrices: purchases,
    });
    expect(check(result, 'transfers.freePerGameweek').status).toBe('pass');
    expect(check(result, 'transfers.hitPoints').value).toBe(0);
  });

  it('selling price follows the structured fixture rule exactly', () => {
    // Fixture fraction 1/4, rounding down to a whole unit.
    // Rise: purchase 40, current 48 -> 40 + (8 x 1/4 = 2) = 42.
    // Rise with remainder: purchase 40, current 47 -> 40 + 1.75
    // = 41.75 -> rounded down to 41.
    // Fall: purchase 50, current 47 -> current price 47.
    const rule = { fractionOfRiseKept: 0.25, rounding: 'down to the nearest unit' };
    expect(sellingPriceTenths(40, 48, rule)).toBe(42);
    expect(sellingPriceTenths(40, 47, rule)).toBe(41);
    expect(sellingPriceTenths(50, 47, rule)).toBe(47);
    // No structured fraction -> null (never translated silently).
    expect(sellingPriceTenths(40, 48, { rounding: 'down' })).toBeNull();
  });

  it('budget: hand affordability with selling proceeds, pass and violation', () => {
    // Hand: out player 3 bought at 40, current 48 -> selling
    // 40 + (8 x 1/4) = 42. In player 201 costs 50 -> net spend
    // 50 - 42 = 8. Bank 20 -> pass, remaining 12.
    // In player 201 costs 90 instead -> net 90 - 42 = 48 > 20 ->
    // violation { required 48, available 20 }.
    const players = defaultPlayers();
    players.set(3, meta(3, 'DEF', 3, 48));
    players.set(201, meta(201, 'DEF', 51, 50));
    const purchases = new Map([[3, 40]]);
    const pass = run({
      players,
      changes: [{ type: 'transfer', elementOut: 3, elementIn: 201 }],
      purchasePrices: purchases,
      bankTenths: 20,
    });
    const budgetPass = check(pass, 'budget.initial');
    expect(budgetPass.status).toBe('pass');
    expect(budgetPass.value).toBe(12);
    expect(budgetPass.detailParams).toEqual({
      spend: 50,
      proceeds: 42,
      remaining: 12,
    });

    const expensive = new Map(players);
    expensive.set(201, meta(201, 'DEF', 51, 90));
    const fail = run({
      players: expensive,
      changes: [{ type: 'transfer', elementOut: 3, elementIn: 201 }],
      purchasePrices: purchases,
      bankTenths: 20,
    });
    const budgetFail = check(fail, 'budget.initial');
    expect(budgetFail.status).toBe('violation');
    expect(budgetFail.detailParams).toEqual({ required: 48, available: 20 });
  });

  it('budget is not_checked when a baseline purchase price cannot be derived', () => {
    // Hand: out player 3 is a baseline player with current price
    // 48 and NO purchasePrices entry. The engine must not use 48
    // as the purchase price: budget is not_checked with
    // purchase_price_missing for element 3, and Ready is false.
    const players = defaultPlayers();
    players.set(3, meta(3, 'DEF', 3, 48));
    players.set(201, meta(201, 'DEF', 51, 50));
    const result = run({
      players,
      changes: [{ type: 'transfer', elementOut: 3, elementIn: 201 }],
      purchasePrices: new Map(),
      bankTenths: 20,
    });
    const budget = check(result, 'budget.initial');
    expect(budget.status).toBe('not_checked');
    expect(budget.reasonCode).toBe('purchase_price_missing');
    expect(budget.reasonParams).toEqual({ element: 3 });
    expect(result.ready).toBe(false);
  });

  it('budget is not_checked when the selling rule has no structured form', () => {
    const rules = createRulesLoader(
      makeRulesFixtureJson({
        sellingPriceRule: { value: { onPriceRise: 'prose only, no numbers' } },
      }),
    );
    const players = playersWithIns(1);
    const result = run({
      rules,
      players,
      changes: [{ type: 'transfer', elementOut: 3, elementIn: 101 }],
      purchasePrices: new Map([[3, 40]]),
      bankTenths: 20,
    });
    const budget = check(result, 'budget.initial');
    expect(budget.status).toBe('not_checked');
    expect(budget.reasonCode).toBe('selling_price_not_structured');
    expect(budget.reason).toBe('Selling price rule has no structured form');
  });

  it('missing player metadata makes metadata-dependent checks not_checked, never pass', () => {
    const players = defaultPlayers();
    players.delete(3);
    const result = run({ players });
    expect(check(result, 'squad.maxPlayersPerClub').status).toBe('not_checked');
    expect(
      check(result, 'squad.maxPlayersPerClub').reasonParams,
    ).toEqual({ element: 3 });
    expect(check(result, 'squad.positionQuotas.squad').status).toBe(
      'not_checked',
    );
    // Squad size needs no metadata and still evaluates.
    expect(check(result, 'squad.size').status).toBe('pass');
    expect(result.ready).toBe(false);
  });

  it('each check carries its rule field, source URL and the loader sha256 provenance', () => {
    const result = run();
    for (const entry of result.checks) {
      expect(entry.ruleField.length).toBeGreaterThan(0);
      expect(entry.sourceUrl).toBe('https://fixture.invalid/rules');
    }
    expect(result.rulesSha256).toMatch(/^[0-9a-f]{64}$/);
  });
});
