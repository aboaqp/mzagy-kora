import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { MzagyKoraDb } from './database';

// D-29 upgrade test: a database created and seeded at schema v1 (the M1
// shape, reproduced exactly here) must upgrade to v2 with every team and
// preference record unchanged, and the new M2 tables present and empty.
describe('Dexie v1 -> v2 upgrade (D-29)', () => {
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
      expect(db.verno).toBe(2);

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

      // New M2 tables exist and start empty.
      expect(db.tables.map((table) => table.name).sort()).toEqual([
        'groupTeams',
        'groups',
        'preferences',
        'publicLeagues',
        'teams',
      ]);
      expect(await db.groups.count()).toBe(0);
      expect(await db.groupTeams.count()).toBe(0);
      expect(await db.publicLeagues.count()).toBe(0);
    } finally {
      db.close();
    }
  });
});
