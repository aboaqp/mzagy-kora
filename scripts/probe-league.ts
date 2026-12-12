// D-34 probe — owner-run only (agents never run this script).
// Usage: npx tsx scripts/probe-league.ts <leagueId>
// Probes leagues-classic standings STRUCTURE only (pages 1..5, the D-34
// cap): status, content-type, sorted top-level key names, standings
// array length, entry key names with JSON types, and pagination scalars.
// Entry names, ranks, points, and all per-entry values are never printed.
// Error responses report status only.

const BASE_URL = 'https://fantasy.premierleague.com/api/';
const TIMEOUT_MS = 10_000;
const PAGE_COUNT = 5;
const USER_AGENT = 'mzagy-kora/0.1 (+167242025+Mlesh7l@users.noreply.github.com)';

function usage(): never {
  console.error('Usage: npx tsx scripts/probe-league.ts <leagueId>');
  process.exit(1);
}

function parseLeagueId(): number {
  const args = process.argv.slice(2);
  if (args.length !== 1) {
    usage();
  }
  const leagueIdArg = args[0];
  if (leagueIdArg === undefined || !/^[0-9]+$/.test(leagueIdArg)) {
    usage();
  }
  const leagueId = Number(leagueIdArg);
  if (!Number.isSafeInteger(leagueId) || leagueId <= 0) {
    usage();
  }
  return leagueId;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function jsonType(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

function scalarField(
  obj: Record<string, unknown> | null,
  key: string,
  expected: 'number' | 'boolean',
): string {
  if (obj === null || !(key in obj)) return 'absent';
  const value = obj[key];
  return typeof value === expected ? String(value) : jsonType(value);
}

function structureLines(body: unknown): string[] {
  if (!isRecord(body)) {
    return [
      'top-level-keys: none',
      'standings: not-array',
      'entry-keys: none',
      'pagination: page=absent has_next=absent total_pages=absent',
    ];
  }

  const topLevelKeys = Object.keys(body).sort();
  const topLevelLine =
    topLevelKeys.length > 0
      ? `top-level-keys: ${topLevelKeys.join(', ')}`
      : 'top-level-keys: none';

  const standings = body['standings'];
  const standingsLine = Array.isArray(standings)
    ? `standings: array length=${standings.length}`
    : 'standings: not-array';

  const entryTypes = new Map<string, Set<string>>();
  if (Array.isArray(standings)) {
    for (const entry of standings) {
      if (!isRecord(entry)) continue;
      for (const [key, value] of Object.entries(entry)) {
        let types = entryTypes.get(key);
        if (!types) {
          types = new Set<string>();
          entryTypes.set(key, types);
        }
        types.add(jsonType(value));
      }
    }
  }
  const entryKeys = [...entryTypes.keys()].sort();
  const entryKeysLine =
    entryKeys.length > 0
      ? `entry-keys: ${entryKeys
          .map((key) => `${key}:${[...(entryTypes.get(key) ?? [])].sort().join('|')}`)
          .join(', ')}`
      : 'entry-keys: none';

  const pagination = isRecord(body['pagination']) ? body['pagination'] : null;
  const paginationLine = `pagination: page=${scalarField(pagination, 'page', 'number')} has_next=${scalarField(pagination, 'has_next', 'boolean')} total_pages=${scalarField(pagination, 'total_pages', 'number')}`;

  return [topLevelLine, standingsLine, entryKeysLine, paginationLine];
}

async function probePage(leagueId: number, page: number): Promise<void> {
  const path = `leagues-classic/${leagueId}/standings/?page_standings=${page}`;
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, TIMEOUT_MS);
  let status: string;
  let contentType: string;
  let body: unknown = null;
  let hasBody = false;
  try {
    const response = await fetch(new URL(path, BASE_URL), {
      method: 'GET',
      redirect: 'manual',
      signal: controller.signal,
      headers: { 'User-Agent': USER_AGENT },
    });
    status = String(response.status);
    const headerValue = response.headers.get('content-type')?.trim();
    contentType =
      headerValue !== undefined && headerValue !== ''
        ? headerValue.replace(/[\r\n]+/g, ' ')
        : 'none';
    if (response.status >= 200 && response.status < 300) {
      try {
        body = JSON.parse(await response.text()) as unknown;
        hasBody = true;
      } catch {
        hasBody = false;
      }
    } else {
      await response.body?.cancel().catch(() => undefined);
    }
  } catch {
    status = controller.signal.aborted ? 'TIMEOUT' : 'NETWORK_ERROR';
    contentType = 'none';
    hasBody = false;
  } finally {
    clearTimeout(timer);
  }

  console.log(`GET ${path} -> status=${status} content-type=${contentType}`);
  const lines = hasBody
    ? structureLines(body)
    : [
        'top-level-keys: none',
        'standings: not-array',
        'entry-keys: none',
        'pagination: page=absent has_next=absent total_pages=absent',
      ];
  for (const line of lines) {
    console.log(line);
  }
}

async function main(): Promise<void> {
  const leagueId = parseLeagueId();
  for (let page = 1; page <= PAGE_COUNT; page += 1) {
    await probePage(leagueId, page);
  }
}

main().catch(() => {
  process.exitCode = 1;
});
