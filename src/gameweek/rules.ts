import rulesJson from '../../rules/2026-27.json';

// M3 reads the verified rules ONLY from rules/2026-27.json (phase R,
// D-08). Nothing here is hard-coded from a previous season: the captain
// multiplier, the formation constraints and their source URLs all come
// from that file, and a field whose status is not `verified` stops the
// computation (M3 stop condition) instead of being guessed.
interface RuleField<T> {
  readonly value: T;
  readonly status: string;
  readonly sourceUrl: string | null;
}

export type PositionKey = 'GK' | 'DEF' | 'MID' | 'FWD';

export interface FormationRules {
  readonly GK: { readonly min: number; readonly max: number };
  readonly DEF: { readonly min: number };
  readonly MID: { readonly min: number };
  readonly FWD: { readonly min: number };
}

interface RulesFile {
  readonly captain: {
    readonly multiplier: RuleField<number>;
    readonly viceCaptainRule: RuleField<{
      readonly captainPlaysNoMinutes: string;
      readonly bothPlayNoMinutes: string;
    }>;
  };
  readonly autoSubs: {
    readonly rule: RuleField<{
      readonly playingDefinition: string;
      readonly goalkeeper: string;
      readonly outfield: string;
      readonly priorityOrder: string;
    }>;
  };
  readonly squad: {
    readonly positionQuotas: RuleField<unknown>;
    readonly startingXIFormationRules: RuleField<FormationRules>;
  };
}

const rules = rulesJson as unknown as RulesFile;

function verifiedValue<T>(field: RuleField<T>, fieldName: string): T {
  if (field.status !== 'verified') {
    throw new Error(
      `Required rule field ${fieldName} is not verified (status: ${field.status})`,
    );
  }
  return field.value;
}

/** captain.multiplier from rules/2026-27.json (verified, value 2). */
export const CAPTAIN_MULTIPLIER: number = verifiedValue(
  rules.captain.multiplier,
  'captain.multiplier',
);

/** Source URL recorded on captain.multiplier in the rules file. */
export const CAPTAIN_MULTIPLIER_SOURCE_URL: string =
  rules.captain.multiplier.sourceUrl ?? '';

/** Verified vice-captain clause (captain DNP -> vice; both DNP -> none). */
export const VICE_CAPTAIN_RULE = verifiedValue(
  rules.captain.viceCaptainRule,
  'captain.viceCaptainRule',
);

/** Verified auto-substitutions clause (playing definition + priority). */
export const AUTO_SUBS_RULE = verifiedValue(
  rules.autoSubs.rule,
  'autoSubs.rule',
);

/** squad.startingXIFormationRules (GK exactly 1 within min/max, DEF>=3, MID>=2, FWD>=1). */
export const FORMATION_RULES: FormationRules = verifiedValue(
  rules.squad.startingXIFormationRules,
  'squad.startingXIFormationRules',
);

// squad.positionQuotas is also verified in the rules file. M3 enforces
// the starting-XI formation rules above for substitutions; the squad
// quotas (2 GK / 5 DEF / 5 MID / 3 FWD) describe the picked squad
// itself and are not a substitution constraint.
verifiedValue(rules.squad.positionQuotas, 'squad.positionQuotas');

export interface GameweekRulesConfig {
  readonly captainMultiplier: number;
  readonly formation: FormationRules;
}

export const GAMEWEEK_RULES: GameweekRulesConfig = {
  captainMultiplier: CAPTAIN_MULTIPLIER,
  formation: FORMATION_RULES,
};
