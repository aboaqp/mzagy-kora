import type { BootstrapRoundEvent } from '../dashboard/roundState';
import type { HistoryDataPoint } from './chart';

// Pure history model for M4 (no DOM, no fetching).
//
// Completed gameweeks ONLY: an event is completed iff the verified M2
// resolver mapping for that event is finished+data_checked
// (src/dashboard/roundState.ts stateForEvent). finished_points_pending
// (finished && !data_checked) and live (is_current && !finished) are
// EXCLUDED even when the history route already carries partial points
// for them. Completion is never derived from dates. History entries
// whose gameweek has no verified bootstrap event are excluded too,
// because completion cannot be verified for them.

export type HistoryRange = 'last5' | 'last10' | 'full';

export interface HistoryCurrentEntry {
  readonly event: number;
  readonly points: number;
}

export function isCompletedGameweek(event: BootstrapRoundEvent): boolean {
  return event.finished && event.data_checked;
}

export function completedHistoryPoints(
  current: readonly HistoryCurrentEntry[],
  events: readonly BootstrapRoundEvent[] | null | undefined,
): HistoryDataPoint[] {
  if (!events || events.length === 0) return [];
  const completedIds = new Set(
    events
      .filter(isCompletedGameweek)
      .map((event) => event.id)
      .filter((id) => Number.isInteger(id) && id >= 1 && id <= 38),
  );
  const byGameweek = new Map<number, HistoryDataPoint>();
  for (const entry of current) {
    if (!Number.isInteger(entry.event)) continue;
    if (entry.event < 1 || entry.event > 38) continue;
    if (!Number.isFinite(entry.points)) continue;
    if (!completedIds.has(entry.event)) continue;
    // A later duplicate for the same gameweek replaces the earlier one
    // so each gameweek plots at most once.
    byGameweek.set(entry.event, {
      gameweek: entry.event,
      points: entry.points,
    });
  }
  return [...byGameweek.values()].sort((a, b) => a.gameweek - b.gameweek);
}

export interface RangeSelection {
  readonly points: HistoryDataPoint[];
  readonly requested: number;
  readonly partial: { readonly count: number; readonly total: number } | null;
}

export function selectHistoryRange(
  completed: readonly HistoryDataPoint[],
  range: HistoryRange,
): RangeSelection {
  if (range === 'full') {
    // Full season = every completed gameweek (each is 1..38 and deduped,
    // so at most 38). "Requested" is then the completed count itself, so
    // a mid-season full view is not mislabelled partial merely because
    // the season is still running.
    const points = completed.slice(-38);
    return { points, requested: points.length, partial: null };
  }
  const requested = range === 'last10' ? 10 : 5;
  const points = completed.slice(-requested);
  const partial =
    completed.length < requested
      ? { count: completed.length, total: requested }
      : null;
  return { points, requested, partial };
}

export interface HistorySummary {
  readonly count: number;
  readonly fromGameweek: number;
  readonly toGameweek: number;
  readonly highest: HistoryDataPoint;
  readonly lowest: HistoryDataPoint;
}

export function summarizeHistory(
  points: readonly HistoryDataPoint[],
): HistorySummary | null {
  if (points.length === 0) return null;
  let highest = points[0] as HistoryDataPoint;
  let lowest = points[0] as HistoryDataPoint;
  for (const point of points) {
    // Strict comparisons: on a tie the earliest gameweek (input is in
    // chronological order) keeps the highest/lowest slot.
    if (point.points > highest.points) highest = point;
    if (point.points < lowest.points) lowest = point;
  }
  return {
    count: points.length,
    fromGameweek: (points[0] as HistoryDataPoint).gameweek,
    toGameweek: (points[points.length - 1] as HistoryDataPoint).gameweek,
    highest,
    lowest,
  };
}
