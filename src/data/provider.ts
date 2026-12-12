import { fetchEntry } from './client';
import { entrySchema, type Entry } from './schemas';

export type DataMode = 'real' | 'demo';

// Reserved demo range near the parser's safe-int ceiling (2147483647):
// IDs from 2,000,000,000 up are demo-only and are never sent to the real
// proxy — real sequential FPL IDs (in the millions) can never reach it.
// Demo quick-adds use DEMO_MIN_TEAM_ID + 1 and + 2. Demo data carries no
// real team names, player names, or real IDs.
export const DEMO_MIN_TEAM_ID = 2_000_000_000;

export function isDemoTeamId(teamId: number): boolean {
  return teamId >= DEMO_MIN_TEAM_ID;
}

export function getDemoEntry(teamId: number): Entry {
  if (!isDemoTeamId(teamId)) {
    throw new Error('Demo entries require an ID in the reserved demo range');
  }
  return entrySchema.parse({
    id: teamId,
    summary_overall_points: 0,
    name: 'Demo team',
  });
}

export type EntryValidator = (teamId: number) => Promise<Entry>;

export function createEntryValidator(
  mode: DataMode,
  fetchImpl: typeof fetch = fetch,
): EntryValidator {
  if (mode === 'demo') {
    return async (teamId: number) => getDemoEntry(teamId);
  }
  return (teamId: number) => fetchEntry(teamId, fetchImpl);
}
