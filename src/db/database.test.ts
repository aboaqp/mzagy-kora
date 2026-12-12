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

describe('Dexie v1 schema', () => {
  it('opens a fresh database named mzagy-kora at version 1 (version 1 has no earlier version to upgrade from)', async () => {
    const db = freshDb('mzagy-kora');
    await db.open();
    expect(db.verno).toBe(1);
    expect(db.name).toBe('mzagy-kora');
  });

  it('has a teams table keyed by teamId with an updatedAt index and a preferences table keyed by key', async () => {
    const db = freshDb('mzagy-kora-schema');
    await db.open();

    expect(db.tables.map((table) => table.name).sort()).toEqual([
      'preferences',
      'teams',
    ]);

    const teamsSchema = db.teams.schema;
    expect(teamsSchema.primKey.keyPath).toBe('teamId');
    expect(teamsSchema.primKey.auto).toBe(false);
    expect(
      teamsSchema.indexes.map((index) => index.keyPath),
    ).toContain('updatedAt');

    const preferencesSchema = db.preferences.schema;
    expect(preferencesSchema.primKey.keyPath).toBe('key');
  });
});

describe('teams repository CRUD against Dexie v1', () => {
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
