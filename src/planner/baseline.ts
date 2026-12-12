import { z } from 'zod';
import {
  fetchEntryHistory,
  fetchEntryPicks,
  fetchEntryTransfers,
} from '../data/client';
import type { EntryPicks, EntryTransfers } from '../data/schemas';
import type { DraftBaseline } from '../db/database';
import type { BootstrapRoundEvent } from '../dashboard/roundState';

// D-23 baseline construction (pure part) plus the proxy reads that
// feed it. For a target gameweek G the FPL baseline is:
//   1. G' = the last gameweek before G that was NOT a Free Hit
//      gameweek (Free Hit gameweeks come from the verified
//      history chips[] keys event/name — see DATA_CONTRACT);
//   2. the picks of G', in picks order (positions 1..15), with
//      captain/vice/bench taken from the picks flags and order;
//   3. every transfer with G' < event <= G applied in order,
//      EXCLUDING transfers whose event is a Free Hit gameweek.
//      Wildcard transfers are ordinary transfer entries and are
//      kept. A transfer whose outgoing player is not in the
//      current baseline, or whose incoming player already is, is
//      skipped and counted, never guessed.

export interface BaselinePick {
  readonly element: number;
  readonly position: number;
  readonly is_captain: boolean;
  readonly is_vice_captain: boolean;
}

export interface BaselineBuildResult {
  readonly baseline: Extract<DraftBaseline, { kind: 'fpl' }>;
  readonly appliedTransfers: number;
  readonly excludedFreeHitTransfers: number;
  readonly skippedTransfers: number;
}

export function lastNonFreeHitGameweek(
  targetGameweek: number,
  freeHitGameweeks: ReadonlySet<number>,
): number | null {
  for (let gameweek = targetGameweek - 1; gameweek >= 1; gameweek -= 1) {
    if (!freeHitGameweeks.has(gameweek)) return gameweek;
  }
  return null;
}

export function buildFplBaseline(input: {
  teamId: number;
  targetGameweek: number;
  sourcePicks: readonly BaselinePick[];
  transfers: readonly EntryTransfers[number][];
  freeHitGameweeks: ReadonlySet<number>;
}): BaselineBuildResult {
  const sourceGameweek = lastNonFreeHitGameweek(
    input.targetGameweek,
    input.freeHitGameweeks,
  );
  if (sourceGameweek === null) {
    throw new Error('No non-Free-Hit gameweek before the target gameweek');
  }
  const sortedPicks = [...input.sourcePicks].sort(
    (a, b) => a.position - b.position,
  );
  const playerIds = sortedPicks.map((pick) => pick.element);
  const benchIds = sortedPicks
    .filter((pick) => pick.position > 11)
    .map((pick) => pick.element);
  const captainId =
    sortedPicks.find((pick) => pick.is_captain)?.element ?? null;
  const viceCaptainId =
    sortedPicks.find((pick) => pick.is_vice_captain)?.element ?? null;

  const squad = [...playerIds];
  let appliedTransfers = 0;
  let excludedFreeHitTransfers = 0;
  let skippedTransfers = 0;
  const ordered = [...input.transfers].sort(
    (a, b) => a.event - b.event,
  );
  for (const transfer of ordered) {
    if (transfer.event <= sourceGameweek || transfer.event > input.targetGameweek) {
      continue;
    }
    if (input.freeHitGameweeks.has(transfer.event)) {
      excludedFreeHitTransfers += 1;
      continue;
    }
    const outIndex = squad.indexOf(transfer.element_out);
    if (outIndex < 0 || squad.includes(transfer.element_in)) {
      skippedTransfers += 1;
      continue;
    }
    squad[outIndex] = transfer.element_in;
    appliedTransfers += 1;
  }

  return {
    baseline: {
      kind: 'fpl',
      teamId: input.teamId,
      gameweek: input.targetGameweek,
      sourceGameweek,
      playerIds: squad,
      captainId,
      viceCaptainId,
      benchIds,
    },
    appliedTransfers,
    excludedFreeHitTransfers,
    skippedTransfers,
  };
}

// History chips[] items were recorded with keys event/name/time
// (owner probe-gameweek). The entryHistorySchema tolerates chips
// loosely; this parser is the strict gate for baseline use: items
// without a numeric event and a string name are ignored.
const historyChipSchema = z.looseObject({
  event: z.number().finite(),
  name: z.string(),
});

export function freeHitGameweeksFromHistory(
  chips: readonly unknown[] | undefined,
  freeHitChipName: string,
): ReadonlySet<number> {
  const result = new Set<number>();
  for (const chip of chips ?? []) {
    const parsed = historyChipSchema.safeParse(chip);
    if (parsed.success && parsed.data.name === freeHitChipName) {
      result.add(parsed.data.event);
    }
  }
  return result;
}

/**
 * Next unstarted gameweek from the verified round-state flags: the
 * is_next event, else the lowest unfinished non-current event.
 * Returns null when bootstrap events are unavailable (the planner
 * then keeps its manual target selection and shows the round
 * state-unavailable text; no state is derived from dates).
 */
export function nextUnstartedGameweek(
  events: readonly BootstrapRoundEvent[] | null | undefined,
): number | null {
  if (!events || events.length === 0) return null;
  const next = events.find((event) => event.is_next);
  if (next) return next.id;
  const upcoming = events
    .filter((event) => !event.finished && !event.is_current)
    .map((event) => event.id)
    .filter((id) => Number.isInteger(id) && id >= 1 && id <= 38)
    .sort((a, b) => a - b);
  return upcoming.length > 0 ? (upcoming[0] as number) : null;
}

export interface LoadedFplBaseline {
  readonly result: BaselineBuildResult;
  readonly picks: EntryPicks;
}

/**
 * Reads history (Free Hit gameweeks), transfers and the G' picks
 * through the proxy client (every response zod-validated there,
 * TTLs enforced proxy-side). Picks are tried from the last
 * non-Free-Hit gameweek downwards until one validates; if none
 * does, this throws and the planner offers the manual baseline
 * only. When transfers are unavailable at runtime the caller must
 * not use this loader at all — manual fallback only (M5 scope).
 */
export async function loadFplBaseline(input: {
  teamId: number;
  targetGameweek: number;
  freeHitChipName: string;
  fetchImpl?: typeof fetch;
}): Promise<LoadedFplBaseline> {
  const fetchImpl = input.fetchImpl;
  const history = await fetchEntryHistory(input.teamId, fetchImpl);
  const freeHitGameweeks = freeHitGameweeksFromHistory(
    history.chips,
    input.freeHitChipName,
  );
  const transfers = await fetchEntryTransfers(input.teamId, fetchImpl);

  let sourceGameweek = lastNonFreeHitGameweek(
    input.targetGameweek,
    freeHitGameweeks,
  );
  while (sourceGameweek !== null) {
    try {
      const picks = await fetchEntryPicks(
        input.teamId,
        sourceGameweek,
        fetchImpl,
      );
      const result = buildFplBaseline({
        teamId: input.teamId,
        targetGameweek: input.targetGameweek,
        sourcePicks: picks.picks,
        transfers,
        freeHitGameweeks,
      });
      return { result, picks };
    } catch {
      sourceGameweek = lastNonFreeHitGameweek(
        sourceGameweek,
        freeHitGameweeks,
      );
    }
  }
  throw new Error('No readable picks gameweek for the FPL baseline');
}
