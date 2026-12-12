import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { MzagyKoraDb } from './database';

// D-29 upgrade tests: a database created and seeded at schema v1 (the
// M1 shape, reproduced exactly here) must upgrade with every team and
// preference record unchanged, and the M2/M5 tables present and
// empty. A seeded v2 database (M2 shape) upgrades to v3 in the same
// way (M5): rows unchanged, drafts empty.
describe('Dexie v1 -> v3 upgrade (D-29)', () => {
  const dbNames: string[] = [];

  afterEach(async () => {
    while (dbNames.length > 0) {
      const name = dbNames.pop();
      if (name) {
        await Dexie.delete(name);
      }
    }
  });

  it('keeps seeded v1 teams and preferences unchanged and adds the M2 tables', async () => {
    const name = 'mzagy-kora-migration-v1-to-v2';
    dbNames.push(name);

    const v1 = new Dexie(name);
    v1.version(1).stores({
      teams: 'teamId, updatedAt',
      preferences: 'key, updatedAt',
    });
    await v1.open();
    expect(v1.verno).toBe(1);

    interface V1Team {
      teamId: number;
      nickname: string | null;
      createdAt: string;
      updatedAt: string;
    }
    const teamsTable = v1.table<V1Team>('teams');
    const preferencesTable = v1.table<{
      key: string;
      value: string;
      createdAt: string;
      updatedAt: string;
    }>('preferences');
    await teamsTable.add({
      teamId: 123,
      nickname: 'First',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
    await teamsTable.add({
      teamId: 456,
      nickname: null,
      createdAt: '2026-01-02T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
    });
    await preferencesTable.add({
      key: 'dataMode',
      value: 'demo',
      createdAt: '2026-01-03T00:00:00.000Z',
      updatedAt: '2026-01-03T00:00:00.000Z',
    });
    v1.close();

    const db = new MzagyKoraDb(name);
    await db.open();
    try {
      expect(db.verno).toBe(3);

      // Teams and preferences are byte-for-byte the seeded v1 records.
      expect(await db.teams.toArray()).toEqual([
        {
          teamId: 123,
          nickname: 'First',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
        {
          teamId: 456,
          nickname: null,
          createdAt: '2026-01-02T00:00:00.000Z',
          updatedAt: '2026-01-02T00:00:00.000Z',
        },
      ]);
      expect(await db.preferences.get('dataMode')).toEqual({
        key: 'dataMode',
        value: 'demo',
        createdAt: '2026-01-03T00:00:00.000Z',
        updatedAt: '2026-01-03T00:00:00.000Z',
      });

      // New M2/M5 tables exist and start empty.
      expect(db.tables.map((table) => table.name).sort()).toEqual([
        'drafts',
        'groupTeams',
        'groups',
        'preferences',
        'publicLeagues',
        'teams',
      ]);
      expect(await db.groups.count()).toBe(0);
      expect(await db.groupTeams.count()).toBe(0);
      expect(await db.publicLeagues.count()).toBe(0);
      expect(await db.drafts.count()).toBe(0);
    } finally {
      db.close();
    }
  });

  it('seeded v2 (teams, groups, memberships, leagues) upgrades to v3 unchanged with drafts empty', async () => {
    const name = 'mzagy-kora-migration-v2-to-v3';
    dbNames.push(name);

    const v2 = new Dexie(name);
    v2.version(1).stores({
      teams: 'teamId, updatedAt',
      preferences: 'key, updatedAt',
    });
    v2.version(2).stores({
      teams: 'teamId, updatedAt',
      preferences: 'key, updatedAt',
      groups: '++id, name, updatedAt',
      groupTeams: '[groupId+teamId], teamId',
      publicLeagues: 'leagueId, updatedAt',
    });
    await v2.open();
    expect(v2.verno).toBe(2);

    const groupId = await v2.table('groups').add({
      name: 'Seeded group',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
    await v2.table('teams').add({
      teamId: 77,
      nickname: 'Seeded',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
    await v2.table('groupTeams').add({
      groupId: Number(groupId),
      teamId: 77,
      createdAt: '2026-01-01T00:00:00.000Z',
    });
    await v2.table('publicLeagues').add({
      leagueId: 83,
      name: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
    v2.close();

    const db = new MzagyKoraDb(name);
    await db.open();
    try {
      expect(db.verno).toBe(3);
      // Every seeded v2 row is unchanged.
      expect(await db.teams.toArray()).toEqual([
        {
          teamId: 77,
          nickname: 'Seeded',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ]);
      expect(await db.groups.toArray()).toEqual([
        {
          id: Number(groupId),
          name: 'Seeded group',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ]);
      expect(await db.groupTeams.toArray()).toEqual([
        {
          groupId: Number(groupId),
          teamId: 77,
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ]);
      expect(await db.publicLeagues.toArray()).toEqual([
        {
          leagueId: 83,
          name: null,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ]);
      // The only v3 change: drafts exists and is empty.
      expect(await db.drafts.count()).toBe(0);
    } finally {
      db.close();
    }
  });
});
