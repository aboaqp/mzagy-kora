// The overall-points field is VERIFIED: summary_overall_points (number,
// top-level) in entry/{id}/, from the owner-run probe-shapes output
// 2026-12-12, recorded in docs/DATA_CONTRACT.md (entry route). The
// dashboard production path fetches each selected team's entry through
// the existing proxy client, extracts ONLY summary_overall_points
// (the official entry name is still never rendered), and aggregates:
// counted > 0 shows the sum (labelled partial iff counted < total);
// counted == 0 shows "Not available yet" with no sum. The flag is kept
// as the single gate documenting that production wiring depends on
// this verified source; the pure aggregation below stays unit-tested
// with hand-calculated fixture values.
export const OVERALL_POINTS_FIELD_VERIFIED = true as const;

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
