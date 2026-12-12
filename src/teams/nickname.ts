export const NICKNAME_MAX_CODE_POINTS = 40;

export type NicknameResult =
  | { ok: true; value: string | null }
  | { ok: false; error: 'too_long' };

export function countCodePoints(value: string): number {
  return [...value].length;
}

// Nickname is optional. Surrounding whitespace is trimmed and an all-blank
// nickname becomes null. The 40 limit counts code points, so Arabic letters
// and astral characters each count as one.
export function normalizeNickname(raw: string): NicknameResult {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { ok: true, value: null };
  }
  if (countCodePoints(trimmed) > NICKNAME_MAX_CODE_POINTS) {
    return { ok: false, error: 'too_long' };
  }
  return { ok: true, value: trimmed };
}
