import { afterEach, describe, expect, it } from 'vitest';
import type { DraftRecord } from './database';
import { MzagyKoraDb } from './database';
import {
  createDexieDraftsRepository,
  DraftRepositoryError,
} from './draftsRepository';
import { createDexieGroupsRepository } from './groupsRepository';
import { createDexieTeamsRepository } from './teamsRepository';

// TEST FIXTURE. Not 2026/27 values. Player/team ids and rule
// provenance strings below are invented test data.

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

function manualDraft(name: string): Parameters<
  ReturnType<typeof createDexieDraftsRepository>['createDraft']
>[0] {
  return {
    name,
    teamId: null,
    baseline: {
      kind: 'manual',
      playerIds: [1, 2, 3],
      captainId: null,
      viceCaptainId: null,
      benchIds: [],
    },
    changes: [],
    rulesVersion: '2099/00',
    rulesSha256: 'fixture-hash',
  };
}

describe('drafts repository (Dexie v3, local only)', () => {
  it('creates, reads, renames, replaces changes and lists drafts with timestamps', async () => {
    const db = freshDb('mzagy-kora-drafts-crud');
    const repository = createDexieDraftsRepository(db);

    const created = await repository.createDraft(manualDraft('  First draft  '));
    expect(created.id).toBeTypeOf('number');
    expect(created.name).toBe('First draft');
    expect(created.baseline.kind).toBe('manual');
    expect(created.rulesVersion).toBe('2099/00');
    expect(created.rulesSha256).toBe('fixture-hash');
    expect(Number.isNaN(Date.parse(created.createdAt))).toBe(false);
    expect(created.updatedAt).toBe(created.createdAt);

    const second = await repository.createDraft({
      ...manualDraft('Second'),
      teamId: 42,
      baseline: {
        kind: 'fpl',
        teamId: 42,
        gameweek: 6,
        sourceGameweek: 4,
        playerIds: [1, 2, 3],
        captainId: 1,
        viceCaptainId: 2,
        benchIds: [3],
      },
    });

    expect((await repository.listDrafts()).map((draft) => draft.name)).toEqual([
      'First draft',
      'Second',
    ]);
    expect(await repository.getDraft(second.id as number)).toEqual(
      expect.objectContaining({ teamId: 42, name: 'Second' }),
    );
    expect(await repository.getDraft(9999)).toBeUndefined();

    const renamed = await repository.renameDraft(
      created.id as number,
      'Renamed draft',
    );
    expect(renamed.name).toBe('Renamed draft');
    expect(renamed.createdAt).toBe(created.createdAt);

    const changed = await repository.replaceChanges(created.id as number, [
      { type: 'transfer', elementIn: 99, elementOut: 1 },
      { type: 'chip', name: 'Fixture Chip A', gameweek: 6 },
    ]);
    expect(changed.changes).toHaveLength(2);
    expect(
      Date.parse(changed.updatedAt),
    ).toBeGreaterThanOrEqual(Date.parse(changed.createdAt));

    await expect(repository.renameDraft(9999, 'Ghost')).rejects.toMatchObject({
      code: 'not_found',
    });
  });

  it('enforces the 1-40 code point name rule (astral characters count once)', async () => {
    const db = freshDb('mzagy-kora-drafts-name');
    const repository = createDexieDraftsRepository(db);

    await expect(repository.createDraft(manualDraft('   '))).rejects.toBeInstanceOf(
      DraftRepositoryError,
    );
    await expect(repository.createDraft(manualDraft('   '))).rejects.toMatchObject({
      code: 'empty',
    });
    await expect(
      repository.createDraft(manualDraft('x'.repeat(41))),
    ).rejects.toMatchObject({ code: 'too_long' });
    // 40 astral code points pass; 41 do not (code points, not UTF-16 units).
    const ok = await repository.createDraft(manualDraft('😀'.repeat(40)));
    expect(ok.name).toBe('😀'.repeat(40));
    await expect(
      repository.createDraft(manualDraft('😀'.repeat(41))),
    ).rejects.toMatchObject({ code: 'too_long' });
    expect(await repository.listDrafts()).toHaveLength(1);
  });

  it('rejects a malformed FPL baseline instead of storing it', async () => {
    const db = freshDb('mzagy-kora-drafts-baseline');
    const repository = createDexieDraftsRepository(db);
    await expect(
      repository.createDraft({
        ...manualDraft('Bad'),
        baseline: {
          kind: 'fpl',
          teamId: 0,
          gameweek: 6,
          sourceGameweek: 4,
          playerIds: [1],
          captainId: null,
          viceCaptainId: null,
          benchIds: [],
        },
      }),
    ).rejects.toMatchObject({ code: 'invalid_baseline' });
    expect(await repository.listDrafts()).toHaveLength(0);
  });

  it('delete removes only that draft; teams and groups are unchanged', async () => {
    const db = freshDb('mzagy-kora-drafts-delete');
    const teams = createDexieTeamsRepository(db);
    const groups = createDexieGroupsRepository(db);
    const drafts = createDexieDraftsRepository(db);

    await teams.addTeam({
      teamId: 123,
      nickname: 'Kept team',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
    const group = await groups.createGroup('Kept group');
    await groups.assignTeamToGroup(group.id as number, 123);

    const kept = await drafts.createDraft(manualDraft('Kept draft'));
    const removed = await drafts.createDraft(manualDraft('Removed draft'));

    const teamsBefore = await teams.listTeams();
    const groupsBefore = await groups.listGroups();
    const membershipsBefore = await groups.listMemberships();

    await drafts.deleteDraft(removed.id as number);

    // Only the one draft is gone. No repository method here makes a
    // network request (the module has no fetch surface at all).
    expect((await drafts.listDrafts()).map((draft) => draft.id)).toEqual([
      kept.id,
    ]);
    expect(await teams.listTeams()).toEqual(teamsBefore);
    expect(await groups.listGroups()).toEqual(groupsBefore);
    expect(await groups.listMemberships()).toEqual(membershipsBefore);
    const record: DraftRecord | undefined = await drafts.getDraft(
      removed.id as number,
    );
    expect(record).toBeUndefined();
  });
});
