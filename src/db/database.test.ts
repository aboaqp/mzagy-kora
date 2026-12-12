import { afterEach, describe, expect, it } from 'vitest';
import { MzagyKoraDb } from './database';
import { createDexieTeamsRepository } from './teamsRepository';

const openDbs: MzagyKoraDb[] = [];

function freshDb(name: string): MzagyKoraDb {
  const db = new MzagyKoraDb(name);
  openDbs.push(db);
  return db;
}

afterEach(async () => {
  while (openDbs.length > 0) {
    const db = openDbs.pop();
    if (db) {
      db.close();
      await db.delete();
    }
  }
});

describe('Dexie v3 schema (M5, D-29)', () => {
  it('opens a fresh database named mzagy-kora at version 3', async () => {
    const db = freshDb('mzagy-kora');
    await db.open();
    expect(db.verno).toBe(3);
    expect(db.name).toBe('mzagy-kora');
  });

  it('keeps the v1/v2 stores unchanged and adds drafts (teamId + updatedAt indexes)', async () => {
    const db = freshDb('mzagy-kora-schema');
    await db.open();

    expect(db.tables.map((table) => table.name).sort()).toEqual([
      'drafts',
      'groupTeams',
      'groups',
      'preferences',
      'publicLeagues',
      'teams',
    ]);

    const draftsSchema = db.drafts.schema;
    expect(draftsSchema.primKey.keyPath).toBe('id');
    expect(draftsSchema.primKey.auto).toBe(true);
    expect(
      draftsSchema.indexes.map((index) => index.keyPath),
    ).toEqual(expect.arrayContaining(['teamId', 'updatedAt']));

    const teamsSchema = db.teams.schema;
    expect(teamsSchema.primKey.keyPath).toBe('teamId');
    expect(teamsSchema.primKey.auto).toBe(false);
    expect(
      teamsSchema.indexes.map((index) => index.keyPath),
    ).toContain('updatedAt');

    const preferencesSchema = db.preferences.schema;
    expect(preferencesSchema.primKey.keyPath).toBe('key');

    const groupsSchema = db.groups.schema;
    expect(groupsSchema.primKey.keyPath).toBe('id');
    expect(groupsSchema.primKey.auto).toBe(true);
    expect(
      groupsSchema.indexes.map((index) => index.keyPath),
    ).toContain('name');

    const groupTeamsSchema = db.groupTeams.schema;
    expect(groupTeamsSchema.primKey.keyPath).toEqual(['groupId', 'teamId']);
    expect(groupTeamsSchema.primKey.auto).toBe(false);
    expect(
      groupTeamsSchema.indexes.map((index) => index.keyPath),
    ).toEqual(expect.arrayContaining(['teamId']));

    const publicLeaguesSchema = db.publicLeagues.schema;
    expect(publicLeaguesSchema.primKey.keyPath).toBe('leagueId');
    expect(publicLeaguesSchema.primKey.auto).toBe(false);
  });
});

describe('teams repository CRUD (v1 teams store unchanged in v2)', () => {
  it('creates, reads, renames, lists and deletes teams keeping createdAt/updatedAt', async () => {
    const db = freshDb('mzagy-kora-crud');
    const repository = createDexieTeamsRepository(db);

    await repository.addTeam({
      teamId: 123,
      nickname: 'First',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
    await repository.addTeam({
      teamId: 456,
      nickname: null,
      createdAt: '2026-01-02T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
    });

    expect(await repository.getTeam(123)).toEqual({
      teamId: 123,
      nickname: 'First',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
    expect(await repository.getTeam(999)).toBeUndefined();
    expect((await repository.listTeams()).map((r) => r.teamId)).toEqual([
      123, 456,
    ]);

    const renamed = await repository.updateNickname(123, 'Renamed');
    expect(renamed).toBe(true);
    const afterRename = await repository.getTeam(123);
    expect(afterRename?.nickname).toBe('Renamed');
    expect(afterRename?.createdAt).toBe('2026-01-01T00:00:00.000Z');
    expect(afterRename?.updatedAt).not.toBe('2026-01-01T00:00:00.000Z');
    expect(Date.parse(afterRename?.updatedAt ?? '')).toBeGreaterThan(
      Date.parse('2026-01-01T00:00:00.000Z'),
    );

    expect(await repository.updateNickname(999, 'Ghost')).toBe(false);

    await repository.removeTeam(123);
    expect(await repository.getTeam(123)).toBeUndefined();
    expect((await repository.listTeams()).map((r) => r.teamId)).toEqual([456]);
  });

  it('stores preferences with createdAt/updatedAt and updates the value in place', async () => {
    const db = freshDb('mzagy-kora-prefs');
    const repository = createDexieTeamsRepository(db);

    expect(await repository.getPreference('dataMode')).toBeUndefined();
    await repository.setPreference('dataMode', 'demo');
    expect(await repository.getPreference('dataMode')).toBe('demo');

    await repository.setPreference('dataMode', 'real');
    expect(await repository.getPreference('dataMode')).toBe('real');
    const record = await db.preferences.get('dataMode');
    expect(record?.createdAt).toBeTruthy();
    expect(record?.updatedAt).toBeTruthy();
    expect(Number.isNaN(Date.parse(record?.createdAt ?? ''))).toBe(false);
  });
});
