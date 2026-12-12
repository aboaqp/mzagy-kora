export const MAX_TEAM_ID = 2147483647;

export type ParseTeamIdError = 'empty' | 'not_integer' | 'out_of_range';

export type ParseTeamIdResult =
  | { ok: true; value: number }
  | { ok: false; error: ParseTeamIdError };

const ARABIC_INDIC_ZERO = 0x0660;
const EXTENDED_ARABIC_INDIC_ZERO = 0x06f0;

// Behaviour chosen for M1 (not decided in DECISIONS.md): leading zeros are
// accepted and normalised away ("000123" -> 123, "000" -> out_of_range
// because the value is 0). Duplicate detection uses the numeric value, so
// zero-padded spellings of a saved ID are duplicates, never second records.
export function normalizeDigits(input: string): string {
  let result = '';
  for (const char of input) {
    const code = char.codePointAt(0) ?? 0;
    if (code >= ARABIC_INDIC_ZERO && code <= ARABIC_INDIC_ZERO + 9) {
      result += String(code - ARABIC_INDIC_ZERO);
    } else if (
      code >= EXTENDED_ARABIC_INDIC_ZERO &&
      code <= EXTENDED_ARABIC_INDIC_ZERO + 9
    ) {
      result += String(code - EXTENDED_ARABIC_INDIC_ZERO);
    } else {
      result += char;
    }
  }
  return result;
}

export function parseTeamId(raw: string): ParseTeamIdResult {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: 'empty' };
  }
  const normalized = normalizeDigits(trimmed);
  if (!/^[0-9]+$/.test(normalized)) {
    return { ok: false, error: 'not_integer' };
  }
  const value = BigInt(normalized);
  if (value < 1n || value > BigInt(MAX_TEAM_ID)) {
    return { ok: false, error: 'out_of_range' };
  }
  return { ok: true, value: Number(value) };
}

export function isValidTeamIdValue(value: number): boolean {
  return (
    Number.isSafeInteger(value) && value >= 1 && value <= MAX_TEAM_ID
  );
}
