import { fetchEntry } from './client';
import { entrySchema, type Entry } from './schemas';

export type DataMode = 'real' | 'demo';

// Reserved demo range (M1 choice, not in DECISIONS.md): IDs from 900001 up
// are demo-only and are never sent to the real proxy. Demo data carries no
// real team names, player names, or real IDs.
export const DEMO_MIN_TEAM_ID = 900001;

export function isDemoTeamId(teamId: number): boolean {
  return teamId >= DEMO_MIN_TEAM_ID;
}

export function getDemoEntry(teamId: number): Entry {
  if (!isDemoTeamId(teamId)) {
    throw new Error('Demo entries require an ID in the reserved demo range');
  }
  return entrySchema.parse({
    id: teamId,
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
