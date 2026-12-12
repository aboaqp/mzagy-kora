import type { z } from 'zod';
import {
  bootstrapStaticSchema,
  entryHistorySchema,
  entryPicksSchema,
  entrySchema,
  entryTransfersSchema,
  leagueStandingsSchema,
  liveSchema,
  type BootstrapStatic,
  type Entry,
  type EntryHistory,
  type EntryPicks,
  type EntryTransfers,
  type LeagueStandings,
  type Live,
} from './schemas';

export type ProxyErrorCode =
  | 'not_found'
  | 'private_or_unavailable'
  | 'rate_limited'
  | 'unavailable_source'
  | 'method_not_allowed';

export class ProxyRequestError extends Error {
  readonly code: ProxyErrorCode;
  readonly status: number | null;
  readonly route: string | null;
  readonly retryAfterSeconds: number | null;

  constructor(
    code: ProxyErrorCode,
    options: {
      status?: number | null;
      route?: string | null;
      retryAfterSeconds?: number | null;
    } = {},
  ) {
    super(code);
    this.name = 'ProxyRequestError';
    this.code = code;
    this.status = options.status ?? null;
    this.route = options.route ?? null;
    this.retryAfterSeconds = options.retryAfterSeconds ?? null;
  }
}

const KNOWN_CODES: readonly ProxyErrorCode[] = [
  'not_found',
  'private_or_unavailable',
  'rate_limited',
  'unavailable_source',
  'method_not_allowed',
];

function codeFromStatus(status: number): ProxyErrorCode {
  if (status === 404) return 'not_found';
  if (status === 403) return 'private_or_unavailable';
  if (status === 429) return 'rate_limited';
  if (status === 405) return 'method_not_allowed';
  return 'unavailable_source';
}

function parseRetryAfter(header: string | null): number | null {
  if (header === null) return null;
  const seconds = Number(header);
  return Number.isInteger(seconds) && seconds >= 0 ? seconds : null;
}

export async function fetchValidated<T>(
  path: string,
  schema: z.ZodType<T>,
  fetchImpl: typeof fetch = fetch,
): Promise<T> {
  let response: Response;
  try {
    response = await fetchImpl(path, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
  } catch {
    throw new ProxyRequestError('unavailable_source', { route: path });
  }

  if (!response.ok) {
    let code: ProxyErrorCode = codeFromStatus(response.status);
    try {
      const body: unknown = await response.json();
      if (
        body !== null &&
        typeof body === 'object' &&
        'error' in body &&
        typeof (body as { error: unknown }).error === 'string' &&
        KNOWN_CODES.includes(
          (body as { error: string }).error as ProxyErrorCode,
        )
      ) {
        code = (body as { error: ProxyErrorCode }).error;
      }
    } catch {
      // Non-JSON error body: fall back to the status mapping above.
    }
    throw new ProxyRequestError(code, {
      status: response.status,
      route: path,
      retryAfterSeconds:
        response.status === 429
          ? parseRetryAfter(response.headers.get('Retry-After'))
          : null,
    });
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new ProxyRequestError('unavailable_source', {
      status: response.status,
      route: path,
    });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    // Contract 4.6: report route and status only, never the body.
    throw new ProxyRequestError('unavailable_source', {
      status: response.status,
      route: path,
    });
  }
  return parsed.data;
}

export function fetchEntry(
  teamId: number,
  fetchImpl: typeof fetch = fetch,
): Promise<Entry> {
  return fetchValidated(`/api/entry/${teamId}/`, entrySchema, fetchImpl);
}

// Bootstrap static (round-state fields verified 2026-12-12, see
// schemas.ts). Only events[] flags are consumed (roundState.ts); every
// other bootstrap field stays tolerated and unused.
export function fetchBootstrapStatic(
  fetchImpl: typeof fetch = fetch,
): Promise<BootstrapStatic> {
  return fetchValidated('/api/bootstrap-static/', bootstrapStaticSchema, fetchImpl);
}

// Gameweek view reads (M3, verified shapes): picks TTL 900, live TTL 60
// and history TTL 900 are enforced by the proxy. Every response is
// zod-validated here; a validation failure surfaces as
// unavailable_source carrying route+status only (never the body).
export function fetchEntryPicks(
  teamId: number,
  gameweek: number,
  fetchImpl: typeof fetch = fetch,
): Promise<EntryPicks> {
  return fetchValidated(
    `/api/entry/${teamId}/event/${gameweek}/picks/`,
    entryPicksSchema,
    fetchImpl,
  );
}

export function fetchLive(
  gameweek: number,
  fetchImpl: typeof fetch = fetch,
): Promise<Live> {
  return fetchValidated(`/api/event/${gameweek}/live/`, liveSchema, fetchImpl);
}

// Transfers (M5, verified structure, TTL 900 via the proxy). The
// D-23 baseline reads element_in/element_out/event only; cost
// fields are tolerated and never interpreted (units unprobed).
export function fetchEntryTransfers(
  teamId: number,
  fetchImpl: typeof fetch = fetch,
): Promise<EntryTransfers> {
  return fetchValidated(
    `/api/entry/${teamId}/transfers/`,
    entryTransfersSchema,
    fetchImpl,
  );
}

export function fetchEntryHistory(
  teamId: number,
  fetchImpl: typeof fetch = fetch,
): Promise<EntryHistory> {
  return fetchValidated(
    `/api/entry/${teamId}/history/`,
    entryHistorySchema,
    fetchImpl,
  );
}

// Public league standings (D-34, verified shape). page_standings is the
// only query parameter ever sent; the proxy enforces the 1..5 cap and
// returns 404 not_found outside it.
export function fetchLeagueStandings(
  leagueId: number,
  page: number,
  fetchImpl: typeof fetch = fetch,
): Promise<LeagueStandings> {
  return fetchValidated(
    `/api/leagues-classic/${leagueId}/standings/?page_standings=${page}`,
    leagueStandingsSchema,
    fetchImpl,
  );
}
