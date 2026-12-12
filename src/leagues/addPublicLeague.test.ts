import { afterEach, describe, expect, it } from 'vitest';
import { MzagyKoraDb } from '../db/database';
import { createDexieGroupsRepository } from '../db/groupsRepository';
import { addPublicLeague } from './addPublicLeague';

const openDbs: MzagyKoraDb[] = [];

function freshRepo(name: string) {
  const db = new MzagyKoraDb(name);
  openDbs.push(db);
  return createDexieGroupsRepository(db);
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

describe('addPublicLeague', () => {
  it('parses with the M1 parser (Arabic-Indic digits, trim) and saves with the cached league name', async () => {
    const repository = freshRepo('mzagy-add-league-ok');
    const result = await addPublicLeague(' ٨٣ ', {
      repository,
      fetchStandings: async (leagueId, page) => {
        expect(leagueId).toBe(83);
        expect(page).toBe(1);
        return { league: { id: 83, name: 'Cached League Name' } };
      },
    });

    expect(result.outcome).toBe('added');
    if (result.outcome === 'added') {
      expect(result.league.leagueId).toBe(83);
      expect(result.league.name).toBe('Cached League Name');
    }
    expect((await repository.getPublicLeague(83))?.name).toBe(
      'Cached League Name',
    );
  });

  it('applies no demo-range logic: a demo-range numeric ID is attempted as a league', async () => {
    const repository = freshRepo('mzagy-add-league-demo-range');
    let fetched: number | null = null;
    const result = await addPublicLeague('2000000001', {
      repository,
      fetchStandings: async (leagueId) => {
        fetched = leagueId;
        return { league: { id: leagueId, name: 'Range League' } };
      },
    });

    expect(fetched).toBe(2000000001);
    expect(result.outcome).toBe('added');
  });

  it('rejects duplicates locally without fetching again', async () => {
    const repository = freshRepo('mzagy-add-league-duplicate');
    let fetchCount = 0;
    const deps = {
      repository,
      fetchStandings: async (leagueId: number) => {
        fetchCount += 1;
        return { league: { id: leagueId, name: 'League' } };
      },
    };

    expect((await addPublicLeague('83', deps)).outcome).toBe('added');
    expect(await addPublicLeague('083', deps)).toEqual({ outcome: 'duplicate' });
    expect(fetchCount).toBe(1);
  });

  it('returns parse errors without fetching or saving', async () => {
    const repository = freshRepo('mzagy-add-league-parse');
    let fetched = false;
    const deps = {
      repository,
      fetchStandings: async (leagueId: number) => {
        fetched = true;
        return { league: { id: leagueId, name: 'League' } };
      },
    };

    expect(await addPublicLeague('  ', deps)).toEqual({
      outcome: 'parse_error',
      error: 'empty',
    });
    expect(await addPublicLeague('8.3', deps)).toEqual({
      outcome: 'parse_error',
      error: 'not_integer',
    });
    expect(await addPublicLeague('0', deps)).toEqual({
      outcome: 'parse_error',
      error: 'out_of_range',
    });
    expect(fetched).toBe(false);
    expect(await repository.listPublicLeagues()).toEqual([]);
  });

  it('saves nothing when the fetch fails or returns a different league', async () => {
    const repository = freshRepo('mzagy-add-league-fail');
    const failing = await addPublicLeague('83', {
      repository,
      fetchStandings: async () => {
        throw new Error('down');
      },
    });
    expect(failing).toEqual({
      outcome: 'proxy_error',
      code: 'unavailable_source',
    });

    const mismatched = await addPublicLeague('83', {
      repository,
      fetchStandings: async () => ({ league: { id: 84, name: 'Other' } }),
    });
    expect(mismatched).toEqual({
      outcome: 'proxy_error',
      code: 'unavailable_source',
    });
    expect(await repository.listPublicLeagues()).toEqual([]);
  });
});
