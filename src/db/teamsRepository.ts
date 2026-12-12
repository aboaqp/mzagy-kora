import { getDb, type PreferenceRecord, type TeamRecord } from './database';

export interface TeamsRepository {
  listTeams(): Promise<TeamRecord[]>;
  getTeam(teamId: number): Promise<TeamRecord | undefined>;
  addTeam(record: TeamRecord): Promise<void>;
  updateNickname(teamId: number, nickname: string | null): Promise<boolean>;
  removeTeam(teamId: number): Promise<void>;
}

export interface PreferencesRepository {
  getPreference(key: string): Promise<string | undefined>;
  setPreference(key: string, value: string): Promise<void>;
}

export const DATA_MODE_PREFERENCE_KEY = 'dataMode';

function nowIso(): string {
  return new Date().toISOString();
}

export function createDexieTeamsRepository(
  db = getDb(),
): TeamsRepository & PreferencesRepository {
  return {
    async listTeams(): Promise<TeamRecord[]> {
      const records = await db.teams.toArray();
      // Stable add order (createdAt ascending, then ID) so renaming a team
      // never reshuffles the list; updatedAt is still maintained per record.
      return records.sort((a, b) => {
        if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
        return a.teamId - b.teamId;
      });
    },
    async getTeam(teamId: number): Promise<TeamRecord | undefined> {
      return db.teams.get(teamId);
    },
    async addTeam(record: TeamRecord): Promise<void> {
      await db.teams.add(record);
    },
    async updateNickname(
      teamId: number,
      nickname: string | null,
    ): Promise<boolean> {
      const existing = await db.teams.get(teamId);
      if (!existing) return false;
      await db.teams.put({ ...existing, nickname, updatedAt: nowIso() });
      return true;
    },
    async removeTeam(teamId: number): Promise<void> {
      // Local-only delete: this repository never performs network requests.
      // M2 choice (reported, not in DECISIONS.md): removing a team also
      // removes its group memberships in the same transaction, so no
      // group ever references a team that is no longer saved. Groups
      // themselves and other teams' memberships are untouched.
      await db.transaction('rw', db.teams, db.groupTeams, async () => {
        await db.teams.delete(teamId);
        await db.groupTeams.where('teamId').equals(teamId).delete();
      });
    },
    async getPreference(key: string): Promise<string | undefined> {
      const record = await db.preferences.get(key);
      return record?.value;
    },
    async setPreference(key: string, value: string): Promise<void> {
      const existing: PreferenceRecord | undefined =
        await db.preferences.get(key);
      const timestamp = nowIso();
      const record: PreferenceRecord = existing
        ? { ...existing, value, updatedAt: timestamp }
        : { key, value, createdAt: timestamp, updatedAt: timestamp };
      await db.preferences.put(record);
    },
  };
}

let singleton: (TeamsRepository & PreferencesRepository) | null = null;

export function getRepository(): TeamsRepository & PreferencesRepository {
  if (!singleton) {
    singleton = createDexieTeamsRepository();
  }
  return singleton;
}
