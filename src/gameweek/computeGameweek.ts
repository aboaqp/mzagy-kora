import {
  GAMEWEEK_RULES,
  type FormationRules,
  type GameweekRulesConfig,
  type PositionKey,
} from './rules';

export type { PositionKey } from './rules';
export type { GameweekRulesConfig } from './rules';

// Pure gameweek computation (M3). No I/O, no dates, no React: inputs
// are the already-validated picks/live payloads plus the verified
// rules config read from rules/2026-27.json (see rules.ts).
//
// Verified rule clauses implemented here (rules/2026-27.json):
// - autoSubs.rule.playingDefinition: a player played the gameweek by
//   making an appearance on the pitch OR receiving a yellow/red card.
//   With live stats that is minutes>0 OR yellow_cards>0 OR
//   red_cards>0. The live `played` flag is corroboration only and is
//   never the deciding input (documented M3 choice).
// - autoSubs.rule.goalkeeper: a starting GK who did not play is
//   replaced by the replacement GK, if he played.
// - autoSubs.rule.outfield + priorityOrder: outfield DNP starters are
//   replaced, in bench order, by the first eligible bench player who
//   played and does not break the formation rules. Each substitution
//   is checked against squad.startingXIFormationRules (GK exactly 1
//   via min/max, DEF>=3, MID>=2, FWD>=1) with the CURRENT effective
//   lineup, so a quota-breaking candidate is skipped for the next
//   eligible bench player (or no change if none is eligible).
// - captain.multiplier + viceCaptainRule: the multiplier is applied
//   EXACTLY ONCE, to the captain when he played, else to the
//   vice-captain when he played, else to nobody. picks[].multiplier
//   is validated by the schema but deliberately NOT used here.
// - Gross = effective lineup sum after multiplier + substitutions.
//   Transfer cost is supplied by the caller from the verified
//   history field (event_transfers_cost); null means unavailable and
//   net is then null (never assumed zero). Net = gross - cost.
// - Official check (E-26, net basis): history
//   current[event].total_points is compared with the calculated
//   NET (gross - transfer cost). When net is unavailable (cost
//   null) there is no mismatch warning and never a Final status —
//   a number is never fabricated. A mismatch is reported with
//   both numbers (official vs calculated net) by the caller.

export interface PickInput {
  readonly element: number;
  readonly element_type: number;
  readonly position: number;
  readonly is_captain: boolean;
  readonly is_vice_captain: boolean;
  readonly multiplier: number;
}

export interface LiveStatsInput {
  readonly total_points: number;
  readonly played: boolean;
  readonly minutes: number;
  readonly yellow_cards?: number;
  readonly red_cards?: number;
}

export interface LiveElementInput {
  readonly id: number;
  readonly stats: LiveStatsInput;
}

export interface BootstrapElementInput {
  readonly id?: number;
  readonly web_name?: string;
  readonly element_type?: number;
}

export interface BootstrapElementTypeInput {
  readonly id?: number;
  readonly singular_name?: string;
}

export interface GameweekPlayer {
  element: number;
  name: string;
  position: PositionKey;
  elementType: number;
  pickPosition: number;
  isStarter: boolean;
  isCaptain: boolean;
  isViceCaptain: boolean;
  /** Did-not-play definition applied (appearance or yellow/red card). */
  played: boolean;
  minutes: number;
  basePoints: number;
  /** Points after the captain multiplier when this player holds it. */
  points: number;
  /** Bench player brought on by an automatic substitution. */
  benchUsed: boolean;
  substitutedInForElement: number | null;
  substitutedInForName: string | null;
  /** Starter taken off by an automatic substitution. */
  substitutedOutForElement: number | null;
  substitutedOutForName: string | null;
}

export interface Substitution {
  inElement: number;
  inName: string;
  inPosition: PositionKey;
  outElement: number;
  outName: string;
  outPosition: PositionKey;
}

export type GameweekStatus = 'final' | 'provisional' | 'unavailable';

export interface GameweekModel {
  /** Effective lineup after substitutions, GK/DEF/MID/FWD order. */
  effectiveLineup: GameweekPlayer[];
  /** Original bench in bench order (pick positions 12+). */
  bench: GameweekPlayer[];
  substitutions: Substitution[];
  captainElement: number | null;
  viceCaptainElement: number | null;
  effectiveCaptainElement: number | null;
  captainMultiplier: number;
  gross: number;
  transferCost: number | null;
  net: number | null;
  officialTotal: number | null;
  mismatch: boolean;
  /** Round state supplied by the caller (null = unavailable). */
  roundState: string | null;
  /** 'final' only when finished+data_checked, official present, and official == net (E-26). */
  status: GameweekStatus;
}

export interface ComputeGameweekInput {
  readonly picks: readonly PickInput[];
  readonly liveElements: readonly LiveElementInput[];
  readonly bootstrapElements?: readonly BootstrapElementInput[];
  readonly bootstrapElementTypes?: readonly BootstrapElementTypeInput[];
  readonly transferCost: number | null;
  readonly officialTotal: number | null;
  /**
   * Round state for the selected gameweek from the verified bootstrap
   * flags (see selection.ts); null means round state unavailable.
   */
  readonly roundState: string | null;
  readonly rules?: GameweekRulesConfig;
}

const POSITION_ORDER: Record<PositionKey, number> = {
  GK: 0,
  DEF: 1,
  MID: 2,
  FWD: 3,
};

const NUMERIC_POSITION: Record<number, PositionKey> = {
  1: 'GK',
  2: 'DEF',
  3: 'MID',
  4: 'FWD',
};

function positionFromSingularName(
  singularName: string | undefined,
): PositionKey | null {
  if (!singularName) return null;
  const name = singularName.toLowerCase();
  if (name.includes('goalkeeper') || name === 'gk') return 'GK';
  if (name.includes('defender') || name === 'def') return 'DEF';
  if (name.includes('midfielder') || name === 'mid') return 'MID';
  if (name.includes('forward') || name === 'fwd') return 'FWD';
  return null;
}

function resolvePosition(
  pick: PickInput,
  elementsById: ReadonlyMap<number, BootstrapElementInput>,
  typesById: ReadonlyMap<number, BootstrapElementTypeInput>,
): PositionKey {
  const bootstrapElement = elementsById.get(pick.element);
  const typeId = bootstrapElement?.element_type ?? pick.element_type;
  const fromSingular = positionFromSingularName(
    typesById.get(typeId)?.singular_name,
  );
  if (fromSingular) return fromSingular;
  // Verified picks carry element_type 1..4 (GK/DEF/MID/FWD in the
  // sample's position quotas). The final fallback is unreachable for
  // verified data and only guards malformed numeric types.
  return (
    NUMERIC_POSITION[pick.element_type] ??
    NUMERIC_POSITION[typeId] ??
    'FWD'
  );
}

/** Did-not-play per autoSubs.rule.playingDefinition. */
export function playerPlayed(
  stats: LiveStatsInput | undefined,
): boolean {
  if (!stats) return false;
  return (
    stats.minutes > 0 ||
    (stats.yellow_cards ?? 0) > 0 ||
    (stats.red_cards ?? 0) > 0
  );
}

function formationCounts(
  lineup: readonly GameweekPlayer[],
): Record<PositionKey, number> {
  const counts: Record<PositionKey, number> = {
    GK: 0,
    DEF: 0,
    MID: 0,
    FWD: 0,
  };
  for (const player of lineup) counts[player.position] += 1;
  return counts;
}

export function formationIsLegal(
  counts: Record<PositionKey, number>,
  formation: FormationRules,
): boolean {
  return (
    counts.GK >= formation.GK.min &&
    counts.GK <= formation.GK.max &&
    counts.DEF >= formation.DEF.min &&
    counts.MID >= formation.MID.min &&
    counts.FWD >= formation.FWD.min
  );
}

export function computeGameweek(input: ComputeGameweekInput): GameweekModel {
  const rules: GameweekRulesConfig = input.rules ?? GAMEWEEK_RULES;
  const elementsById = new Map<number, BootstrapElementInput>();
  for (const element of input.bootstrapElements ?? []) {
    if (typeof element.id === 'number') elementsById.set(element.id, element);
  }
  const typesById = new Map<number, BootstrapElementTypeInput>();
  for (const type of input.bootstrapElementTypes ?? []) {
    if (typeof type.id === 'number') typesById.set(type.id, type);
  }
  const liveById = new Map<number, LiveElementInput>();
  for (const element of input.liveElements) liveById.set(element.id, element);

  const nameFor = (pick: PickInput): string => {
    const webName = elementsById.get(pick.element)?.web_name?.trim();
    // Fallback element (reported in the M3 handoff): bootstrap has no
    // web_name for this element, so the element id is shown instead
    // of inventing a name.
    return webName ? webName : `#${pick.element}`;
  };

  const playersByElement = new Map<number, GameweekPlayer>();
  const sortedPicks = [...input.picks].sort(
    (a, b) => a.position - b.position,
  );
  for (const pick of sortedPicks) {
    const stats = liveById.get(pick.element)?.stats;
    const basePoints = stats?.total_points ?? 0;
    playersByElement.set(pick.element, {
      element: pick.element,
      name: nameFor(pick),
      position: resolvePosition(pick, elementsById, typesById),
      elementType: pick.element_type,
      pickPosition: pick.position,
      isStarter: pick.position <= 11,
      isCaptain: pick.is_captain,
      isViceCaptain: pick.is_vice_captain,
      played: playerPlayed(stats),
      minutes: stats?.minutes ?? 0,
      basePoints,
      points: basePoints,
      benchUsed: false,
      substitutedInForElement: null,
      substitutedInForName: null,
      substitutedOutForElement: null,
      substitutedOutForName: null,
    });
  }

  const starters = sortedPicks
    .map((pick) => playersByElement.get(pick.element))
    .filter((player): player is GameweekPlayer => player !== undefined)
    .filter((player) => player.isStarter);
  const bench = sortedPicks
    .map((pick) => playersByElement.get(pick.element))
    .filter((player): player is GameweekPlayer => player !== undefined)
    .filter((player) => !player.isStarter);

  const effective: GameweekPlayer[] = [...starters];
  const substitutions: Substitution[] = [];

  function applySub(outPlayer: GameweekPlayer, inPlayer: GameweekPlayer): void {
    const index = effective.indexOf(outPlayer);
    if (index >= 0) effective[index] = inPlayer;
    inPlayer.benchUsed = true;
    inPlayer.substitutedInForElement = outPlayer.element;
    inPlayer.substitutedInForName = outPlayer.name;
    outPlayer.substitutedOutForElement = inPlayer.element;
    outPlayer.substitutedOutForName = inPlayer.name;
    substitutions.push({
      inElement: inPlayer.element,
      inName: inPlayer.name,
      inPosition: inPlayer.position,
      outElement: outPlayer.element,
      outName: outPlayer.name,
      outPosition: outPlayer.position,
    });
  }

  // Goalkeeper clause first: replacement GK only, and only if he played.
  const startingGk = starters.find((player) => player.position === 'GK');
  if (startingGk && !startingGk.played) {
    const replacement = bench.find(
      (player) => player.position === 'GK' && player.played && !player.benchUsed,
    );
    if (replacement) applySub(startingGk, replacement);
  }

  // Outfield clauses in starter (pick position) order; for each DNP
  // starter the first eligible bench player in bench order is used,
  // skipping any candidate that would break the formation rules.
  for (const starter of starters) {
    if (starter.position === 'GK' || starter.played) continue;
    if (!effective.includes(starter)) continue;
    for (const candidate of bench) {
      if (candidate.benchUsed || !candidate.played) continue;
      if (candidate.position === 'GK') continue;
      const trial = effective.map((player) =>
        player === starter ? candidate : player,
      );
      if (!formationIsLegal(formationCounts(trial), rules.formation)) {
        continue;
      }
      applySub(starter, candidate);
      break;
    }
  }

  // Captain multiplier exactly once (rules file value). The
  // vice-captain rule's "plays no minutes" is applied through the
  // same did-not-play definition as autoSubs (appearance or card):
  // captain DNP -> vice if he played; both DNP -> nobody.
  const captain = starters.find((player) => player.isCaptain) ?? null;
  const viceCaptain = starters.find((player) => player.isViceCaptain) ?? null;
  let holder: GameweekPlayer | null = null;
  if (captain?.played) holder = captain;
  else if (viceCaptain?.played) holder = viceCaptain;
  if (holder) {
    holder.points = holder.basePoints * rules.captainMultiplier;
  }

  const gross = effective.reduce((sum, player) => sum + player.points, 0);
  const transferCost = input.transferCost;
  const officialTotal = input.officialTotal;
  const net = transferCost === null ? null : gross - transferCost;
  // E-26: the official total is compared against NET, not gross.
  // With net unavailable there is no mismatch (nothing fabricated)
  // and the status can never be Final.
  const mismatch =
    officialTotal !== null && net !== null && officialTotal !== net;
  const isFinal =
    input.roundState === 'finished' &&
    officialTotal !== null &&
    net !== null &&
    !mismatch;

  const effectiveLineup = [...effective].sort((a, b) => {
    const byPosition = POSITION_ORDER[a.position] - POSITION_ORDER[b.position];
    return byPosition !== 0 ? byPosition : a.pickPosition - b.pickPosition;
  });

  return {
    effectiveLineup,
    bench,
    substitutions,
    captainElement: captain?.element ?? null,
    viceCaptainElement: viceCaptain?.element ?? null,
    effectiveCaptainElement: holder?.element ?? null,
    captainMultiplier: rules.captainMultiplier,
    gross,
    transferCost,
    net,
    officialTotal,
    mismatch,
    roundState: input.roundState,
    status:
      input.roundState === null
        ? 'unavailable'
        : isFinal
          ? 'final'
          : 'provisional',
  };
}
