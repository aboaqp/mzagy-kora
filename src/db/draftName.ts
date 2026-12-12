import { countCodePoints } from '../groups/groupName';

// Draft name rule (M5, same shape as the M2 group name rule):
// surrounding whitespace is trimmed; the trimmed name must be 1 to
// 40 code points. No uniqueness rule is recorded for drafts.
export const DRAFT_NAME_MAX_CODE_POINTS = 40;

export type DraftNameError = 'empty' | 'too_long';

export type NormalizeDraftNameResult =
  | { ok: true; value: string }
  | { ok: false; error: DraftNameError };

export function normalizeDraftName(raw: string): NormalizeDraftNameResult {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: 'empty' };
  }
  if (countCodePoints(trimmed) > DRAFT_NAME_MAX_CODE_POINTS) {
    return { ok: false, error: 'too_long' };
  }
  return { ok: true, value: trimmed };
}
