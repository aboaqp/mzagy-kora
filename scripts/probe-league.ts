// D-34 probe — owner-run only (agents never run this script).
// Usage: npx tsx scripts/probe-league.ts <leagueId>
// Probes leagues-classic standings STRUCTURE only (pages 1..5, the D-34
// cap): status, content-type, sorted key names with JSON types for the
// league/standings objects, results/entry key unions, new_entries form,
// and pagination scalars (read from standings first, else pagination).
// Entry names, ranks, points, league name, and all other per-entry or
// per-league values are never printed — types and lengths only.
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

const DEGRADED_LINES: readonly string[] = [
  'top-level-keys: none',
  'league-keys: absent',
  'standings:',
  '  standings-keys: absent',
  '  results: not-array',
  '  entry-keys: none',
  'new_entries: absent',
  'pagination: page=absent has_next=absent total_pages=absent',
];

function keyTypeList(obj: Record<string, unknown>): string {
  const keys = Object.keys(obj).sort();
  if (keys.length === 0) return 'none';
  return keys.map((key) => `${key}:${jsonType(obj[key])}`).join(', ');
}

function entryKeysValue(entries: readonly unknown[]): string {
  const entryTypes = new Map<string, Set<string>>();
  for (const entry of entries) {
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
  const entryKeys = [...entryTypes.keys()].sort();
  if (entryKeys.length === 0) return 'none';
  return entryKeys
    .map((key) => `${key}:${[...(entryTypes.get(key) ?? [])].sort().join('|')}`)
    .join(', ');
}

function structureLines(body: unknown): string[] {
  if (!isRecord(body)) {
    return [...DEGRADED_LINES];
  }

  const topLevelKeys = Object.keys(body).sort();
  const topLevelLine =
    topLevelKeys.length > 0
      ? `top-level-keys: ${topLevelKeys.join(', ')}`
      : 'top-level-keys: none';

  const league = body['league'];
  const leagueLine = !('league' in body)
    ? 'league-keys: absent'
    : isRecord(league)
      ? `league-keys: ${keyTypeList(league)}`
      : `league-keys: ${jsonType(league)}`;

  const standingsRaw = body['standings'];
  const standingsObj = isRecord(standingsRaw) ? standingsRaw : null;
  const standingsKeysLine = !('standings' in body)
    ? '  standings-keys: absent'
    : standingsObj
      ? `  standings-keys: ${keyTypeList(standingsObj)}`
      : `  standings-keys: ${jsonType(standingsRaw)}`;

  const resultsRaw = standingsObj ? standingsObj['results'] : standingsRaw;
  const results = Array.isArray(resultsRaw) ? resultsRaw : null;
  const resultsLine = results
    ? `  results: array length=${results.length}`
    : '  results: not-array';
  const entryKeysLine = `  entry-keys: ${entryKeysValue(results ?? [])}`;

  const newEntries = body['new_entries'];
  const newEntriesLine = !('new_entries' in body)
    ? 'new_entries: absent'
    : Array.isArray(newEntries)
      ? `new_entries: array length=${newEntries.length}`
      : isRecord(newEntries)
        ? `new_entries: object keys=${keyTypeList(newEntries)}`
        : `new_entries: ${jsonType(newEntries)}`;

  const paginationObj = isRecord(body['pagination']) ? body['pagination'] : null;
  const paginationField = (
    key: string,
    expected: 'number' | 'boolean',
  ): string => {
    const source =
      standingsObj && key in standingsObj ? standingsObj : paginationObj;
    return scalarField(source, key, expected);
  };
  const paginationLine = `pagination: page=${paginationField('page', 'number')} has_next=${paginationField('has_next', 'boolean')} total_pages=${paginationField('total_pages', 'number')}`;

  return [
    topLevelLine,
    leagueLine,
    'standings:',
    standingsKeysLine,
    resultsLine,
    entryKeysLine,
    newEntriesLine,
    paginationLine,
  ];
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
  const lines = hasBody ? structureLines(body) : [...DEGRADED_LINES];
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
