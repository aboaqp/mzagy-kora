// Same-origin FPL proxy (Pages Functions catch-all under /api/*).
// Written against locally declared Env shapes and the standard
// Request/Response APIs only: no wrangler or Cloudflare types dependency.

export const UPSTREAM_BASE = 'https://fantasy.premierleague.com/api/';
export const USER_AGENT =
  'mzagy-kora/0.1 (+167242025+Mlesh7l@users.noreply.github.com)';

export const RATE_LIMIT_PER_MINUTE = 60;
export const RATE_LIMIT_WINDOW_MS = 60_000;
export const MAX_CONCURRENT_UPSTREAM = 4;
// M1 choices not in DECISIONS.md (reported in docs/DATA_CONTRACT.md):
// a queued request waits at most 5s for a concurrency slot, and retry
// backoff between the 3 attempts (D-31) is 250ms then 500ms.
export const QUEUE_TIMEOUT_MS = 5_000;
export const RETRY_DELAYS_MS: readonly number[] = [250, 500];
export const MAX_ATTEMPTS = 3;

export interface ProxyEnv {
  // Present-or-not is recorded by the platform, but the RATE_LIMITER
  // binding API cannot be confirmed without an unapproved types package,
  // so the documented in-memory fallback limiter below is always used
  // (M1 stop condition). It is per-isolate and not a hard guarantee.
  RATE_LIMITER?: unknown;
}

export interface CacheLike {
  match(key: string): Promise<Response | undefined>;
  put(key: string, response: Response): Promise<void>;
}

export interface ProxyDeps {
  fetchImpl?: typeof fetch;
  cache?: CacheLike | null;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

type ProxyErrorCode =
  | 'not_found'
  | 'private_or_unavailable'
  | 'rate_limited'
  | 'unavailable_source'
  | 'method_not_allowed';

interface RouteMatch {
  upstreamPath: string;
  ttlSeconds: number;
}

function errorResponse(
  status: number,
  code: ProxyErrorCode,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify({ error: code }), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      ...headers,
    },
  });
}

function rawPathAndQuery(url: string): { path: string; query: string } {
  const schemeIndex = url.indexOf('://');
  let start: number;
  if (schemeIndex >= 0) {
    start = url.indexOf('/', schemeIndex + 3);
    if (start < 0) return { path: '/', query: '' };
  } else if (url.startsWith('/')) {
    start = 0;
  } else {
    return { path: '/', query: '' };
  }
  const rest = url.slice(start);
  const hashIndex = rest.indexOf('#');
  const withoutFragment =
    hashIndex >= 0 ? rest.slice(0, hashIndex) : rest;
  const queryIndex = withoutFragment.indexOf('?');
  if (queryIndex >= 0) {
    return {
      path: withoutFragment.slice(0, queryIndex),
      query: withoutFragment.slice(queryIndex + 1),
    };
  }
  return { path: withoutFragment, query: '' };
}

// eslint-disable-next-line no-control-regex -- detecting control chars is the point
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

function hasTraversalMarkers(path: string, query: string): boolean {
  return (
    path.includes('..') ||
    path.includes('%') ||
    path.includes('\\') ||
    path.includes('//') ||
    CONTROL_CHARS.test(path) ||
    query.includes('%') ||
    query.includes('\\')
  );
}

function parseIdSegment(segment: string): number | null {
  if (!/^[0-9]+$/.test(segment)) return null;
  const value = Number(segment);
  if (!Number.isSafeInteger(value) || value < 1 || value > 2147483647) {
    return null;
  }
  return value;
}

function parseGameweekSegment(segment: string): number | null {
  if (!/^[0-9]+$/.test(segment)) return null;
  const value = Number(segment);
  if (!Number.isSafeInteger(value) || value < 1 || value > 38) return null;
  return value;
}

// D-34 page cap for leagues-classic standings (mirrors the client-side
// constant in src/leagues/leagueStandings.ts; Pages Functions stay
// dependency-free, so the value is duplicated deliberately).
export const LEAGUE_STANDINGS_MAX_PAGE = 5;

function parseLeaguePage(raw: string): number | null {
  if (!/^[0-9]+$/.test(raw)) return null;
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < 1 || value > LEAGUE_STANDINGS_MAX_PAGE) {
    return null;
  }
  return value;
}

function matchRoute(rest: string, query: string): RouteMatch | null {
  const params = new URLSearchParams(query);
  const hasQuery = query.length > 0;

  // leagues-classic/{leagueId}/standings/ (D-34, TTL 900): the only
  // query parameter forwarded upstream is page_standings (integer
  // 1..5; outside that range the route does not match and the handler
  // returns 404 not_found). Any extra query parameter is DROPPED
  // before the upstream call — never forwarded, never an error. When
  // page_standings is repeated, the first value wins and the rest are
  // dropped. With no page_standings the upstream default page is used.
  const leagueMatch = /^leagues-classic\/([0-9]+)\/standings\/$/.exec(rest);
  if (leagueMatch) {
    const leagueId = parseIdSegment(leagueMatch[1] ?? '');
    if (leagueId === null) return null;
    const pageValues = params.getAll('page_standings');
    if (pageValues.length === 0) {
      return {
        upstreamPath: `leagues-classic/${leagueId}/standings/`,
        ttlSeconds: 900,
      };
    }
    const page = parseLeaguePage(pageValues[0] ?? '');
    if (page === null) return null;
    return {
      upstreamPath: `leagues-classic/${leagueId}/standings/?page_standings=${page}`,
      ttlSeconds: 900,
    };
  }

  if (rest === 'fixtures/') {
    const eventValues = params.getAll('event');
    const keys = [...params.keys()];
    if (keys.some((key) => key !== 'event') || eventValues.length > 1) {
      return null;
    }
    if (eventValues.length === 0) {
      return { upstreamPath: 'fixtures/', ttlSeconds: 3600 };
    }
    const gw = parseGameweekSegment(eventValues[0] ?? '');
    if (gw === null) return null;
    return { upstreamPath: `fixtures/?event=${gw}`, ttlSeconds: 3600 };
  }

  if (hasQuery) return null;

  if (rest === 'bootstrap-static/') {
    return { upstreamPath: 'bootstrap-static/', ttlSeconds: 3600 };
  }

  let match = /^entry\/([0-9]+)\/$/.exec(rest);
  if (match) {
    const id = parseIdSegment(match[1] ?? '');
    return id === null
      ? null
      : { upstreamPath: `entry/${id}/`, ttlSeconds: 900 };
  }

  match = /^entry\/([0-9]+)\/history\/$/.exec(rest);
  if (match) {
    const id = parseIdSegment(match[1] ?? '');
    return id === null
      ? null
      : { upstreamPath: `entry/${id}/history/`, ttlSeconds: 900 };
  }

  match = /^entry\/([0-9]+)\/event\/([0-9]+)\/picks\/$/.exec(rest);
  if (match) {
    const id = parseIdSegment(match[1] ?? '');
    const gw = parseGameweekSegment(match[2] ?? '');
    return id === null || gw === null
      ? null
      : { upstreamPath: `entry/${id}/event/${gw}/picks/`, ttlSeconds: 900 };
  }

  match = /^entry\/([0-9]+)\/transfers\/$/.exec(rest);
  if (match) {
    const id = parseIdSegment(match[1] ?? '');
    return id === null
      ? null
      : { upstreamPath: `entry/${id}/transfers/`, ttlSeconds: 900 };
  }

  match = /^event\/([0-9]+)\/live\/$/.exec(rest);
  if (match) {
    const gw = parseGameweekSegment(match[1] ?? '');
    return gw === null
      ? null
      : { upstreamPath: `event/${gw}/live/`, ttlSeconds: 60 };
  }

  return null;
}

function defaultCache(): CacheLike | null {
  const cachesGlobal = (
    globalThis as {
      caches?: {
        default?: {
          match(key: string): Promise<Response | undefined>;
          put(key: string, response: Response): Promise<void>;
        };
      };
    }
  ).caches;
  const store = cachesGlobal?.default;
  if (!store) return null;
  return {
    match: (key) => store.match(key),
    put: (key, response) => store.put(key, response),
  };
}

const defaultSleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

export function createProxyHandler(deps: ProxyDeps = {}) {
  const fetchImpl: typeof fetch =
    deps.fetchImpl ?? ((...args) => fetch(...args));
  const cache: CacheLike | null =
    deps.cache === undefined ? defaultCache() : deps.cache;
  const now = deps.now ?? (() => Date.now());
  const sleep = deps.sleep ?? defaultSleep;

  // Per-isolate limiter + concurrency state (in-memory fallback, D-15/D-16).
  const windows = new Map<string, { start: number; count: number }>();
  let activeUpstream = 0;
  const waiters: Array<() => void> = [];

  function checkRateLimit(ip: string): number | null {
    const current = now();
    const existing = windows.get(ip);
    if (!existing || current - existing.start >= RATE_LIMIT_WINDOW_MS) {
      windows.set(ip, { start: current, count: 1 });
      return null;
    }
    if (existing.count < RATE_LIMIT_PER_MINUTE) {
      existing.count += 1;
      return null;
    }
    return Math.max(
      1,
      Math.ceil((existing.start + RATE_LIMIT_WINDOW_MS - current) / 1000),
    );
  }

  async function acquireSlot(): Promise<boolean> {
    if (activeUpstream < MAX_CONCURRENT_UPSTREAM) {
      activeUpstream += 1;
      return true;
    }
    return new Promise<boolean>((resolve) => {
      let settled = false;
      const waiter = (): void => {
        if (settled) return;
        settled = true;
        activeUpstream += 1;
        resolve(true);
      };
      waiters.push(waiter);
      void sleep(QUEUE_TIMEOUT_MS).then(() => {
        if (settled) return;
        settled = true;
        const index = waiters.indexOf(waiter);
        if (index >= 0) waiters.splice(index, 1);
        resolve(false);
      });
    });
  }

  function releaseSlot(): void {
    activeUpstream -= 1;
    const next = waiters.shift();
    if (next) next();
  }

  async function fetchUpstream(url: string): Promise<Response | null> {
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
      let response: Response;
      try {
        response = await fetchImpl(url, {
          method: 'GET',
          headers: { 'User-Agent': USER_AGENT },
          redirect: 'manual',
        });
      } catch {
        if (attempt < MAX_ATTEMPTS - 1) {
          await sleep(RETRY_DELAYS_MS[attempt] ?? 0);
          continue;
        }
        return null;
      }
      if (response.status >= 500 && attempt < MAX_ATTEMPTS - 1) {
        await sleep(RETRY_DELAYS_MS[attempt] ?? 0);
        continue;
      }
      return response;
    }
    return null;
  }

  return async function handleProxyRequest(
    request: Request,
    _env?: ProxyEnv,
  ): Promise<Response> {
    void _env;
    try {
      if (request.method !== 'GET') {
        return errorResponse(405, 'method_not_allowed');
      }

      const { path, query } = rawPathAndQuery(request.url);
      if (hasTraversalMarkers(path, query)) {
        return errorResponse(404, 'not_found');
      }
      if (!path.startsWith('/api/')) {
        return errorResponse(404, 'not_found');
      }
      const route = matchRoute(path.slice('/api/'.length), query);
      if (!route) {
        return errorResponse(404, 'not_found');
      }

      const ip =
        request.headers.get('CF-Connecting-IP')?.trim() || 'unknown';
      const retryAfter = checkRateLimit(ip);
      if (retryAfter !== null) {
        return errorResponse(429, 'rate_limited', {
          'Retry-After': String(retryAfter),
        });
      }

      const upstreamUrl = UPSTREAM_BASE + route.upstreamPath;

      if (cache) {
        try {
          const hit = await cache.match(upstreamUrl);
          if (hit) return hit;
        } catch {
          // A failing cache must never break the proxy response.
        }
      }

      const acquired = await acquireSlot();
      if (!acquired) {
        return errorResponse(503, 'unavailable_source');
      }

      let upstream: Response | null;
      try {
        upstream = await fetchUpstream(upstreamUrl);
      } finally {
        releaseSlot();
      }

      if (upstream === null) {
        return errorResponse(502, 'unavailable_source');
      }
      if (upstream.status === 404) {
        return errorResponse(404, 'not_found');
      }
      if (upstream.status === 403) {
        return errorResponse(403, 'private_or_unavailable');
      }
      if (upstream.status === 429) {
        const upstreamRetryAfter = upstream.headers.get('Retry-After');
        const seconds =
          upstreamRetryAfter !== null &&
          /^[0-9]+$/.test(upstreamRetryAfter.trim())
            ? upstreamRetryAfter.trim()
            : null;
        return errorResponse(
          429,
          'rate_limited',
          seconds === null ? {} : { 'Retry-After': seconds },
        );
      }
      if (upstream.status < 200 || upstream.status >= 300) {
        return errorResponse(502, 'unavailable_source');
      }

      let body: string;
      try {
        body = await upstream.text();
        JSON.parse(body);
      } catch {
        return errorResponse(502, 'unavailable_source');
      }

      const success = new Response(body, {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': `public, s-maxage=${route.ttlSeconds}`,
        },
      });
      if (cache) {
        try {
          await cache.put(upstreamUrl, success.clone());
        } catch {
          // Cache writes are best-effort.
        }
      }
      return success;
    } catch {
      return errorResponse(502, 'unavailable_source');
    }
  };
}

export interface PagesContext {
  request: Request;
  env?: ProxyEnv;
}

const defaultHandler = createProxyHandler();

export async function onRequest(context: PagesContext): Promise<Response> {
  return defaultHandler(context.request, context.env);
}
