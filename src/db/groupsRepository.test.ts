import { afterEach, describe, expect, it } from 'vitest';
import { MzagyKoraDb } from './database';
import { createDexieGroupsRepository, GroupRepositoryError } from './groupsRepository';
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

async function seedTeam(db: MzagyKoraDb, teamId: number, nickname: string | null = null): Promise<void> {
  await db.teams.add({
    teamId,
    nickname,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  });
}

function errorCode(error: unknown): string {
  return error instanceof GroupRepositoryError ? error.code : 'unknown';
}

describe('groups repository validation', () => {
  it('rejects empty names, names over 40 code points and duplicates after trim/case folding', async () => {
    const db = freshDb('mzagy-groups-validation');
    const repo = createDexieGroupsRepository(db);

    await expect(repo.createGroup('   ')).rejects.toMatchObject({ code: 'empty' });
    await expect(repo.createGroup('x'.repeat(41))).rejects.toMatchObject({
      code: 'too_long',
    });

    const created = await repo.createGroup('  Friends  ');
    expect(created.name).toBe('Friends');
    expect(created.id).toBeTypeOf('number');
    expect(created.createdAt).toBeTruthy();

    await expect(repo.createGroup('friends')).rejects.toMatchObject({
      code: 'duplicate',
    });
    await expect(repo.createGroup(' FRIENDS ')).rejects.toMatchObject({
      code: 'duplicate',
    });
    expect(await db.groups.count()).toBe(1);
    expect(errorCode(new GroupRepositoryError('duplicate'))).toBe('duplicate');
  });

  it('renames with the same validation and allows keeping the same name in another case', async () => {
    const db = freshDb('mzagy-groups-rename');
    const repo = createDexieGroupsRepository(db);
    const first = await repo.createGroup('Alpha');
    const second = await repo.createGroup('Beta');

    await expect(repo.renameGroup(second.id as number, ' alpha ')).rejects.toMatchObject({
      code: 'duplicate',
    });
    await expect(repo.renameGroup(second.id as number, 'y'.repeat(41))).rejects.toMatchObject({
      code: 'too_long',
    });
    await expect(repo.renameGroup(9999, 'Gamma')).rejects.toMatchObject({
      code: 'not_found',
    });

    const renamed = await repo.renameGroup(first.id as number, 'ALPHA');
    expect(renamed.name).toBe('ALPHA');
    expect(renamed.createdAt).toBe(first.createdAt);
    expect((await repo.getGroup(first.id as number))?.name).toBe('ALPHA');
  });
});

describe('many-to-many memberships', () => {
  it('places one team in two groups and removing one membership leaves the other', async () => {
    const db = freshDb('mzagy-groups-many-to-many');
    const repo = createDexieGroupsRepository(db);
    await seedTeam(db, 101, 'Shared');
    const groupA = await repo.createGroup('Group A');
    const groupB = await repo.createGroup('Group B');

    await repo.assignTeamToGroup(groupA.id as number, 101);
    await repo.assignTeamToGroup(groupB.id as number, 101);
    // Idempotent: assigning again neither duplicates nor errors.
    await repo.assignTeamToGroup(groupA.id as number, 101);

    expect(await repo.listTeamIdsInGroup(groupA.id as number)).toEqual([101]);
    expect(await repo.listTeamIdsInGroup(groupB.id as number)).toEqual([101]);
    expect(await db.groupTeams.count()).toBe(2);

    await repo.unassignTeamFromGroup(groupA.id as number, 101);

    expect(await repo.listTeamIdsInGroup(groupA.id as number)).toEqual([]);
    expect(await repo.listTeamIdsInGroup(groupB.id as number)).toEqual([101]);
    expect(await db.groupTeams.count()).toBe(1);
  });

  it('rejects assigning a missing team or to a missing group without writing', async () => {
    const db = freshDb('mzagy-groups-assign-missing');
    const repo = createDexieGroupsRepository(db);
    await seedTeam(db, 102);
    const group = await repo.createGroup('Solo');

    await expect(repo.assignTeamToGroup(group.id as number, 9999)).rejects.toMatchObject({
      code: 'not_found',
    });
    await expect(repo.assignTeamToGroup(9999, 102)).rejects.toMatchObject({
      code: 'not_found',
    });
    expect(await db.groupTeams.count()).toBe(0);
  });
});

describe('group delete and team removal effects', () => {
  it('deleting a group removes only its memberships and leaves every team (counts before/after)', async () => {
    const db = freshDb('mzagy-groups-delete');
    const repo = createDexieGroupsRepository(db);
    await seedTeam(db, 201, 'One');
    await seedTeam(db, 202, 'Two');
    await seedTeam(db, 203, 'Three');
    const doomed = await repo.createGroup('Doomed');
    const survivor = await repo.createGroup('Survivor');
    await repo.assignTeamToGroup(doomed.id as number, 201);
    await repo.assignTeamToGroup(doomed.id as number, 202);
    await repo.assignTeamToGroup(survivor.id as number, 202);
    await repo.assignTeamToGroup(survivor.id as number, 203);

    const teamsBefore = await db.teams.count();
    const membershipsBefore = await db.groupTeams.count();
    expect(teamsBefore).toBe(3);
    expect(membershipsBefore).toBe(4);

    await repo.deleteGroup(doomed.id as number);

    // Teams stay in the app: the teams table count is unchanged.
    expect(await db.teams.count()).toBe(teamsBefore);
    expect((await db.teams.toArray()).map((team) => team.teamId).sort()).toEqual([
      201, 202, 203,
    ]);
    // Only the deleted group's two memberships are gone.
    expect(await db.groupTeams.count()).toBe(2);
    expect(await repo.listTeamIdsInGroup(survivor.id as number)).toEqual([202, 203]);
    expect(await repo.getGroup(doomed.id as number)).toBeUndefined();
    expect((await repo.listGroups()).map((group) => group.name)).toEqual(['Survivor']);
  });

  it("removing a team removes its memberships and no other group's teams", async () => {
    const db = freshDb('mzagy-groups-team-removal');
    const repo = createDexieGroupsRepository(db);
    const teamsRepo = createDexieTeamsRepository(db);
    await seedTeam(db, 301, 'Leaving');
    await seedTeam(db, 302, 'Staying');
    const groupA = await repo.createGroup('Group A');
    const groupB = await repo.createGroup('Group B');
    await repo.assignTeamToGroup(groupA.id as number, 301);
    await repo.assignTeamToGroup(groupA.id as number, 302);
    await repo.assignTeamToGroup(groupB.id as number, 301);

    await teamsRepo.removeTeam(301);

    expect(await teamsRepo.getTeam(301)).toBeUndefined();
    expect(await db.teams.count()).toBe(1);
    expect(await repo.listTeamIdsInGroup(groupA.id as number)).toEqual([302]);
    expect(await repo.listTeamIdsInGroup(groupB.id as number)).toEqual([]);
    // Groups themselves survive a team removal.
    expect((await repo.listGroups()).map((group) => group.name)).toEqual([
      'Group A',
      'Group B',
    ]);
  });
});

describe('public leagues repository', () => {
  it('saves league IDs with a cached name, updates the name in place and removes', async () => {
    const db = freshDb('mzagy-public-leagues-repo');
    const repo = createDexieGroupsRepository(db);

    const saved = await repo.savePublicLeague(83, 'League Eighty Three');
    expect(saved).toEqual({
      leagueId: 83,
      name: 'League Eighty Three',
      createdAt: saved.createdAt,
      updatedAt: saved.updatedAt,
    });

    const updated = await repo.savePublicLeague(83, 'Renamed League');
    expect(updated.name).toBe('Renamed League');
    expect(updated.createdAt).toBe(saved.createdAt);
    expect(await db.publicLeagues.count()).toBe(1);

    // A null name on re-save keeps the cached name.
    const kept = await repo.savePublicLeague(83, null);
    expect(kept.name).toBe('Renamed League');

    expect((await repo.listPublicLeagues()).map((league) => league.leagueId)).toEqual([
      83,
    ]);

    await repo.removePublicLeague(83);
    expect(await repo.getPublicLeague(83)).toBeUndefined();
    expect(await db.publicLeagues.count()).toBe(0);
  });
});
