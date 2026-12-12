import { z } from 'zod';
import rulesText from '../../rules/2026-27.json?raw';
import { sha256Hex } from './sha256';

// M5 rules loader: the ONLY module under src/ that imports the
// shipped rules file (imported as raw text, see sha256.ts for the
// hash method). Every other module reads rules through the typed
// accessors below, so no squad size, quota, budget, chip count or
// hit cost is hard-coded anywhere else. Engine tests build loaders
// from labelled TEST FIXTURE objects via createRulesLoader; only
// the real-file test in loader.test.ts reads expected values from
// the shipped file itself.

export type RuleStatus = 'verified' | 'not_found' | 'conflict';

export type RuleAccess<T> =
  | {
      status: 'verified';
      field: string;
      value: T;
      sourceUrl: string | null;
    }
  | {
      status: 'not_found' | 'conflict';
      field: string;
      value: null;
      sourceUrl: string | null;
    };

export type PositionKey = 'GK' | 'DEF' | 'MID' | 'FWD';

export interface PositionQuota {
  readonly min: number;
  readonly max?: number;
}

export interface PositionQuotasValue {
  readonly squad: Record<PositionKey, number>;
  readonly startingXI: Record<PositionKey, PositionQuota>;
}

export type FormationRulesValue = Record<PositionKey, PositionQuota>;

export interface BudgetInitialValue {
  readonly amount: number;
  readonly currency: string;
  readonly unit: string;
}

export interface SellingPriceRuleValue {
  readonly onPriceRise?: string;
  readonly fractionOfRiseKept?: number;
  readonly rounding?: string;
  readonly example?: string;
  readonly onPriceFall?: string;
}

export interface FreePerGameweekValue {
  readonly afterFirstDeadline: number;
  readonly beforeFirstDeadline?: string | number;
}

export interface RolloverValue {
  readonly allowed: boolean;
  readonly carriedOverUntilUsed?: boolean;
  readonly maxStored: number;
}

export interface ChipDefinition {
  readonly name: string;
  readonly countPerSeason: number;
  readonly effect?: string;
  readonly restrictions?: readonly string[];
}

export interface ChipsListValue {
  readonly chips: readonly ChipDefinition[];
  readonly usageRules: {
    readonly oneChipPerGameweek: boolean;
    readonly savedFreeTransfersRetainedAfterWildcardOrFreeHit?: boolean;
    readonly unusedChipsDoNotCarryOverBetweenHalves?: boolean;
  };
}

export interface ViceCaptainRuleValue {
  readonly captainPlaysNoMinutes: string;
  readonly bothPlayNoMinutes: string;
}

export interface AutoSubsRuleValue {
  readonly playingDefinition: string;
  readonly goalkeeper: string;
  readonly outfield: string;
  readonly priorityOrder: string;
}

export interface LoadedRules {
  readonly season: RuleAccess<string>;
  readonly squadSize: RuleAccess<number>;
  readonly maxPlayersPerClub: RuleAccess<number>;
  readonly positionQuotas: RuleAccess<PositionQuotasValue>;
  readonly startingXIFormationRules: RuleAccess<FormationRulesValue>;
  readonly budgetInitial: RuleAccess<BudgetInitialValue>;
  readonly sellingPriceRule: RuleAccess<SellingPriceRuleValue>;
  readonly freePerGameweek: RuleAccess<FreePerGameweekValue>;
  readonly rollover: RuleAccess<RolloverValue>;
  readonly hitPoints: RuleAccess<number>;
  readonly maxPerGameweekWithoutChip: RuleAccess<number>;
  readonly chipsList: RuleAccess<ChipsListValue>;
  readonly chipsFirstHalfDeadline: RuleAccess<unknown>;
  readonly captainMultiplier: RuleAccess<number>;
  readonly viceCaptainRule: RuleAccess<ViceCaptainRuleValue>;
  readonly autoSubsRule: RuleAccess<AutoSubsRuleValue>;
  readonly deadlinesRule: RuleAccess<Record<string, unknown>>;
  /** Season value when verified, else null (never invented). */
  readonly rulesVersion: string | null;
  /** Hex SHA-256 of the rules file bytes this loader was built from. */
  readonly rulesSha256: string;
}

const ruleFieldSchema = z.looseObject({
  value: z.unknown(),
  status: z.enum(['verified', 'not_found', 'conflict']),
  sourceUrl: z.string().nullable(),
  quote: z.unknown(),
});
type RuleFieldRaw = z.infer<typeof ruleFieldSchema>;

const positionQuotaSchema = z.looseObject({
  min: z.number().finite(),
  max: z.number().finite().optional(),
});

const positionSchemaValue = z.looseObject({
  GK: positionQuotaSchema,
  DEF: positionQuotaSchema,
  MID: positionQuotaSchema,
  FWD: positionQuotaSchema,
});

const rulesFileSchema = z.looseObject({
  season: ruleFieldSchema,
  squad: z.looseObject({
    size: ruleFieldSchema,
    maxPlayersPerClub: ruleFieldSchema,
    positionQuotas: ruleFieldSchema,
    startingXIFormationRules: ruleFieldSchema,
  }),
  budget: z.looseObject({ initial: ruleFieldSchema }),
  sellingPrice: z.looseObject({ rule: ruleFieldSchema }),
  transfers: z.looseObject({
    freePerGameweek: ruleFieldSchema,
    rollover: ruleFieldSchema,
    hitPoints: ruleFieldSchema,
    maxPerGameweekWithoutChip: ruleFieldSchema,
  }),
  chips: z.looseObject({
    list: ruleFieldSchema,
    firstHalfDeadline: ruleFieldSchema,
  }),
  captain: z.looseObject({
    multiplier: ruleFieldSchema,
    viceCaptainRule: ruleFieldSchema,
  }),
  autoSubs: z.looseObject({ rule: ruleFieldSchema }),
  deadlines: z.looseObject({ rule: ruleFieldSchema }),
});

function access<T>(
  fieldName: string,
  raw: RuleFieldRaw,
  valueSchema: z.ZodType<T>,
): RuleAccess<T> {
  if (raw.status !== 'verified') {
    return {
      status: raw.status,
      field: fieldName,
      value: null,
      sourceUrl: raw.sourceUrl,
    };
  }
  const parsed = valueSchema.safeParse(raw.value);
  if (!parsed.success) {
    throw new Error(
      `Rule field ${fieldName} is verified but its value failed validation`,
    );
  }
  return {
    status: 'verified',
    field: fieldName,
    value: parsed.data,
    sourceUrl: raw.sourceUrl,
  };
}

/**
 * Builds a LoadedRules from an already-parsed rules object. Used for
 * the shipped file (with its raw-text sha256 passed in) and for
 * labelled TEST FIXTURE objects in tests (sha256 then covers the
 * JSON.stringify of the fixture). Throws only on structural
 * malformation; a field whose status is not_found/conflict is
 * returned as a typed unavailable accessor, never an error
 * (REQ-032).
 */
export function createRulesLoader(
  input: unknown,
  rulesSha256?: string,
): LoadedRules {
  const parsed = rulesFileSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error('Rules file failed structural validation');
  }
  const file = parsed.data;
  const numberValue = z.number().finite();
  const season = access<string>('season', file.season, z.string());
  return {
    season,
    squadSize: access('squad.size', file.squad.size, numberValue),
    maxPlayersPerClub: access(
      'squad.maxPlayersPerClub',
      file.squad.maxPlayersPerClub,
      numberValue,
    ),
    positionQuotas: access<PositionQuotasValue>(
      'squad.positionQuotas',
      file.squad.positionQuotas,
      z.looseObject({
        squad: z.looseObject({
          GK: numberValue,
          DEF: numberValue,
          MID: numberValue,
          FWD: numberValue,
        }),
        startingXI: positionSchemaValue,
      }),
    ),
    startingXIFormationRules: access<FormationRulesValue>(
      'squad.startingXIFormationRules',
      file.squad.startingXIFormationRules,
      positionSchemaValue,
    ),
    budgetInitial: access<BudgetInitialValue>(
      'budget.initial',
      file.budget.initial,
      z.looseObject({
        amount: numberValue,
        currency: z.string(),
        unit: z.string(),
      }),
    ),
    sellingPriceRule: access<SellingPriceRuleValue>(
      'sellingPrice.rule',
      file.sellingPrice.rule,
      z.looseObject({
        onPriceRise: z.string().optional(),
        fractionOfRiseKept: numberValue.optional(),
        rounding: z.string().optional(),
        example: z.string().optional(),
        onPriceFall: z.string().optional(),
      }),
    ),
    freePerGameweek: access<FreePerGameweekValue>(
      'transfers.freePerGameweek',
      file.transfers.freePerGameweek,
      z.looseObject({
        afterFirstDeadline: numberValue,
        beforeFirstDeadline: z.union([z.string(), numberValue]).optional(),
      }),
    ),
    rollover: access<RolloverValue>(
      'transfers.rollover',
      file.transfers.rollover,
      z.looseObject({
        allowed: z.boolean(),
        carriedOverUntilUsed: z.boolean().optional(),
        maxStored: numberValue,
      }),
    ),
    hitPoints: access('transfers.hitPoints', file.transfers.hitPoints, numberValue),
    maxPerGameweekWithoutChip: access(
      'transfers.maxPerGameweekWithoutChip',
      file.transfers.maxPerGameweekWithoutChip,
      numberValue,
    ),
    chipsList: access<ChipsListValue>(
      'chips.list',
      file.chips.list,
      z.looseObject({
        chips: z.array(
          z.looseObject({
            name: z.string(),
            countPerSeason: numberValue,
            effect: z.string().optional(),
            restrictions: z.array(z.string()).optional(),
          }),
        ),
        usageRules: z.looseObject({
          oneChipPerGameweek: z.boolean(),
          savedFreeTransfersRetainedAfterWildcardOrFreeHit: z
            .boolean()
            .optional(),
          unusedChipsDoNotCarryOverBetweenHalves: z.boolean().optional(),
        }),
      }),
    ),
    chipsFirstHalfDeadline: access<unknown>(
      'chips.firstHalfDeadline',
      file.chips.firstHalfDeadline,
      z.unknown(),
    ),
    captainMultiplier: access(
      'captain.multiplier',
      file.captain.multiplier,
      numberValue,
    ),
    viceCaptainRule: access<ViceCaptainRuleValue>(
      'captain.viceCaptainRule',
      file.captain.viceCaptainRule,
      z.looseObject({
        captainPlaysNoMinutes: z.string(),
        bothPlayNoMinutes: z.string(),
      }),
    ),
    autoSubsRule: access<AutoSubsRuleValue>(
      'autoSubs.rule',
      file.autoSubs.rule,
      z.looseObject({
        playingDefinition: z.string(),
        goalkeeper: z.string(),
        outfield: z.string(),
        priorityOrder: z.string(),
      }),
    ),
    deadlinesRule: access<Record<string, unknown>>(
      'deadlines.rule',
      file.deadlines.rule,
      z.looseObject({ definition: z.string().optional() }),
    ),
    rulesVersion: season.status === 'verified' ? season.value : null,
    rulesSha256: rulesSha256 ?? sha256Hex(JSON.stringify(input)),
  };
}

const parsedRealRules: unknown = JSON.parse(rulesText);

/** Hex SHA-256 of the shipped rules file bytes (see sha256.ts). */
export const RULES_SHA256: string = sha256Hex(rulesText);

/** The shipped 2026/27 rules, loaded and validated once. */
export const loadedRules: LoadedRules = createRulesLoader(
  parsedRealRules,
  RULES_SHA256,
);

export function loadRealRules(): LoadedRules {
  return loadedRules;
}

/**
 * Returns the value of a verified accessor, or throws naming the
 * field. Used only where a computation cannot proceed at all
 * without the rule (the M3 gameweek computation keeps its original
 * stop behaviour); the M5 engine uses the accessors directly and
 * reports not_checked instead.
 */
export function requireVerified<T>(accessResult: RuleAccess<T>): T {
  if (accessResult.status !== 'verified') {
    throw new Error(
      `Required rule field ${accessResult.field} is not verified (status: ${accessResult.status})`,
    );
  }
  return accessResult.value;
}
