export const GROUP_NAME_MAX_CODE_POINTS = 40;

export type GroupNameError = 'empty' | 'too_long';

export type NormalizeGroupNameResult =
  | { ok: true; value: string }
  | { ok: false; error: GroupNameError };

export function countCodePoints(value: string): number {
  return [...value].length;
}

// Group name rule (M2, reported as required by the phase prompt):
// - surrounding whitespace is trimmed (String.prototype.trim);
// - the trimmed name must be 1 to 40 code points (Arabic letters and
//   astral characters each count as one code point);
// - uniqueness is checked on a comparison key that applies
//   String.prototype.toLowerCase() (the locale-insensitive Unicode
//   default case mapping) to the trimmed name. That makes Latin letters
//   case-insensitive ("Friends" collides with " friends " and with
//   "FRIENDS"), while scripts without case, such as Arabic, compare
//   exactly as written. No diacritic stripping and no Unicode
//   normalisation beyond trim + toLowerCase are applied.
export function normalizeGroupName(raw: string): NormalizeGroupNameResult {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: 'empty' };
  }
  if (countCodePoints(trimmed) > GROUP_NAME_MAX_CODE_POINTS) {
    return { ok: false, error: 'too_long' };
  }
  return { ok: true, value: trimmed };
}

export function groupNameKey(name: string): string {
  return name.trim().toLowerCase();
}
