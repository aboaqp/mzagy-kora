import { describe, expect, it } from 'vitest';
import { aggregateOverallPoints, OVERALL_POINTS_FIELD_VERIFIED } from './aggregate';

describe('aggregateOverallPoints (hand-calculated fixture values)', () => {
  it('sums the present values and labels a missing value as partial', () => {
    // Hand calculation (reasoning written before running any code):
    // three selected teams carry overall points 1000, 1200 and missing.
    // Sum over the two present values: 1000 + 1200 = 2200.
    // Counted teams: 2 of 3, so the total is partial and would be
    // labelled "Partial: 2 of 3 teams" by dashboard.partialLabel.
    const result = aggregateOverallPoints([1000, 1200, null]);
    expect(result.sum).toBe(2200);
    expect(result.counted).toBe(2);
    expect(result.total).toBe(3);
    expect(result.partial).toBe(true);
  });

  it('is complete when every selected team has a value', () => {
    // Hand calculation: 10 + 20 + 30 = 60 over 3 of 3 teams, so the
    // aggregate is not partial.
    const result = aggregateOverallPoints([10, 20, 30]);
    expect(result.sum).toBe(60);
    expect(result.counted).toBe(3);
    expect(result.total).toBe(3);
    expect(result.partial).toBe(false);
  });

  it('treats an empty selection as zero counted and not partial', () => {
    const result = aggregateOverallPoints([]);
    expect(result.sum).toBe(0);
    expect(result.counted).toBe(0);
    expect(result.total).toBe(0);
    expect(result.partial).toBe(false);
  });

  it('excludes non-finite and undefined values from the count', () => {
    // Hand calculation: only the finite value 5 counts, so the sum is 5
    // with 1 of 3 teams counted (partial).
    const result = aggregateOverallPoints([5, undefined, Number.NaN]);
    expect(result.sum).toBe(5);
    expect(result.counted).toBe(1);
    expect(result.total).toBe(3);
    expect(result.partial).toBe(true);
  });

  it('opens the production gate now that the field is verified', () => {
    // summary_overall_points is VERIFIED (owner-run probe-shapes
    // 2026-12-12, recorded in DATA_CONTRACT), so the dashboard fetches
    // entries and aggregates in production. The "Not available yet"
    // fallback now applies only when counted == 0 (every fetch failed
    // or was demo/missing); that DOM behaviour is covered by
    // DashboardPage tests.
    expect(OVERALL_POINTS_FIELD_VERIFIED).toBe(true);
  });
});
