import { describe, expect, it, vi } from 'vitest';
import { fetchBootstrapStatic, fetchEntry, ProxyRequestError } from './client';

function mockFetch(response: Response): typeof fetch {
  return vi.fn(async () => response) as unknown as typeof fetch;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('fetchEntry (proxy client)', () => {
  it('validates a 200 entry body with zod and returns it', async () => {
    const entry = await fetchEntry(
      5,
      mockFetch(
        jsonResponse({ id: 5, summary_overall_points: 1234, name: 'X' }),
      ),
    );
    expect(entry.id).toBe(5);
    // Verified field (owner probe-shapes 2026-12-12): required by schema.
    expect(entry.summary_overall_points).toBe(1234);
  });

  it('treats an entry missing summary_overall_points as unavailable_source', async () => {
    // The verified field is required: a body without it cannot be used
    // for aggregates and counts as missing for that team.
    await expect(
      fetchEntry(5, mockFetch(jsonResponse({ id: 5, name: 'X' }))),
    ).rejects.toMatchObject({ code: 'unavailable_source', status: 200 });
    await expect(
      fetchEntry(
        5,
        mockFetch(jsonResponse({ id: 5, summary_overall_points: '1234' })),
      ),
    ).rejects.toMatchObject({ code: 'unavailable_source', status: 200 });
  });

  it('maps a zod validation failure to unavailable_source without saving data', async () => {
    const promise = fetchEntry(5, mockFetch(jsonResponse({ wrong: true })));
    await expect(promise).rejects.toMatchObject({
      code: 'unavailable_source',
      status: 200,
      route: '/api/entry/5/',
    });
  });

  it('passes through proxy error codes from the {error} body', async () => {
    await expect(
      fetchEntry(5, mockFetch(jsonResponse({ error: 'not_found' }, 404))),
    ).rejects.toMatchObject({ code: 'not_found', status: 404 });
    await expect(
      fetchEntry(
        5,
        mockFetch(jsonResponse({ error: 'private_or_unavailable' }, 403)),
      ),
    ).rejects.toMatchObject({ code: 'private_or_unavailable', status: 403 });
  });

  it('falls back to status mapping when the error body is not JSON', async () => {
    const response = new Response('oops', { status: 502 });
    await expect(fetchEntry(5, mockFetch(response))).rejects.toMatchObject({
      code: 'unavailable_source',
    });
  });

  it('captures Retry-After on rate_limited', async () => {
    const response = new Response(JSON.stringify({ error: 'rate_limited' }), {
      status: 429,
      headers: { 'Content-Type': 'application/json', 'Retry-After': '17' },
    });
    const error = await fetchEntry(5, mockFetch(response)).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ProxyRequestError);
    expect((error as ProxyRequestError).code).toBe('rate_limited');
    expect((error as ProxyRequestError).retryAfterSeconds).toBe(17);
  });

  it('maps a network failure to unavailable_source', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError('down');
    }) as unknown as typeof fetch;
    await expect(fetchEntry(5, fetchImpl)).rejects.toMatchObject({
      code: 'unavailable_source',
    });
  });
});

describe('fetchBootstrapStatic (proxy client)', () => {
  const eventsFixture = [
    {
      id: 14,
      is_current: false,
      is_next: false,
      is_previous: true,
      finished: true,
      data_checked: true,
      name: 'Gameweek 14',
    },
    {
      id: 15,
      is_current: true,
      is_next: false,
      is_previous: false,
      finished: false,
      data_checked: false,
      name: 'Gameweek 15',
    },
  ];

  it('requests /api/bootstrap-static/ and returns validated events', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ events: eventsFixture, elements: [], game_settings: {} }),
    ) as unknown as typeof fetch;

    const result = await fetchBootstrapStatic(fetchImpl);

    expect(fetchImpl).toHaveBeenCalledWith(
      '/api/bootstrap-static/',
      expect.objectContaining({ method: 'GET' }),
    );
    expect(result.events).toHaveLength(2);
    expect(result.events?.[1]?.is_current).toBe(true);
  });

  it('rejects events missing any verified round-state boolean', async () => {
    const missingFlag = [
      {
        id: 15,
        is_current: true,
        is_next: false,
        is_previous: false,
        finished: false,
        // data_checked absent: round-state derivation must not guess.
      },
    ];
    await expect(
      fetchBootstrapStatic(mockFetch(jsonResponse({ events: missingFlag }))),
    ).rejects.toMatchObject({ code: 'unavailable_source', status: 200 });
  });

  it('passes through proxy error codes', async () => {
    await expect(
      fetchBootstrapStatic(
        mockFetch(jsonResponse({ error: 'rate_limited' }, 429)),
      ),
    ).rejects.toMatchObject({ code: 'rate_limited', status: 429 });
  });
});
