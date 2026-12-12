// The overall-points field in entry/{id}/ is UNVERIFIED (STATUS.md
// "UNVERIFIED items" and DATA_CONTRACT.md M1 regime: no response body was
// ever captured, so no field name may be guessed). The owner accepted
// the M2 fallback for this phase: the dashboard aggregate shows
// "Not available yet" and computes no sum in the DOM while this flag is
// false. The pure aggregation below is kept separate from that UI gate
// and is unit-tested with hand-calculated fixture values so it is ready
// the moment the field is verified with a recorded source.
export const OVERALL_POINTS_FIELD_VERIFIED = false as const;

export interface OverallAggregate {
  sum: number;
  counted: number;
  total: number;
  partial: boolean;
}

// Sums the finite numeric values present. Missing values (null/undefined
// or non-finite) are excluded from the sum and from `counted`; when any
// selected team is missing a value the result is partial and must be
// labelled as such (REQ-022), never presented as a complete total.
export function aggregateOverallPoints(
  values: readonly (number | null | undefined)[],
): OverallAggregate {
  let sum = 0;
  let counted = 0;
  for (const value of values) {
    if (typeof value === 'number' && Number.isFinite(value)) {
      sum += value;
      counted += 1;
    }
  }
  const total = values.length;
  return {
    sum,
    counted,
    total,
    partial: total > 0 && counted < total,
  };
}
