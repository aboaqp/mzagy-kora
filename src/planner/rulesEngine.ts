import type {
  DraftBaseline,
  DraftChange,
} from '../db/database';
import type {
  ChipsListValue,
  FormationRulesValue,
  LoadedRules,
  PositionKey,
  RuleAccess,
  SellingPriceRuleValue,
} from '../rules/loader';
import type { PlayerMetadata } from './playerMetadata';

// Pure rules engine (M5): no DOM, no network, no IndexedDB. Inputs
// are a draft (baseline + changes), player metadata, the loaded
// rules accessors and the optional caller inputs that have no
// verified source in the stored draft (bank, purchase prices,
// stored free transfers). Every check reads its rule field only
// through the loader accessors; a field that is not verified makes
// its check not_checked, and not_checked is never a pass.
//
// Derived maxima for the starting XI: the shipped rules record
// minima (and an exact goalkeeper maximum) but no outfield maxima.
// The only maxima used here are derived as XI_TOTAL (11, the
// definitional size of a starting XI) minus the minima of the
// other three positions. No other maximum is invented. Selling
// price mapping (reported in the M5 handoff) is implemented in
// sellingPriceTenths below from the structured fields of
// sellingPrice.rule only.

export type CheckStatus = 'pass' | 'violation' | 'not_checked';

export type CheckMessageCode =
  | 'rule_unavailable'
  | 'player_metadata_missing'
  | 'purchase_price_missing'
  | 'bank_missing'
  | 'stored_free_transfers_missing'
  | 'selling_price_not_structured'
  | 'squad_size'
  | 'club_max'
  | 'squad_quota'
  | 'xi_quota_min'
  | 'xi_quota_max'
  | 'formation_total'
  | 'budget_insufficient'
  | 'budget_ok'
  | 'free_transfers_exceeded'
  | 'max_transfers_exceeded'
  | 'hit_cost'
  | 'rollover_cap'
  | 'chip_count'
  | 'chip_unknown'
  | 'chip_gameweek_one'
  | 'chip_consecutive'
  | 'chip_one_per_gameweek'
  | 'captain_not_in_xi'
  | 'vice_not_in_xi'
  | 'captain_equals_vice';

export interface RuleCheck {
  readonly id: string;
  readonly status: CheckStatus;
  readonly ruleField: string;
  readonly sourceUrl: string | null;
  readonly reasonCode?: CheckMessageCode;
  readonly reasonParams?: Readonly<Record<string, string | number>>;
  readonly reason?: string;
  readonly detailCode?: CheckMessageCode;
  readonly detailParams?: Readonly<Record<string, string | number>>;
  readonly detail?: string;
  readonly value?: number;
}

export interface ChipChoice {
  readonly name: string;
  readonly gameweek: number;
}

export interface DerivedSquad {
  readonly playerIds: readonly number[];
  readonly startingXI: readonly number[];
  readonly bench: readonly number[];
  readonly captainId: number | null;
  readonly viceCaptainId: number | null;
  readonly transferChanges: readonly Extract<
    DraftChange,
    { type: 'transfer' }
  >[];
  readonly chips: readonly ChipChoice[];
}

export interface EngineInput {
  readonly baseline: DraftBaseline;
  readonly changes: readonly DraftChange[];
  readonly players: ReadonlyMap<number, PlayerMetadata>;
  readonly rules: LoadedRules;
  readonly bankTenths?: number | null;
  readonly purchasePrices?: ReadonlyMap<number, number> | null;
  readonly storedFreeTransfers?: number | null;
}

export interface EngineResult {
  readonly derived: DerivedSquad;
  readonly checks: readonly RuleCheck[];
  readonly ready: boolean;
  readonly rulesSha256: string;
  readonly rulesVersion: string | null;
}

const POSITIONS: readonly PositionKey[] = ['GK', 'DEF', 'MID', 'FWD'];

// A starting XI has eleven players by definition; this constant is
// the definitional total used only to derive XI maxima from the
// recorded minima (see the header comment), never a rule value.
const STARTING_XI_TOTAL = 11;

export function deriveSquad(
  baseline: DraftBaseline,
  changes: readonly DraftChange[],
): DerivedSquad {
  const playerIds: number[] = [...baseline.playerIds];
  let captainId: number | null = baseline.captainId;
  let viceCaptainId: number | null = baseline.viceCaptainId;
  let benchIds: readonly number[] = baseline.benchIds;
  const transferChanges: Extract<DraftChange, { type: 'transfer' }>[] = [];
  const chips: ChipChoice[] = [];

  for (const change of changes) {
    if (change.type === 'transfer') {
      transferChanges.push(change);
      const outIndex = playerIds.indexOf(change.elementOut);
      const inPresent = playerIds.includes(change.elementIn);
      if (outIndex >= 0 && !inPresent) {
        // The incoming player takes the outgoing player's slot, so
        // squad order (and the default XI/bench split) is stable.
        playerIds[outIndex] = change.elementIn;
      } else if (outIndex >= 0 && inPresent) {
        playerIds.splice(outIndex, 1);
      } else if (!inPresent) {
        playerIds.push(change.elementIn);
      }
    } else if (change.type === 'captain') {
      captainId = change.playerId;
    } else if (change.type === 'viceCaptain') {
      viceCaptainId = change.playerId;
    } else if (change.type === 'bench') {
      benchIds = change.playerIds;
    } else {
      chips.push({ name: change.name, gameweek: change.gameweek });
    }
  }

  const benchInSquad: number[] = [];
  for (const playerId of benchIds) {
    if (playerIds.includes(playerId) && !benchInSquad.includes(playerId)) {
      benchInSquad.push(playerId);
    }
  }

  let startingXI: number[];
  let bench: number[];
  if (benchInSquad.length > 0) {
    bench = benchInSquad;
    startingXI = playerIds.filter((playerId) => !benchInSquad.includes(playerId));
  } else {
    // No bench recorded (baseline benchIds empty and no bench
    // change): the first eleven in squad order start. For an FPL
    // baseline the squad order is the picks order, whose first
    // eleven are the starters.
    startingXI = playerIds.slice(0, STARTING_XI_TOTAL);
    bench = playerIds.slice(STARTING_XI_TOTAL);
  }

  return {
    playerIds,
    startingXI,
    bench,
    captainId,
    viceCaptainId,
    transferChanges,
    chips,
  };
}

/**
 * Selling price in bootstrap price units (tenths), following only
 * the structured fields of sellingPrice.rule:
 * - on a rise: purchase + fractionOfRiseKept * (current - purchase),
 *   rounded DOWN to a whole unit (the nearest 0.1m);
 * - on a fall: the current price (the recorded example behaviour:
 *   every 0.1m change is lost).
 * Returns null when the rule has no structured form the engine can
 * implement exactly (missing fraction, or a rounding that is not
 * "down"); the budget check then reports not_checked. A purchase
 * price is never taken from now_cost here — the caller supplies the
 * basis, or the budget check is not_checked.
 */
export function sellingPriceTenths(
  purchaseTenths: number,
  currentTenths: number,
  rule: SellingPriceRuleValue,
): number | null {
  const fraction = rule.fractionOfRiseKept;
  const rounding = rule.rounding ?? '';
  if (
    fraction === undefined ||
    !Number.isFinite(fraction) ||
    fraction < 0 ||
    !rounding.toLowerCase().includes('down')
  ) {
    return null;
  }
  if (currentTenths <= purchaseTenths) {
    return currentTenths;
  }
  const raw = purchaseTenths + fraction * (currentTenths - purchaseTenths);
  return Math.floor(raw + 1e-9);
}

function unavailableCheck(
  id: string,
  access: RuleAccess<unknown>,
  extraReason?: {
    code: CheckMessageCode;
    params?: Record<string, string | number>;
    text: string;
  },
): RuleCheck {
  if (extraReason) {
    return {
      id,
      status: 'not_checked',
      ruleField: access.field,
      sourceUrl: access.sourceUrl,
      reasonCode: extraReason.code,
      reasonParams: extraReason.params,
      reason: extraReason.text,
    };
  }
  return {
    id,
    status: 'not_checked',
    ruleField: access.field,
    sourceUrl: access.sourceUrl,
    reasonCode: 'rule_unavailable',
    reasonParams: { field: access.field, status: access.status },
    reason: `Rule field ${access.field} is ${access.status}`,
  };
}

function metadataMissing(
  ids: readonly number[],
  players: ReadonlyMap<number, PlayerMetadata>,
): number | null {
  for (const id of ids) {
    if (!players.has(id)) return id;
  }
  return null;
}

function positionCounts(
  ids: readonly number[],
  players: ReadonlyMap<number, PlayerMetadata>,
): Record<PositionKey, number> {
  const counts: Record<PositionKey, number> = { GK: 0, DEF: 0, MID: 0, FWD: 0 };
  for (const id of ids) {
    const player = players.get(id);
    if (player) counts[player.position] += 1;
  }
  return counts;
}

function derivedMaxima(
  rules: Record<PositionKey, { readonly min: number; readonly max?: number }>,
): Record<PositionKey, number> {
  const maxima = {} as Record<PositionKey, number>;
  for (const position of POSITIONS) {
    const otherMinima = POSITIONS.filter((other) => other !== position).reduce(
      (sum, other) => sum + rules[other].min,
      0,
    );
    const derived = STARTING_XI_TOTAL - otherMinima;
    const recorded = rules[position].max;
    maxima[position] =
      recorded === undefined ? derived : Math.min(recorded, derived);
  }
  return maxima;
}

function chipGrantsFreeTransfers(
  derived: DerivedSquad,
  chipsAccess: RuleAccess<ChipsListValue>,
): boolean {
  if (derived.chips.length === 0) return false;
  const definitions =
    chipsAccess.status === 'verified' ? chipsAccess.value.chips : [];
  return derived.chips.some((chip) => {
    const definition = definitions.find((entry) => entry.name === chip.name);
    const label = (definition?.name ?? chip.name).toLowerCase();
    return label.includes('wildcard') || label.includes('free hit');
  });
}

export function isReady(checks: readonly RuleCheck[]): boolean {
  return (
    checks.length > 0 && checks.every((check) => check.status === 'pass')
  );
}

export function runRulesEngine(input: EngineInput): EngineResult {
  const rules = input.rules;
  const players = input.players;
  const derived = deriveSquad(input.baseline, input.changes);
  const checks: RuleCheck[] = [];

  // --- squad.size -------------------------------------------------
  {
    const access = rules.squadSize;
    if (access.status !== 'verified') {
      checks.push(unavailableCheck('squad.size', access));
    } else {
      const actual = derived.playerIds.length;
      checks.push(
        actual === access.value
          ? {
              id: 'squad.size',
              status: 'pass',
              ruleField: access.field,
              sourceUrl: access.sourceUrl,
              value: actual,
            }
          : {
              id: 'squad.size',
              status: 'violation',
              ruleField: access.field,
              sourceUrl: access.sourceUrl,
              detailCode: 'squad_size',
              detailParams: { actual, expected: access.value },
              detail: `Squad has ${actual} players; the rule requires ${access.value}`,
              value: actual,
            },
      );
    }
  }

  // --- squad.maxPlayersPerClub ------------------------------------
  {
    const access = rules.maxPlayersPerClub;
    if (access.status !== 'verified') {
      checks.push(unavailableCheck('squad.maxPlayersPerClub', access));
    } else {
      const missing = metadataMissing(derived.playerIds, players);
      if (missing !== null) {
        checks.push(
          unavailableCheck('squad.maxPlayersPerClub', access, {
            code: 'player_metadata_missing',
            params: { element: missing },
            text: `Player metadata unavailable for element ${missing}`,
          }),
        );
      } else {
        const clubCounts = new Map<number, number>();
        for (const id of derived.playerIds) {
          const club = players.get(id)?.teamId as number;
          clubCounts.set(club, (clubCounts.get(club) ?? 0) + 1);
        }
        const worst = [...clubCounts.entries()].find(
          ([, count]) => count > access.value,
        );
        checks.push(
          worst === undefined
            ? {
                id: 'squad.maxPlayersPerClub',
                status: 'pass',
                ruleField: access.field,
                sourceUrl: access.sourceUrl,
              }
            : {
                id: 'squad.maxPlayersPerClub',
                status: 'violation',
                ruleField: access.field,
                sourceUrl: access.sourceUrl,
                detailCode: 'club_max',
                detailParams: {
                  club: worst[0],
                  count: worst[1],
                  max: access.value,
                },
                detail: `Club ${worst[0]} has ${worst[1]} players; the maximum is ${access.value}`,
              },
        );
      }
    }
  }

  // --- squad.positionQuotas (squad) -------------------------------
  {
    const access = rules.positionQuotas;
    if (access.status !== 'verified') {
      checks.push(unavailableCheck('squad.positionQuotas.squad', access));
    } else {
      const missing = metadataMissing(derived.playerIds, players);
      if (missing !== null) {
        checks.push(
          unavailableCheck('squad.positionQuotas.squad', access, {
            code: 'player_metadata_missing',
            params: { element: missing },
            text: `Player metadata unavailable for element ${missing}`,
          }),
        );
      } else {
        const counts = positionCounts(derived.playerIds, players);
        const mismatches = POSITIONS.filter(
          (position) => counts[position] !== access.value.squad[position],
        );
        checks.push(
          mismatches.length === 0
            ? {
                id: 'squad.positionQuotas.squad',
                status: 'pass',
                ruleField: access.field,
                sourceUrl: access.sourceUrl,
              }
            : {
                id: 'squad.positionQuotas.squad',
                status: 'violation',
                ruleField: access.field,
                sourceUrl: access.sourceUrl,
                detailCode: 'squad_quota',
                detailParams: {
                  position: mismatches[0] as PositionKey,
                  actual: counts[mismatches[0] as PositionKey],
                  expected:
                    access.value.squad[mismatches[0] as PositionKey],
                },
                detail: mismatches
                  .map(
                    (position) =>
                      `${position}: ${counts[position]} of ${access.value.squad[position]}`,
                  )
                  .join('; '),
              },
        );
      }
    }
  }

  // --- squad.positionQuotas (starting XI) -------------------------
  {
    const access = rules.positionQuotas;
    if (access.status !== 'verified') {
      checks.push(
        unavailableCheck('squad.positionQuotas.startingXI', access),
      );
    } else {
      const missing = metadataMissing(derived.startingXI, players);
      if (missing !== null) {
        checks.push(
          unavailableCheck('squad.positionQuotas.startingXI', access, {
            code: 'player_metadata_missing',
            params: { element: missing },
            text: `Player metadata unavailable for element ${missing}`,
          }),
        );
      } else {
        const quotas = access.value.startingXI;
        const maxima = derivedMaxima(quotas);
        const counts = positionCounts(derived.startingXI, players);
        const below = POSITIONS.find(
          (position) => counts[position] < quotas[position].min,
        );
        const above = POSITIONS.find(
          (position) => counts[position] > maxima[position],
        );
        if (below !== undefined) {
          checks.push({
            id: 'squad.positionQuotas.startingXI',
            status: 'violation',
            ruleField: access.field,
            sourceUrl: access.sourceUrl,
            detailCode: 'xi_quota_min',
            detailParams: {
              position: below,
              actual: counts[below],
              min: quotas[below].min,
            },
            detail: `${below} in the XI: ${counts[below]}; the minimum is ${quotas[below].min}`,
          });
        } else if (above !== undefined) {
          checks.push({
            id: 'squad.positionQuotas.startingXI',
            status: 'violation',
            ruleField: access.field,
            sourceUrl: access.sourceUrl,
            detailCode: 'xi_quota_max',
            detailParams: {
              position: above,
              actual: counts[above],
              max: maxima[above],
            },
            detail: `${above} in the XI: ${counts[above]}; the maximum is ${maxima[above]}`,
          });
        } else {
          checks.push({
            id: 'squad.positionQuotas.startingXI',
            status: 'pass',
            ruleField: access.field,
            sourceUrl: access.sourceUrl,
          });
        }
      }
    }
  }

  // --- squad.startingXIFormationRules (allowed formation) ----------
  {
    const access = rules.startingXIFormationRules;
    if (access.status !== 'verified') {
      checks.push(
        unavailableCheck('squad.startingXIFormationRules', access),
      );
    } else {
      const missing = metadataMissing(derived.startingXI, players);
      if (missing !== null) {
        checks.push(
          unavailableCheck('squad.startingXIFormationRules', access, {
            code: 'player_metadata_missing',
            params: { element: missing },
            text: `Player metadata unavailable for element ${missing}`,
          }),
        );
      } else {
        const formation: FormationRulesValue = access.value;
        const maxima = derivedMaxima(formation);
        const counts = positionCounts(derived.startingXI, players);
        const problems: string[] = [];
        let firstCode: CheckMessageCode | undefined;
        let firstParams: Record<string, string | number> | undefined;
        const note = (
          code: CheckMessageCode,
          params: Record<string, string | number>,
          text: string,
        ) => {
          problems.push(text);
          if (firstCode === undefined) {
            firstCode = code;
            firstParams = params;
          }
        };
        if (derived.startingXI.length !== STARTING_XI_TOTAL) {
          note(
            'formation_total',
            { actual: derived.startingXI.length },
            `Starting XI has ${derived.startingXI.length} players; a starting XI has ${STARTING_XI_TOTAL}`,
          );
        }
        for (const position of POSITIONS) {
          if (counts[position] < formation[position].min) {
            note(
              'xi_quota_min',
              {
                position,
                actual: counts[position],
                min: formation[position].min,
              },
              `${position}: ${counts[position]} below the minimum ${formation[position].min}`,
            );
          } else if (counts[position] > maxima[position]) {
            note(
              'xi_quota_max',
              {
                position,
                actual: counts[position],
                max: maxima[position],
              },
              `${position}: ${counts[position]} above the maximum ${maxima[position]}`,
            );
          }
        }
        checks.push(
          problems.length === 0
            ? {
                id: 'squad.startingXIFormationRules',
                status: 'pass',
                ruleField: access.field,
                sourceUrl: access.sourceUrl,
              }
            : {
                id: 'squad.startingXIFormationRules',
                status: 'violation',
                ruleField: access.field,
                sourceUrl: access.sourceUrl,
                detailCode: firstCode,
                detailParams: firstParams,
                detail: problems.join('; '),
              },
        );
      }
    }
  }

  // --- transfers.freePerGameweek (used by budget/chip logic too) --
  const freeAccess = rules.freePerGameweek;
  const rolloverAccess = rules.rollover;
  const storedFreeTransfers = input.storedFreeTransfers ?? null;
  let effectiveFreeTransfers: number | null = null;
  if (freeAccess.status === 'verified') {
    let stored = 0;
    if (
      rolloverAccess.status === 'verified' &&
      rolloverAccess.value.allowed &&
      storedFreeTransfers !== null
    ) {
      stored = Math.min(storedFreeTransfers, rolloverAccess.value.maxStored);
    }
    effectiveFreeTransfers = freeAccess.value.afterFirstDeadline + stored;
  }
  const freeingChip = chipGrantsFreeTransfers(derived, rules.chipsList);
  const transferCount = derived.transferChanges.length;

  // --- budget.initial (+ sellingPrice.rule aspect) -----------------
  {
    const access = rules.budgetInitial;
    if (access.status !== 'verified') {
      checks.push(unavailableCheck('budget.initial', access));
    } else if (rules.sellingPriceRule.status !== 'verified') {
      checks.push(
        unavailableCheck('budget.initial', access, {
          code: 'rule_unavailable',
          params: {
            field: rules.sellingPriceRule.field,
            status: rules.sellingPriceRule.status,
          },
          text: `Rule field ${rules.sellingPriceRule.field} is ${rules.sellingPriceRule.status}`,
        }),
      );
    } else {
      const bank = input.bankTenths ?? null;
      const sellingRule: SellingPriceRuleValue =
        rules.sellingPriceRule.value;
      // Sequential affordability over the draft transfers, in
      // change order. Baseline players carry an acquisition basis
      // only from purchasePrices (never from now_cost); players
      // bought inside this draft carry their transfer-in price.
      const acquisition = new Map<number, number>();
      for (const playerId of input.baseline.playerIds) {
        const purchase = input.purchasePrices?.get(playerId);
        if (purchase !== undefined) acquisition.set(playerId, purchase);
        else acquisition.set(playerId, Number.NaN);
      }
      let spend = 0;
      let proceeds = 0;
      let failure: RuleCheck | null = null;
      for (const transfer of derived.transferChanges) {
        const inMeta = players.get(transfer.elementIn);
        if (!inMeta) {
          failure = unavailableCheck('budget.initial', access, {
            code: 'player_metadata_missing',
            params: { element: transfer.elementIn },
            text: `Player metadata unavailable for element ${transfer.elementIn}`,
          });
          break;
        }
        const outMeta = players.get(transfer.elementOut);
        if (acquisition.has(transfer.elementOut)) {
          const purchase = acquisition.get(transfer.elementOut) as number;
          if (Number.isNaN(purchase)) {
            failure = unavailableCheck('budget.initial', access, {
              code: 'purchase_price_missing',
              params: { element: transfer.elementOut },
              text: `Purchase price unavailable for element ${transfer.elementOut}; the current price is not a purchase price`,
            });
            break;
          }
          if (!outMeta) {
            failure = unavailableCheck('budget.initial', access, {
              code: 'player_metadata_missing',
              params: { element: transfer.elementOut },
              text: `Player metadata unavailable for element ${transfer.elementOut}`,
            });
            break;
          }
          const selling = sellingPriceTenths(
            purchase,
            outMeta.nowCost,
            sellingRule,
          );
          if (selling === null) {
            failure = unavailableCheck('budget.initial', access, {
              code: 'selling_price_not_structured',
              text: 'Selling price rule has no structured form',
            });
            break;
          }
          proceeds += selling;
          acquisition.delete(transfer.elementOut);
        }
        spend += inMeta.nowCost;
        acquisition.set(transfer.elementIn, inMeta.nowCost);
      }
      if (failure !== null) {
        checks.push(failure);
      } else if (bank === null) {
        checks.push(
          unavailableCheck('budget.initial', access, {
            code: 'bank_missing',
            text: 'Remaining budget (bank) unavailable: no verified input',
          }),
        );
      } else {
        const requiredNet = spend - proceeds;
        const remaining = bank - requiredNet;
        checks.push(
          requiredNet <= bank
            ? {
                id: 'budget.initial',
                status: 'pass',
                ruleField: access.field,
                sourceUrl: access.sourceUrl,
                detailCode: 'budget_ok',
                detailParams: { spend, proceeds, remaining },
                detail: `Transfers cost ${spend}, selling proceeds ${proceeds}; ${remaining} of the bank remains`,
                value: remaining,
              }
            : {
                id: 'budget.initial',
                status: 'violation',
                ruleField: access.field,
                sourceUrl: access.sourceUrl,
                detailCode: 'budget_insufficient',
                detailParams: { required: requiredNet, available: bank },
                detail: `Transfers need a net ${requiredNet} but the bank is ${bank}`,
                value: remaining,
              },
        );
      }
    }
  }

  // --- transfers.freePerGameweek -----------------------------------
  {
    if (freeAccess.status !== 'verified') {
      checks.push(unavailableCheck('transfers.freePerGameweek', freeAccess));
    } else if (freeingChip) {
      checks.push({
        id: 'transfers.freePerGameweek',
        status: 'pass',
        ruleField: freeAccess.field,
        sourceUrl: freeAccess.sourceUrl,
        detail: 'A chip in this draft makes these transfers free',
        value: transferCount,
      });
    } else {
      const maxAccess = rules.maxPerGameweekWithoutChip;
      const free = effectiveFreeTransfers as number;
      if (
        maxAccess.status === 'verified' &&
        transferCount > maxAccess.value
      ) {
        checks.push({
          id: 'transfers.freePerGameweek',
          status: 'violation',
          ruleField: freeAccess.field,
          sourceUrl: freeAccess.sourceUrl,
          detailCode: 'max_transfers_exceeded',
          detailParams: { transfers: transferCount, max: maxAccess.value },
          detail: `${transferCount} transfers in one gameweek; the limit without a chip is ${maxAccess.value}`,
          value: transferCount,
        });
      } else if (transferCount > free) {
        checks.push({
          id: 'transfers.freePerGameweek',
          status: 'violation',
          ruleField: freeAccess.field,
          sourceUrl: freeAccess.sourceUrl,
          detailCode: 'free_transfers_exceeded',
          detailParams: { transfers: transferCount, free },
          detail: `${transferCount} transfers; only ${free} are free`,
          value: transferCount,
        });
      } else {
        checks.push({
          id: 'transfers.freePerGameweek',
          status: 'pass',
          ruleField: freeAccess.field,
          sourceUrl: freeAccess.sourceUrl,
          value: transferCount,
        });
      }
    }
  }

  // --- transfers.rollover ------------------------------------------
  {
    if (rolloverAccess.status !== 'verified') {
      checks.push(unavailableCheck('transfers.rollover', rolloverAccess));
    } else if (storedFreeTransfers === null) {
      checks.push(
        unavailableCheck('transfers.rollover', rolloverAccess, {
          code: 'stored_free_transfers_missing',
          text: 'Stored free transfers unavailable: no verified input',
        }),
      );
    } else if (storedFreeTransfers > rolloverAccess.value.maxStored) {
      checks.push({
        id: 'transfers.rollover',
        status: 'violation',
        ruleField: rolloverAccess.field,
        sourceUrl: rolloverAccess.sourceUrl,
        detailCode: 'rollover_cap',
        detailParams: {
          stored: storedFreeTransfers,
          max: rolloverAccess.value.maxStored,
        },
        detail: `${storedFreeTransfers} stored free transfers; the cap is ${rolloverAccess.value.maxStored}`,
        value: storedFreeTransfers,
      });
    } else {
      checks.push({
        id: 'transfers.rollover',
        status: 'pass',
        ruleField: rolloverAccess.field,
        sourceUrl: rolloverAccess.sourceUrl,
        value: storedFreeTransfers,
      });
    }
  }

  // --- transfers.hitPoints -----------------------------------------
  {
    const access = rules.hitPoints;
    if (access.status !== 'verified') {
      checks.push(unavailableCheck('transfers.hitPoints', access));
    } else if (freeAccess.status !== 'verified') {
      checks.push(
        unavailableCheck('transfers.hitPoints', access, {
          code: 'rule_unavailable',
          params: {
            field: freeAccess.field,
            status: freeAccess.status,
          },
          text: `Rule field ${freeAccess.field} is ${freeAccess.status}`,
        }),
      );
    } else if (freeingChip) {
      checks.push({
        id: 'transfers.hitPoints',
        status: 'pass',
        ruleField: access.field,
        sourceUrl: access.sourceUrl,
        detail: 'A chip in this draft makes these transfers free of hits',
        value: 0,
      });
    } else {
      const free = effectiveFreeTransfers as number;
      const extra = Math.max(0, transferCount - free);
      const cost = extra * access.value;
      checks.push(
        cost === 0
          ? {
              id: 'transfers.hitPoints',
              status: 'pass',
              ruleField: access.field,
              sourceUrl: access.sourceUrl,
              value: 0,
            }
          : {
              id: 'transfers.hitPoints',
              status: 'violation',
              ruleField: access.field,
              sourceUrl: access.sourceUrl,
              detailCode: 'hit_cost',
              detailParams: { extra, each: access.value, cost },
              detail: `${extra} extra transfers x ${access.value} points = ${cost} points`,
              value: cost,
            },
      );
    }
  }

  // --- chips.list ----------------------------------------------------
  {
    const access = rules.chipsList;
    if (access.status !== 'verified') {
      checks.push(unavailableCheck('chips.list', access));
    } else {
      const problems: string[] = [];
      let firstCode: CheckMessageCode | undefined;
      let firstParams: Record<string, string | number> | undefined;
      const note = (
        code: CheckMessageCode,
        params: Record<string, string | number>,
        text: string,
      ) => {
        problems.push(text);
        if (firstCode === undefined) {
          firstCode = code;
          firstParams = params;
        }
      };
      const definitions = new Map(
        access.value.chips.map((chip) => [chip.name, chip]),
      );
      const counts = new Map<string, number>();
      for (const chip of derived.chips) {
        counts.set(chip.name, (counts.get(chip.name) ?? 0) + 1);
      }
      for (const [name, count] of counts) {
        const definition = definitions.get(name);
        if (!definition) {
          note(
            'chip_unknown',
            { name },
            `Unknown chip: ${name}`,
          );
        } else if (count > definition.countPerSeason) {
          note(
            'chip_count',
            { name, count, max: definition.countPerSeason },
            `${name} is used ${count} times; the limit is ${definition.countPerSeason}`,
          );
        }
      }
      if (access.value.usageRules.oneChipPerGameweek) {
        const byGameweek = new Map<number, number>();
        for (const chip of derived.chips) {
          byGameweek.set(
            chip.gameweek,
            (byGameweek.get(chip.gameweek) ?? 0) + 1,
          );
        }
        for (const [gameweek, count] of byGameweek) {
          if (count > 1) {
            note(
              'chip_one_per_gameweek',
              { gameweek, count },
              `${count} chips in gameweek ${gameweek}; only one chip can be played in a gameweek`,
            );
          }
        }
      }
      for (const chip of derived.chips) {
        const definition = definitions.get(chip.name);
        if (!definition) continue;
        for (const restriction of definition.restrictions ?? []) {
          if (restriction.includes('Gameweek 1') && chip.gameweek === 1) {
            note(
              'chip_gameweek_one',
              { name: chip.name },
              `${chip.name} cannot be played in Gameweek 1`,
            );
          }
          if (restriction.toLowerCase().includes('consecutive')) {
            const clash = derived.chips.some(
              (other) =>
                other.name === chip.name &&
                Math.abs(other.gameweek - chip.gameweek) === 1,
            );
            if (clash) {
              note(
                'chip_consecutive',
                { name: chip.name },
                `${chip.name} cannot be played in consecutive gameweeks`,
              );
            }
          }
        }
      }
      const uniqueProblems = [...new Set(problems)];
      checks.push(
        uniqueProblems.length === 0
          ? {
              id: 'chips.list',
              status: 'pass',
              ruleField: access.field,
              sourceUrl: access.sourceUrl,
              value: derived.chips.length,
            }
          : {
              id: 'chips.list',
              status: 'violation',
              ruleField: access.field,
              sourceUrl: access.sourceUrl,
              detailCode: firstCode,
              detailParams: firstParams,
              detail: uniqueProblems.join('; '),
              value: derived.chips.length,
            },
      );
    }
  }

  // --- captain.viceCaptainRule --------------------------------------
  {
    const access = rules.viceCaptainRule;
    if (access.status !== 'verified') {
      checks.push(unavailableCheck('captain.viceCaptainRule', access));
    } else if (
      derived.captainId === null ||
      !derived.startingXI.includes(derived.captainId)
    ) {
      checks.push({
        id: 'captain.viceCaptainRule',
        status: 'violation',
        ruleField: access.field,
        sourceUrl: access.sourceUrl,
        detailCode: 'captain_not_in_xi',
        detail: 'The captain is not in the starting XI',
      });
    } else if (
      derived.viceCaptainId === null ||
      !derived.startingXI.includes(derived.viceCaptainId)
    ) {
      checks.push({
        id: 'captain.viceCaptainRule',
        status: 'violation',
        ruleField: access.field,
        sourceUrl: access.sourceUrl,
        detailCode: 'vice_not_in_xi',
        detail: 'The vice-captain is not in the starting XI',
      });
    } else if (derived.captainId === derived.viceCaptainId) {
      checks.push({
        id: 'captain.viceCaptainRule',
        status: 'violation',
        ruleField: access.field,
        sourceUrl: access.sourceUrl,
        detailCode: 'captain_equals_vice',
        detail: 'Captain and vice-captain are the same player',
      });
    } else {
      checks.push({
        id: 'captain.viceCaptainRule',
        status: 'pass',
        ruleField: access.field,
        sourceUrl: access.sourceUrl,
      });
    }
  }

  return {
    derived,
    checks,
    ready: isReady(checks),
    rulesSha256: rules.rulesSha256,
    rulesVersion: rules.rulesVersion,
  };
}
