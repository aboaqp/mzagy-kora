import { describe, expect, it, vi } from 'vitest';
import {
  createProxyHandler,
  USER_AGENT,
  type CacheLike,
} from '../../functions/api/[[path]]';

const BASE = 'https://mzagy-kora.pages.dev';

function fakeRequest(
  url: string,
  init: { method?: string; headers?: Record<string, string> } = {},
): Request {
  // Raw request-like object: handler logic (traversal rejection on the raw
  // string) is what is under test, so the URL is not pre-normalised.
  return {
    url,
    method: init.method ?? 'GET',
    headers: new Headers(init.headers ?? {}),
  } as unknown as Request;
}

function jsonResponse(
  body: unknown,
  init: { status?: number; headers?: Record<string, string> } = {},
): Response {
  return new Response(JSON.stringify(body), {
    status: init.status ?? 200,
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });
}

interface FetchCall {
  url: string;
  init: RequestInit;
}

function recordingFetch(
  respond: (call: FetchCall, index: number) => Response | Promise<Response>,
) {
  const calls: FetchCall[] = [];
  const fetchImpl = vi.fn(async (input: unknown, init?: RequestInit) => {
    const call: FetchCall = {
      url: String(input),
      init: (init ?? {}) as RequestInit,
    };
    calls.push(call);
    return respond(call, calls.length - 1);
  });
  return { calls, fetchImpl: fetchImpl as unknown as typeof fetch };
}

const noSleep = async (): Promise<void> => {};

class MapCache implements CacheLike {
  private readonly entries = new Map<
    string,
    { response: Response; expiresAt: number }
  >();

  constructor(private readonly now: () => number) {}

  async match(key: string): Promise<Response | undefined> {
    const hit = this.entries.get(key);
    if (!hit) return undefined;
    if (this.now() >= hit.expiresAt) {
      this.entries.delete(key);
      return undefined;
    }
    return hit.response.clone();
  }

  async put(key: string, response: Response): Promise<void> {
    const control = response.headers.get('Cache-Control') ?? '';
    const matched = /s-maxage=([0-9]+)/.exec(control);
    const ttlSeconds = matched ? Number(matched[1]) : 0;
    this.entries.set(key, {
      response,
      expiresAt: this.now() + ttlSeconds * 1000,
    });
  }

  get size(): number {
    return this.entries.size;
  }
}

describe('proxy allowlist', () => {
  it.each([
    ['bootstrap-static/', 'bootstrap-static/', 3600],
    ['entry/123/', 'entry/123/', 900],
    ['entry/123/history/', 'entry/123/history/', 900],
    ['entry/123/event/14/picks/', 'entry/123/event/14/picks/', 900],
    ['entry/123/transfers/', 'entry/123/transfers/', 900],
    ['event/14/live/', 'event/14/live/', 60],
    ['fixtures/', 'fixtures/', 3600],
    ['fixtures/?event=14', 'fixtures/?event=14', 3600],
    ['leagues-classic/83/standings/', 'leagues-classic/83/standings/', 900],
    [
      'leagues-classic/83/standings/?page_standings=3',
      'leagues-classic/83/standings/?page_standings=3',
      900,
    ],
  ])('reaches the mocked upstream for %s', async (path, upstream, ttl) => {
    const { calls, fetchImpl } = recordingFetch(() => jsonResponse({ ok: true }));
    const handler = createProxyHandler({ fetchImpl, cache: null, sleep: noSleep });

    const response = await handler(fakeRequest(`${BASE}/api/${path}`));

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('application/json');
    expect(response.headers.get('Cache-Control')).toBe(
      `public, s-maxage=${ttl}`,
    );
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      `https://fantasy.premierleague.com/api/${upstream}`,
    );
    await expect(response.json()).resolves.toEqual({ ok: true });
  });

  it.each([
    'dream-team/14/',
    'entry/abc/',
    'entry/0/',
    'entry/2147483648/',
    'entry/123/event/39/picks/',
    'entry/123/event/0/picks/',
    'event/39/live/',
    'event/abc/live/',
    'bootstrap-static',
    'entry/123/extra/',
    'entry/123/history/extra/',
    'unknown/',
    '',
  ])('returns 404 not_found with no upstream request for %s', async (path) => {
    const { calls, fetchImpl } = recordingFetch(() => jsonResponse({ ok: true }));
    const handler = createProxyHandler({ fetchImpl, cache: null, sleep: noSleep });

    const response = await handler(fakeRequest(`${BASE}/api/${path}`));

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({ error: 'not_found' });
    expect(calls).toHaveLength(0);
  });

  it('rejects invalid fixtures queries and queries on other routes', async () => {
    const { calls, fetchImpl } = recordingFetch(() => jsonResponse({ ok: true }));
    const handler = createProxyHandler({ fetchImpl, cache: null, sleep: noSleep });

    for (const url of [
      `${BASE}/api/fixtures/?event=39`,
      `${BASE}/api/fixtures/?event=abc`,
      `${BASE}/api/fixtures/?event=1&event=2`,
      `${BASE}/api/fixtures/?foo=1`,
      `${BASE}/api/entry/123/?event=14`,
      `${BASE}/api/bootstrap-static/?event=14`,
    ]) {
      const response = await handler(fakeRequest(url));
      expect(response.status, url).toBe(404);
    }
    expect(calls).toHaveLength(0);
  });

  it.each([
    `${BASE}/api/entry/../bootstrap-static/`,
    `${BASE}/api/entry/%2e%2e/bootstrap-static/`,
    `${BASE}/api//entry/123/`,
    `${BASE}/api/entry\\123\\`,
    `${BASE}/api/entry/%31%32%33/`,
    `${BASE}/api/entry/123/%2e%2e/`,
  ])('rejects traversal variant %s before matching', async (url) => {
    const { calls, fetchImpl } = recordingFetch(() => jsonResponse({ ok: true }));
    const handler = createProxyHandler({ fetchImpl, cache: null, sleep: noSleep });

    const response = await handler(fakeRequest(url));

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({ error: 'not_found' });
    expect(calls).toHaveLength(0);
  });
});

describe('proxy leagues-classic standings route (D-34, TTL 900)', () => {
  it.each([1, 2, 3, 4, 5])(
    'forwards page_standings=%s upstream with TTL 900',
    async (page) => {
      const { calls, fetchImpl } = recordingFetch(() =>
        jsonResponse({ ok: true }),
      );
      const handler = createProxyHandler({
        fetchImpl,
        cache: null,
        sleep: noSleep,
      });

      const response = await handler(
        fakeRequest(
          `${BASE}/api/leagues-classic/83/standings/?page_standings=${page}`,
        ),
      );

      expect(response.status).toBe(200);
      expect(response.headers.get('Cache-Control')).toBe('public, s-maxage=900');
      expect(calls).toHaveLength(1);
      expect(calls[0]?.url).toBe(
        `https://fantasy.premierleague.com/api/leagues-classic/83/standings/?page_standings=${page}`,
      );
    },
  );

  it.each(['0', '6', '39', 'abc', '1.5', '-1', '', '2147483648'])(
    'returns 404 not_found for out-of-range page_standings=%s with no upstream request',
    async (page) => {
      const { calls, fetchImpl } = recordingFetch(() =>
        jsonResponse({ ok: true }),
      );
      const handler = createProxyHandler({
        fetchImpl,
        cache: null,
        sleep: noSleep,
      });

      const response = await handler(
        fakeRequest(
          `${BASE}/api/leagues-classic/83/standings/?page_standings=${page}`,
        ),
      );

      expect(response.status).toBe(404);
      await expect(response.json()).resolves.toEqual({ error: 'not_found' });
      expect(calls).toHaveLength(0);
    },
  );

  it('returns 404 for page 0 and page 6 explicitly (D-34 cap 1..5)', async () => {
    const { calls, fetchImpl } = recordingFetch(() => jsonResponse({ ok: true }));
    const handler = createProxyHandler({ fetchImpl, cache: null, sleep: noSleep });
    for (const page of [0, 6]) {
      const response = await handler(
        fakeRequest(
          `${BASE}/api/leagues-classic/83/standings/?page_standings=${page}`,
        ),
      );
      expect(response.status).toBe(404);
    }
    expect(calls).toHaveLength(0);
  });

  it('drops every extra query parameter before the upstream call', async () => {
    const { calls, fetchImpl } = recordingFetch(() => jsonResponse({ ok: true }));
    const handler = createProxyHandler({ fetchImpl, cache: null, sleep: noSleep });

    const withExtras = await handler(
      fakeRequest(
        `${BASE}/api/leagues-classic/83/standings/?page_standings=2&foo=bar&event=3&league=9`,
      ),
    );
    expect(withExtras.status).toBe(200);
    expect(calls[0]?.url).toBe(
      'https://fantasy.premierleague.com/api/leagues-classic/83/standings/?page_standings=2',
    );

    const onlyExtras = await handler(
      fakeRequest(`${BASE}/api/leagues-classic/83/standings/?foo=bar`),
    );
    expect(onlyExtras.status).toBe(200);
    expect(calls[1]?.url).toBe(
      'https://fantasy.premierleague.com/api/leagues-classic/83/standings/',
    );
  });

  it('uses the first page_standings value when the parameter is repeated', async () => {
    const { calls, fetchImpl } = recordingFetch(() => jsonResponse({ ok: true }));
    const handler = createProxyHandler({ fetchImpl, cache: null, sleep: noSleep });

    const response = await handler(
      fakeRequest(
        `${BASE}/api/leagues-classic/83/standings/?page_standings=2&page_standings=5`,
      ),
    );

    expect(response.status).toBe(200);
    expect(calls[0]?.url).toBe(
      'https://fantasy.premierleague.com/api/leagues-classic/83/standings/?page_standings=2',
    );
  });

  it('normalises a leading-zero page and league id like other id segments', async () => {
    const { calls, fetchImpl } = recordingFetch(() => jsonResponse({ ok: true }));
    const handler = createProxyHandler({ fetchImpl, cache: null, sleep: noSleep });

    const response = await handler(
      fakeRequest(
        `${BASE}/api/leagues-classic/0083/standings/?page_standings=01`,
      ),
    );

    expect(response.status).toBe(200);
    expect(calls[0]?.url).toBe(
      'https://fantasy.premierleague.com/api/leagues-classic/83/standings/?page_standings=1',
    );
  });

  it.each([
    'leagues-classic/0/standings/',
    'leagues-classic/abc/standings/',
    'leagues-classic/2147483648/standings/',
    'leagues-classic/83/',
    'leagues-classic/83/standings/extra/',
    'leagues-classic/83/other/',
  ])('returns 404 with no upstream request for %s', async (path) => {
    const { calls, fetchImpl } = recordingFetch(() => jsonResponse({ ok: true }));
    const handler = createProxyHandler({ fetchImpl, cache: null, sleep: noSleep });

    const response = await handler(fakeRequest(`${BASE}/api/${path}`));

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({ error: 'not_found' });
    expect(calls).toHaveLength(0);
  });

  it.each([
    `${BASE}/api/leagues-classic/../entry/1/`,
    `${BASE}/api/leagues-classic/%2e%2e/entry/1/`,
    `${BASE}/api//leagues-classic/83/standings/`,
    `${BASE}/api/leagues-classic/83/%2e%2e/standings/`,
    `${BASE}/api/leagues-classic\\83\\standings\\`,
  ])('rejects traversal variant %s before matching', async (url) => {
    const { calls, fetchImpl } = recordingFetch(() => jsonResponse({ ok: true }));
    const handler = createProxyHandler({ fetchImpl, cache: null, sleep: noSleep });

    const response = await handler(fakeRequest(url));

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({ error: 'not_found' });
    expect(calls).toHaveLength(0);
  });
});

describe('proxy gameweek routes (M3 TTLs)', () => {
  it.each([
    ['entry/123/event/14/picks/', 900],
    ['event/14/live/', 60],
    ['entry/123/history/', 900],
  ])('%s uses TTL %s seconds', async (path, ttl) => {
    const { calls, fetchImpl } = recordingFetch(() => jsonResponse({ ok: true }));
    const handler = createProxyHandler({ fetchImpl, cache: null, sleep: noSleep });

    const response = await handler(fakeRequest(`${BASE}/api/${path}`));

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe(
      `public, s-maxage=${ttl}`,
    );
    expect(calls[0]?.url).toBe(
      `https://fantasy.premierleague.com/api/${path}`,
    );
  });

  it.each([
    `${BASE}/api/entry/123/event/14/picks/extra/`,
    `${BASE}/api/entry/123/event/39/picks/`,
    `${BASE}/api/event/0/live/`,
    `${BASE}/api/event/14/live/extra/`,
    `${BASE}/api/entry/123/history/../event/14/picks/`,
    `${BASE}/api/entry/%2e%2e/event/14/picks/`,
    `${BASE}/api//event/14/live/`,
    `${BASE}/api/event\\14\\live\\`,
  ])('returns 404 not_found with no upstream request for %s', async (url) => {
    const { calls, fetchImpl } = recordingFetch(() => jsonResponse({ ok: true }));
    const handler = createProxyHandler({ fetchImpl, cache: null, sleep: noSleep });

    const response = await handler(fakeRequest(url));

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({ error: 'not_found' });
    expect(calls).toHaveLength(0);
  });
});

describe('proxy method handling', () => {
  it.each(['POST', 'PUT', 'PATCH', 'DELETE', 'HEAD'])(
    'returns 405 method_not_allowed for %s',
    async (method) => {
      const { calls, fetchImpl } = recordingFetch(() =>
        jsonResponse({ ok: true }),
      );
      const handler = createProxyHandler({
        fetchImpl,
        cache: null,
        sleep: noSleep,
      });

      const response = await handler(
        fakeRequest(`${BASE}/api/entry/123/`, { method }),
      );

      expect(response.status).toBe(405);
      await expect(response.json()).resolves.toEqual({
        error: 'method_not_allowed',
      });
      expect(calls).toHaveLength(0);
    },
  );
});

describe('proxy upstream request shape', () => {
  it('sends exactly the mandated User-Agent and no client headers', async () => {
    const { calls, fetchImpl } = recordingFetch(() => jsonResponse({ id: 5 }));
    const handler = createProxyHandler({
      fetchImpl,
      cache: null,
      sleep: noSleep,
    });

    await handler(
      fakeRequest(`${BASE}/api/entry/5/`, {
        headers: {
          Cookie: 'session=secret',
          Authorization: 'Bearer token',
          'CF-Connecting-IP': '203.0.113.7',
          'X-Forwarded-For': '203.0.113.7',
        },
      }),
    );

    expect(calls).toHaveLength(1);
    expect(calls[0]?.init.method).toBe('GET');
    expect(calls[0]?.init.redirect).toBe('manual');
    expect(calls[0]?.init.headers).toEqual({ 'User-Agent': USER_AGENT });
    expect(USER_AGENT).toBe(
      'mzagy-kora/0.1 (+167242025+Mlesh7l@users.noreply.github.com)',
    );
  });
});

describe('proxy error mapping and body shape', () => {
  it('maps upstream 404 to 404 not_found without leaking the body', async () => {
    const { fetchImpl } = recordingFetch(() =>
      jsonResponse({ detail: 'upstream secret body' }, { status: 404 }),
    );
    const handler = createProxyHandler({
      fetchImpl,
      cache: null,
      sleep: noSleep,
    });
    const response = await handler(fakeRequest(`${BASE}/api/entry/5/`));
    expect(response.status).toBe(404);
    const text = await response.text();
    expect(JSON.parse(text)).toEqual({ error: 'not_found' });
    expect(text).not.toContain('upstream secret body');
  });

  it('maps upstream 403 to private_or_unavailable', async () => {
    const { fetchImpl } = recordingFetch(() =>
      jsonResponse({ detail: 'private' }, { status: 403 }),
    );
    const handler = createProxyHandler({
      fetchImpl,
      cache: null,
      sleep: noSleep,
    });
    const response = await handler(fakeRequest(`${BASE}/api/entry/5/`));
    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: 'private_or_unavailable',
    });
  });

  it('maps upstream 429 to rate_limited and honours Retry-After', async () => {
    const { fetchImpl } = recordingFetch(() =>
      jsonResponse({ detail: 'slow down' }, {
        status: 429,
        headers: { 'Retry-After': '30' },
      }),
    );
    const handler = createProxyHandler({
      fetchImpl,
      cache: null,
      sleep: noSleep,
    });
    const response = await handler(fakeRequest(`${BASE}/api/entry/5/`));
    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('30');
    await expect(response.json()).resolves.toEqual({
      error: 'rate_limited',
    });
  });

  it('maps redirects and other non-2xx to unavailable_source', async () => {
    const { fetchImpl } = recordingFetch((_call, index) =>
      index === 0
        ? new Response(null, {
            status: 302,
            headers: { Location: 'https://example.invalid/' },
          })
        : jsonResponse({ detail: 'teapot' }, { status: 418 }),
    );
    const handler = createProxyHandler({
      fetchImpl,
      cache: null,
      sleep: noSleep,
    });
    const redirect = await handler(fakeRequest(`${BASE}/api/entry/5/`));
    expect(redirect.status).toBe(502);
    await expect(redirect.json()).resolves.toEqual({
      error: 'unavailable_source',
    });
    const teapot = await handler(fakeRequest(`${BASE}/api/entry/6/`));
    expect(teapot.status).toBe(502);
  });

  it('maps a non-JSON 200 body to unavailable_source', async () => {
    const { fetchImpl } = recordingFetch(
      () => new Response('<html>not json</html>', { status: 200 }),
    );
    const handler = createProxyHandler({
      fetchImpl,
      cache: null,
      sleep: noSleep,
    });
    const response = await handler(fakeRequest(`${BASE}/api/entry/5/`));
    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toEqual({
      error: 'unavailable_source',
    });
  });

  it('error bodies contain exactly one key and no stack text', async () => {
    const { fetchImpl } = recordingFetch(() =>
      jsonResponse({ error: 'x', stack: 'Error: boom at secret.ts:1' }, {
        status: 404,
      }),
    );
    const handler = createProxyHandler({
      fetchImpl,
      cache: null,
      sleep: noSleep,
    });
    const response = await handler(fakeRequest(`${BASE}/api/entry/5/`));
    const body = (await response.json()) as Record<string, unknown>;
    expect(Object.keys(body)).toEqual(['error']);
    expect(JSON.stringify(body)).not.toContain('stack');
    expect(JSON.stringify(body)).not.toContain('secret');
  });
});

describe('proxy retries (D-31)', () => {
  it('attempts a 5xx three times in total with 250ms then 500ms backoff', async () => {
    const delays: number[] = [];
    const { calls, fetchImpl } = recordingFetch((_call, index) =>
      index < 2
        ? jsonResponse({ detail: 'boom' }, { status: 500 })
        : jsonResponse({ id: 5 }),
    );
    const handler = createProxyHandler({
      fetchImpl,
      cache: null,
      sleep: async (ms) => {
        delays.push(ms);
      },
    });
    const response = await handler(fakeRequest(`${BASE}/api/entry/5/`));
    expect(response.status).toBe(200);
    expect(calls).toHaveLength(3);
    expect(delays).toEqual([250, 500]);
  });

  it('attempts a network failure three times then returns unavailable_source', async () => {
    const delays: number[] = [];
    const fetchImpl = vi.fn(async () => {
      throw new TypeError('network down');
    }) as unknown as typeof fetch;
    const handler = createProxyHandler({
      fetchImpl,
      cache: null,
      sleep: async (ms) => {
        delays.push(ms);
      },
    });
    const response = await handler(fakeRequest(`${BASE}/api/entry/5/`));
    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toEqual({
      error: 'unavailable_source',
    });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    expect(delays).toEqual([250, 500]);
  });

  it('attempts a 4xx exactly once', async () => {
    const { calls, fetchImpl } = recordingFetch(() =>
      jsonResponse({ detail: 'no' }, { status: 404 }),
    );
    const handler = createProxyHandler({
      fetchImpl,
      cache: null,
      sleep: noSleep,
    });
    await handler(fakeRequest(`${BASE}/api/entry/5/`));
    expect(calls).toHaveLength(1);
  });

  it('attempts a 429 exactly once and returns rate_limited', async () => {
    const { calls, fetchImpl } = recordingFetch(() =>
      jsonResponse({ detail: 'slow' }, {
        status: 429,
        headers: { 'Retry-After': '12' },
      }),
    );
    const handler = createProxyHandler({
      fetchImpl,
      cache: null,
      sleep: noSleep,
    });
    const response = await handler(fakeRequest(`${BASE}/api/entry/5/`));
    expect(response.status).toBe(429);
    expect(calls).toHaveLength(1);
  });
});

describe('proxy rate limit (fake clock)', () => {
  it('rejects the 61st request in a minute and resets after 60 seconds', async () => {
    let current = 1_000_000;
    const { calls, fetchImpl } = recordingFetch(() => jsonResponse({ id: 1 }));
    const handler = createProxyHandler({
      fetchImpl,
      cache: null,
      sleep: noSleep,
      now: () => current,
    });
    const request = () =>
      fakeRequest(`${BASE}/api/entry/1/`, {
        headers: { 'CF-Connecting-IP': '198.51.100.9' },
      });

    for (let i = 0; i < 60; i += 1) {
      const ok = await handler(request());
      expect(ok.status, `request ${i + 1}`).toBe(200);
    }
    const blocked = await handler(request());
    expect(blocked.status).toBe(429);
    await expect(blocked.json()).resolves.toEqual({
      error: 'rate_limited',
    });
    expect(blocked.headers.get('Retry-After')).toBe('60');
    expect(calls).toHaveLength(60);

    // A different IP has its own window.
    const otherIp = await handler(
      fakeRequest(`${BASE}/api/entry/1/`, {
        headers: { 'CF-Connecting-IP': '198.51.100.10' },
      }),
    );
    expect(otherIp.status).toBe(200);

    current += 60_001;
    const afterWindow = await handler(request());
    expect(afterWindow.status).toBe(200);
  });
});

describe('proxy concurrency cap', () => {
  it('keeps at most 4 upstream requests in flight', async () => {
    const started: string[] = [];
    const resolvers: Array<(r: Response) => void> = [];
    const fetchImpl = vi.fn(
      (input: unknown) =>
        new Promise<Response>((resolve) => {
          started.push(String(input));
          resolvers.push(resolve);
        }),
    ) as unknown as typeof fetch;
    const handler = createProxyHandler({
      fetchImpl,
      cache: null,
      // Queue timeout never fires in this test; slots free via resolvers.
      sleep: () => new Promise<void>(() => {}),
    });

    const pending = Array.from({ length: 6 }, (_unused, index) =>
      handler(
        fakeRequest(`${BASE}/api/entry/${index + 1}/`, {
          headers: { 'CF-Connecting-IP': `10.0.0.${index + 1}` },
        }),
      ),
    );
    await vi.waitFor(() => {
      expect(started).toHaveLength(4);
    });

    // Freeing one slot admits exactly one queued request.
    resolvers[0]?.(jsonResponse({ id: 1 }));
    await vi.waitFor(() => {
      expect(started).toHaveLength(5);
    });

    for (const resolve of [...resolvers]) resolve(jsonResponse({ id: 9 }));
    await vi.waitFor(() => {
      expect(started).toHaveLength(6);
    });
    for (const resolve of [...resolvers]) resolve(jsonResponse({ id: 9 }));
    const responses = await Promise.all(pending);
    expect(responses.every((r) => r.status === 200)).toBe(true);
  });

  it('returns 503 unavailable_source when a queued request waits over 5 seconds', async () => {
    const resolvers: Array<(r: Response) => void> = [];
    const fetchImpl = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolvers.push(resolve);
        }),
    ) as unknown as typeof fetch;
    const handler = createProxyHandler({
      fetchImpl,
      cache: null,
      // Sleep resolves immediately: the queue-deadline path wins the race.
      sleep: async () => {},
    });

    const pending = Array.from({ length: 5 }, (_u, index) =>
      handler(
        fakeRequest(`${BASE}/api/entry/${index + 1}/`, {
          headers: { 'CF-Connecting-IP': `10.1.0.${index + 1}` },
        }),
      ),
    );
    // The fifth (queued) request times out on its own; the first four are
    // still blocked on the deferred upstream responses.
    const timedOut = await pending[4];
    expect(timedOut?.status).toBe(503);
    await expect(timedOut?.json()).resolves.toEqual({
      error: 'unavailable_source',
    });
    expect(resolvers).toHaveLength(4);
    for (const resolve of [...resolvers]) resolve(jsonResponse({ id: 9 }));
    const responses = await Promise.all(pending);
    expect(responses.map((r) => r.status).sort()).toEqual([
      200, 200, 200, 200, 503,
    ]);
  });
});

describe('proxy cache behaviour', () => {
  it('serves a repeat request from cache within the TTL and refetches after expiry', async () => {
    let current = 5_000_000;
    const cache = new MapCache(() => current);
    const { calls, fetchImpl } = recordingFetch(() => jsonResponse({ id: 7 }));
    const handler = createProxyHandler({
      fetchImpl,
      cache,
      sleep: noSleep,
      now: () => current,
    });
    const request = () => fakeRequest(`${BASE}/api/entry/7/`);

    const first = await handler(request());
    expect(first.status).toBe(200);
    expect(first.headers.get('Cache-Control')).toBe('public, s-maxage=900');
    const second = await handler(request());
    expect(second.status).toBe(200);
    expect(calls).toHaveLength(1);
    await expect(second.json()).resolves.toEqual({ id: 7 });

    current += 900_001;
    const third = await handler(request());
    expect(third.status).toBe(200);
    expect(calls).toHaveLength(2);
  });

  it('does not cache non-2xx responses', async () => {
    const cache = new MapCache(() => 0);
    const { calls, fetchImpl } = recordingFetch(() =>
      jsonResponse({ detail: 'no' }, { status: 404 }),
    );
    const handler = createProxyHandler({
      fetchImpl,
      cache,
      sleep: noSleep,
      now: () => 0,
    });
    await handler(fakeRequest(`${BASE}/api/entry/7/`));
    await handler(fakeRequest(`${BASE}/api/entry/7/`));
    expect(calls).toHaveLength(2);
    expect(cache.size).toBe(0);
  });
});

describe('proxy transfers route (M5 baseline reads, TTL 900)', () => {
  it('entry/{id}/transfers/ reaches upstream with TTL 900', async () => {
    const { calls, fetchImpl } = recordingFetch(() =>
      jsonResponse([
        {
          element_in: 201,
          element_in_cost: 75,
          element_out: 101,
          element_out_cost: 70,
          entry: 123,
          event: 6,
          time: '2026-01-01T00:00:00.000Z',
        },
      ]),
    );
    const handler = createProxyHandler({ fetchImpl, cache: null, sleep: noSleep });

    const response = await handler(
      fakeRequest(`${BASE}/api/entry/123/transfers/`),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('public, s-maxage=900');
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      'https://fantasy.premierleague.com/api/entry/123/transfers/',
    );
    expect(calls[0]?.init.method).toBe('GET');
  });

  it.each([
    `${BASE}/api/entry/123/transfers/extra/`,
    `${BASE}/api/entry/abc/transfers/`,
    `${BASE}/api/entry/0/transfers/`,
    `${BASE}/api/entry/123/other/`,
    `${BASE}/api/entry/../transfers/`,
    `${BASE}/api/entry/%2e%2e/transfers/`,
    `${BASE}/api//entry/123/transfers/`,
    `${BASE}/api/entry/123/%2e%2e/transfers/`,
    `${BASE}/api/entry\\123\\transfers\\`,
    `${BASE}/api/entry/123/transfers/?event=6`,
  ])('rejects disallowed/path variant %s with 404 and no upstream request', async (url) => {
    const { calls, fetchImpl } = recordingFetch(() => jsonResponse([]));
    const handler = createProxyHandler({ fetchImpl, cache: null, sleep: noSleep });

    const response = await handler(fakeRequest(url));
    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({ error: 'not_found' });
    expect(calls).toHaveLength(0);
  });
});
