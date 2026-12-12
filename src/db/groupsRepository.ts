import { getDb, type GroupRecord, type GroupTeamRecord, type MzagyKoraDb, type PublicLeagueRecord } from './database';
import { groupNameKey, normalizeGroupName } from '../groups/groupName';

export type GroupRepositoryErrorCode = 'empty' | 'too_long' | 'duplicate' | 'not_found';

export class GroupRepositoryError extends Error {
  readonly code: GroupRepositoryErrorCode;

  constructor(code: GroupRepositoryErrorCode) {
    super(code);
    this.name = 'GroupRepositoryError';
    this.code = code;
  }
}

export interface GroupsRepository {
  listGroups(): Promise<GroupRecord[]>;
  getGroup(groupId: number): Promise<GroupRecord | undefined>;
  createGroup(rawName: string): Promise<GroupRecord>;
  renameGroup(groupId: number, rawName: string): Promise<GroupRecord>;
  deleteGroup(groupId: number): Promise<void>;
  listMemberships(): Promise<GroupTeamRecord[]>;
  listTeamIdsInGroup(groupId: number): Promise<number[]>;
  assignTeamToGroup(groupId: number, teamId: number): Promise<void>;
  unassignTeamFromGroup(groupId: number, teamId: number): Promise<void>;
}

export interface PublicLeaguesRepository {
  listPublicLeagues(): Promise<PublicLeagueRecord[]>;
  getPublicLeague(leagueId: number): Promise<PublicLeagueRecord | undefined>;
  savePublicLeague(leagueId: number, name: string | null): Promise<PublicLeagueRecord>;
  removePublicLeague(leagueId: number): Promise<void>;
}

export type GroupsAndPublicLeaguesRepository = GroupsRepository & PublicLeaguesRepository;

function nowIso(): string {
  return new Date().toISOString();
}

function sortGroups(records: GroupRecord[]): GroupRecord[] {
  return records.sort((a, b) => {
    if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
    return (a.id ?? 0) - (b.id ?? 0);
  });
}

function sortMemberships(records: GroupTeamRecord[]): GroupTeamRecord[] {
  return records.sort((a, b) => a.groupId - b.groupId || a.teamId - b.teamId);
}

// Local-only repository (D-18/D-19): every method here reads or writes
// IndexedDB only. Assign/unassign and group CRUD never call FPL.
export function createDexieGroupsRepository(
  db: MzagyKoraDb = getDb(),
): GroupsAndPublicLeaguesRepository {
  async function assertNameAvailable(name: string, excludeGroupId: number | null): Promise<void> {
    const key = groupNameKey(name);
    const groups = await db.groups.toArray();
    const duplicate = groups.some(
      (group) => group.id !== excludeGroupId && groupNameKey(group.name) === key,
    );
    if (duplicate) {
      throw new GroupRepositoryError('duplicate');
    }
  }

  return {
    async listGroups(): Promise<GroupRecord[]> {
      return sortGroups(await db.groups.toArray());
    },
    async getGroup(groupId: number): Promise<GroupRecord | undefined> {
      return db.groups.get(groupId);
    },
    async createGroup(rawName: string): Promise<GroupRecord> {
      const normalized = normalizeGroupName(rawName);
      if (!normalized.ok) {
        throw new GroupRepositoryError(normalized.error);
      }
      let created: GroupRecord | undefined;
      await db.transaction('rw', db.groups, async () => {
        await assertNameAvailable(normalized.value, null);
        const timestamp = nowIso();
        const record: GroupRecord = {
          name: normalized.value,
          createdAt: timestamp,
          updatedAt: timestamp,
        };
        const id = await db.groups.add(record);
        created = { ...record, id: Number(id) };
      });
      return created as GroupRecord;
    },
    async renameGroup(groupId: number, rawName: string): Promise<GroupRecord> {
      const normalized = normalizeGroupName(rawName);
      if (!normalized.ok) {
        throw new GroupRepositoryError(normalized.error);
      }
      let renamed: GroupRecord | undefined;
      await db.transaction('rw', db.groups, async () => {
        const existing = await db.groups.get(groupId);
        if (!existing) {
          throw new GroupRepositoryError('not_found');
        }
        await assertNameAvailable(normalized.value, groupId);
        renamed = {
          ...existing,
          name: normalized.value,
          updatedAt: nowIso(),
        };
        await db.groups.put(renamed);
      });
      return renamed as GroupRecord;
    },
    async deleteGroup(groupId: number): Promise<void> {
      // Deleting a group removes the group and its memberships only.
      // Teams are never deleted here (D-19); the UI confirmation says so.
      await db.transaction('rw', db.groups, db.groupTeams, async () => {
        const memberships = await db.groupTeams.toArray();
        const keys = memberships
          .filter((row) => row.groupId === groupId)
          .map((row): [number, number] => [row.groupId, row.teamId]);
        if (keys.length > 0) {
          await db.groupTeams.bulkDelete(keys);
        }
        await db.groups.delete(groupId);
      });
    },
    async listMemberships(): Promise<GroupTeamRecord[]> {
      return sortMemberships(await db.groupTeams.toArray());
    },
    async listTeamIdsInGroup(groupId: number): Promise<number[]> {
      const memberships = await db.groupTeams.toArray();
      return memberships
        .filter((row) => row.groupId === groupId)
        .map((row) => row.teamId)
        .sort((a, b) => a - b);
    },
    async assignTeamToGroup(groupId: number, teamId: number): Promise<void> {
      // Local write only: verifies the group and team exist locally and
      // never sends a request to FPL. Assigning twice is idempotent and
      // keeps the original membership timestamp.
      await db.transaction('rw', db.groups, db.teams, db.groupTeams, async () => {
        const group = await db.groups.get(groupId);
        if (!group) {
          throw new GroupRepositoryError('not_found');
        }
        const team = await db.teams.get(teamId);
        if (!team) {
          throw new GroupRepositoryError('not_found');
        }
        const existing = await db.groupTeams.get([groupId, teamId]);
        if (!existing) {
          await db.groupTeams.add({ groupId, teamId, createdAt: nowIso() });
        }
      });
    },
    async unassignTeamFromGroup(groupId: number, teamId: number): Promise<void> {
      await db.groupTeams.delete([groupId, teamId]);
    },
    async listPublicLeagues(): Promise<PublicLeagueRecord[]> {
      const records = await db.publicLeagues.toArray();
      return records.sort((a, b) => {
        if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
        return a.leagueId - b.leagueId;
      });
    },
    async getPublicLeague(leagueId: number): Promise<PublicLeagueRecord | undefined> {
      return db.publicLeagues.get(leagueId);
    },
    async savePublicLeague(
      leagueId: number,
      name: string | null,
    ): Promise<PublicLeagueRecord> {
      const existing = await db.publicLeagues.get(leagueId);
      const timestamp = nowIso();
      const record: PublicLeagueRecord = existing
        ? {
            ...existing,
            name: name ?? existing.name,
            updatedAt: timestamp,
          }
        : { leagueId, name, createdAt: timestamp, updatedAt: timestamp };
      await db.publicLeagues.put(record);
      return record;
    },
    async removePublicLeague(leagueId: number): Promise<void> {
      await db.publicLeagues.delete(leagueId);
    },
  };
}

let singleton: GroupsAndPublicLeaguesRepository | null = null;

export function getGroupsRepository(): GroupsAndPublicLeaguesRepository {
  if (!singleton) {
    singleton = createDexieGroupsRepository();
  }
  return singleton;
}
