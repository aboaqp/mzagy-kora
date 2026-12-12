import { loadedRules, requireVerified } from '../rules/loader';

// M3 reads the verified rules ONLY through the M5 rules loader
// (src/rules/loader.ts), which is the single module importing the
// shipped rules file. Nothing here is hard-coded from a previous
// season: the captain multiplier, the formation constraints and
// their source URLs all come from that file, and a field whose
// status is not `verified` stops the computation (M3 stop
// condition) instead of being guessed.
export type PositionKey = 'GK' | 'DEF' | 'MID' | 'FWD';

export interface FormationRules {
  readonly GK: { readonly min: number; readonly max: number };
  readonly DEF: { readonly min: number };
  readonly MID: { readonly min: number };
  readonly FWD: { readonly min: number };
}

/** captain.multiplier from the shipped rules file (verified). */
export const CAPTAIN_MULTIPLIER: number = requireVerified(
  loadedRules.captainMultiplier,
);

/** Source URL recorded on captain.multiplier in the rules file. */
export const CAPTAIN_MULTIPLIER_SOURCE_URL: string =
  loadedRules.captainMultiplier.sourceUrl ?? '';

/** Verified vice-captain clause (captain DNP -> vice; both DNP -> none). */
export const VICE_CAPTAIN_RULE = requireVerified(
  loadedRules.viceCaptainRule,
);

/** Verified auto-substitutions clause (playing definition + priority). */
export const AUTO_SUBS_RULE = requireVerified(loadedRules.autoSubsRule);

const formationValue = requireVerified(loadedRules.startingXIFormationRules);
if (formationValue.GK.max === undefined) {
  throw new Error(
    'Required rule field squad.startingXIFormationRules.GK.max is not verified',
  );
}

/** squad.startingXIFormationRules (GK exactly 1 within min/max, DEF>=3, MID>=2, FWD>=1). */
export const FORMATION_RULES: FormationRules = {
  GK: { min: formationValue.GK.min, max: formationValue.GK.max },
  DEF: { min: formationValue.DEF.min },
  MID: { min: formationValue.MID.min },
  FWD: { min: formationValue.FWD.min },
};

// squad.positionQuotas is also verified in the rules file. M3 enforces
// the starting-XI formation rules above for substitutions; the squad
// quotas describe the picked squad itself and are not a
// substitution constraint.
requireVerified(loadedRules.positionQuotas);

export interface GameweekRulesConfig {
  readonly captainMultiplier: number;
  readonly formation: FormationRules;
}

export const GAMEWEEK_RULES: GameweekRulesConfig = {
  captainMultiplier: CAPTAIN_MULTIPLIER,
  formation: FORMATION_RULES,
};
