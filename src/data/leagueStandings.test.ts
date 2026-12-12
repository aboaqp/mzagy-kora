import { describe, expect, it, vi } from 'vitest';
import { fetchLeagueStandings, ProxyRequestError } from './client';
import { leagueStandingsSchema } from './schemas';

// Fixture built from the VERIFIED D-34 recorded shape only (owner-run
// probe v2, league 83, pages 1-5, 2026-12-12, structure-only output).
// Values here are invented test data in that shape, not probe values.
function standingsFixture(page: number, hasNext: boolean) {
  return {
    last_updated_data: '2026-12-12T00:00:00Z',
    league: {
      admin_entry: null,
      closed: false,
      code_privacy: 'p',
      created: '2026-01-01T00:00:00Z',
      cup_league: null,
      has_cup: false,
      id: 83,
      league_type: 'x',
      max_entries: null,
      name: 'Test League',
      rank: null,
      scoring: 'classic',
      start_event: 1,
    },
    new_entries: { has_next: false, page: 1, results: [] },
    standings: {
      has_next: hasNext,
      page,
      results: [
        {
          club_badge_src: null,
          entry: 11,
          entry_name: 'Team Eleven',
          event_total: 55,
          last_rank: 2,
          player_name: 'Manager Eleven',
          rank: 1,
          rank_sort: 1,
          total: 550,
        },
        {
          club_badge_src: 'https://example.invalid/badge.png',
          entry: 12,
          entry_name: 'Team Twelve',
          event_total: 44,
          last_rank: 1,
          player_name: 'Manager Twelve',
          rank: 2,
          rank_sort: 2,
          total: 540,
        },
      ],
      // total_pages is ABSENT in the verified shape; the fixture
      // deliberately omits it and parsing/paging must not expect it.
    },
  };
}

describe('leagueStandingsSchema (verified D-34 shape)', () => {
  it('parses league 83-style pages with null league fields and both club_badge_src variants', () => {
    const parsed = leagueStandingsSchema.parse(standingsFixture(5, true));
    expect(parsed.league.id).toBe(83);
    expect(parsed.league.admin_entry).toBeNull();
    expect(parsed.league.cup_league).toBeNull();
    expect(parsed.league.max_entries).toBeNull();
    expect(parsed.league.rank).toBeNull();
    expect(parsed.standings.page).toBe(5);
    expect(parsed.standings.has_next).toBe(true);
    expect(parsed.standings.results).toHaveLength(2);
    expect(parsed.standings.results[0]?.club_badge_src).toBeNull();
    expect(parsed.standings.results[1]?.club_badge_src).toBe(
      'https://example.invalid/badge.png',
    );
    expect(parsed.standings.results[0]?.total).toBe(550);
  });

  it('tolerates non-null values for the nullable-optional league fields', () => {
    const fixture = standingsFixture(1, false) as unknown as {
      league: Record<string, unknown>;
    };
    fixture.league.admin_entry = 42;
    fixture.league.max_entries = 100;
    fixture.league.rank = 7;
    fixture.league.cup_league = 3;
    const parsed = leagueStandingsSchema.parse(fixture);
    expect(parsed.league.admin_entry).toBe(42);
    expect(parsed.league.max_entries).toBe(100);
    expect(parsed.league.rank).toBe(7);
    expect(parsed.league.cup_league).toBe(3);
  });

  it('rejects entries missing verified keys or with wrong types', () => {
    const missing = standingsFixture(1, false) as unknown as {
      standings: { results: Record<string, unknown>[] };
    };
    delete missing.standings.results[0]?.entry_name;
    expect(leagueStandingsSchema.safeParse(missing).success).toBe(false);

    const wrongType = standingsFixture(1, false);
    (wrongType.standings.results[0] as unknown as Record<string, unknown>).total =
      '550';
    expect(leagueStandingsSchema.safeParse(wrongType).success).toBe(false);

    const wrongBadge = standingsFixture(1, false);
    (
      wrongBadge.standings.results[0] as unknown as Record<string, unknown>
    ).club_badge_src = 42;
    expect(leagueStandingsSchema.safeParse(wrongBadge).success).toBe(false);
  });
});

describe('fetchLeagueStandings (proxy client)', () => {
  it('requests only page_standings and returns the parsed standings', async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(JSON.stringify(standingsFixture(3, true)), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    ) as unknown as typeof fetch;

    const result = await fetchLeagueStandings(83, 3, fetchImpl);

    expect(fetchImpl).toHaveBeenCalledWith(
      '/api/leagues-classic/83/standings/?page_standings=3',
      expect.objectContaining({ method: 'GET' }),
    );
    expect(result.standings.page).toBe(3);
    expect(result.standings.has_next).toBe(true);
    expect(result.league.name).toBe('Test League');
  });

  it('maps a schema failure to unavailable_source without leaking the body', async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(JSON.stringify({ wrong: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    ) as unknown as typeof fetch;

    const error = await fetchLeagueStandings(83, 1, fetchImpl).catch(
      (caught: unknown) => caught,
    );
    expect(error).toBeInstanceOf(ProxyRequestError);
    expect(error).toMatchObject({
      code: 'unavailable_source',
      route: '/api/leagues-classic/83/standings/?page_standings=1',
    });
  });

  it('passes through proxy error codes', async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(JSON.stringify({ error: 'not_found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      }),
    ) as unknown as typeof fetch;

    await expect(fetchLeagueStandings(83, 6, fetchImpl)).rejects.toMatchObject({
      code: 'not_found',
    });
  });
});
