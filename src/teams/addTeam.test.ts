import { describe, expect, it, vi } from 'vitest';
import { ProxyRequestError } from '../data/client';
import { createEntryValidator } from '../data/provider';
import type { TeamRecord } from '../db/database';
import type { TeamsRepository } from '../db/teamsRepository';
import { addTeam } from './addTeam';

class MemoryRepository implements TeamsRepository {
  readonly records = new Map<number, TeamRecord>();

  async listTeams(): Promise<TeamRecord[]> {
    return [...this.records.values()];
  }

  async getTeam(teamId: number): Promise<TeamRecord | undefined> {
    return this.records.get(teamId);
  }

  async addTeam(record: TeamRecord): Promise<void> {
    if (this.records.has(record.teamId)) {
      throw new Error('ConstraintError');
    }
    this.records.set(record.teamId, record);
  }

  async updateNickname(
    teamId: number,
    nickname: string | null,
  ): Promise<boolean> {
    const existing = this.records.get(teamId);
    if (!existing) return false;
    this.records.set(teamId, { ...existing, nickname });
    return true;
  }

  async removeTeam(teamId: number): Promise<void> {
    this.records.delete(teamId);
  }
}

const fixedNow = () => '2026-02-01T10:00:00.000Z';

describe('addTeam validation-before-save flow', () => {
  it('saves a validated real team with trimmed nickname and timestamps', async () => {
    const repository = new MemoryRepository();
    const validateEntry = vi.fn(async (teamId: number) => ({ id: teamId, summary_overall_points: 0 }));
    const result = await addTeam(' ١٢٣ ', '  My team  ', {
      repository,
      mode: 'real',
      validateEntry,
      now: fixedNow,
    });
    expect(result).toEqual({
      outcome: 'added',
      team: {
        teamId: 123,
        nickname: 'My team',
        createdAt: '2026-02-01T10:00:00.000Z',
        updatedAt: '2026-02-01T10:00:00.000Z',
      },
    });
    expect(repository.records.size).toBe(1);
    expect(validateEntry).toHaveBeenCalledTimes(1);
  });

  it('stores a blank nickname as null', async () => {
    const repository = new MemoryRepository();
    const result = await addTeam('7', '   ', {
      repository,
      mode: 'real',
      validateEntry: async (teamId) => ({ id: teamId, summary_overall_points: 0 }),
      now: fixedNow,
    });
    expect(result.outcome).toBe('added');
    if (result.outcome === 'added') expect(result.team.nickname).toBeNull();
  });

  it('rejects a duplicate ID explicitly, keeps exactly one record, and does not revalidate', async () => {
    const repository = new MemoryRepository();
    const validateEntry = vi.fn(async (teamId: number) => ({ id: teamId, summary_overall_points: 0 }));
    const deps = { repository, mode: 'real' as const, validateEntry, now: fixedNow };

    expect(await addTeam('123', 'One', deps)).toMatchObject({ outcome: 'added' });
    // Zero-padded spelling normalises to the same numeric ID.
    const second = await addTeam('000123', 'Two', deps);
    expect(second).toEqual({ outcome: 'duplicate' });
    expect(repository.records.size).toBe(1);
    expect(repository.records.get(123)?.nickname).toBe('One');
    expect(validateEntry).toHaveBeenCalledTimes(1);
  });

  it('writes nothing when the proxy returns not_found', async () => {
    const repository = new MemoryRepository();
    const result = await addTeam('404', '', {
      repository,
      mode: 'real',
      validateEntry: async () => {
        throw new ProxyRequestError('not_found', { status: 404 });
      },
      now: fixedNow,
    });
    expect(result).toEqual({ outcome: 'proxy_error', code: 'not_found' });
    expect(repository.records.size).toBe(0);
  });

  it.each([
    'private_or_unavailable',
    'rate_limited',
    'unavailable_source',
  ] as const)('writes nothing on %s', async (code) => {
    const repository = new MemoryRepository();
    const result = await addTeam('9', '', {
      repository,
      mode: 'real',
      validateEntry: async () => {
        throw new ProxyRequestError(code);
      },
      now: fixedNow,
    });
    expect(result).toEqual({ outcome: 'proxy_error', code });
    expect(repository.records.size).toBe(0);
  });

  it('stops before any network call on a parse error', async () => {
    const repository = new MemoryRepository();
    const validateEntry = vi.fn(async (teamId: number) => ({ id: teamId, summary_overall_points: 0 }));
    const result = await addTeam('12.5', '', {
      repository,
      mode: 'real',
      validateEntry,
      now: fixedNow,
    });
    expect(result).toEqual({ outcome: 'parse_error', error: 'not_integer' });
    expect(validateEntry).not.toHaveBeenCalled();
    expect(repository.records.size).toBe(0);
  });

  it('stops before any network call when the nickname is too long', async () => {
    const repository = new MemoryRepository();
    const validateEntry = vi.fn(async (teamId: number) => ({ id: teamId, summary_overall_points: 0 }));
    const result = await addTeam('12', 'x'.repeat(41), {
      repository,
      mode: 'real',
      validateEntry,
      now: fixedNow,
    });
    expect(result).toEqual({ outcome: 'nickname_too_long' });
    expect(validateEntry).not.toHaveBeenCalled();
    expect(repository.records.size).toBe(0);
  });

  it('treats an entry whose id does not match the request as unavailable and saves nothing', async () => {
    const repository = new MemoryRepository();
    const result = await addTeam('12', '', {
      repository,
      mode: 'real',
      validateEntry: async () => ({ id: 999, summary_overall_points: 0 }),
      now: fixedNow,
    });
    expect(result).toEqual({
      outcome: 'proxy_error',
      code: 'unavailable_source',
    });
    expect(repository.records.size).toBe(0);
  });

  it('in demo mode accepts only reserved IDs >= 2000000000 and never calls fetch', async () => {
    const repository = new MemoryRepository();
    const fetchSpy = vi.fn(async () => {
      throw new Error('fetch must not be called in demo mode');
    }) as unknown as typeof fetch;

    const wrongRange = await addTeam('123', '', {
      repository,
      mode: 'demo',
      validateEntry: createEntryValidator('demo', fetchSpy),
      now: fixedNow,
    });
    expect(wrongRange).toEqual({ outcome: 'demo_id_required' });
    expect(repository.records.size).toBe(0);

    const demo = await addTeam('2000000001', 'Demo one', {
      repository,
      mode: 'demo',
      validateEntry: createEntryValidator('demo', fetchSpy),
      now: fixedNow,
    });
    expect(demo.outcome).toBe('added');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('in real mode refuses reserved demo IDs without calling fetch', async () => {
    const repository = new MemoryRepository();
    const fetchSpy = vi.fn(async () => {
      throw new Error('fetch must not be called for demo-range IDs');
    }) as unknown as typeof fetch;
    const result = await addTeam('2000000001', '', {
      repository,
      mode: 'real',
      validateEntry: createEntryValidator('real', fetchSpy),
      now: fixedNow,
    });
    expect(result).toEqual({ outcome: 'real_mode_demo_id' });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(repository.records.size).toBe(0);
  });
});

describe('removeTeam (local only)', () => {
  it('deletes only the local record and sends no request', async () => {
    const repository = new MemoryRepository();
    repository.records.set(5, {
      teamId: 5,
      nickname: 'Local',
      createdAt: fixedNow(),
      updatedAt: fixedNow(),
    });
    const fetchSpy = vi.fn(async () => {
      throw new Error('remove must never call the network');
    });
    vi.stubGlobal('fetch', fetchSpy);
    try {
      await repository.removeTeam(5);
    } finally {
      vi.unstubAllGlobals();
    }
    expect(repository.records.has(5)).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
