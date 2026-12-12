// Gameweek shape probe — owner-run only (agents never run this script).
// Usage: npx tsx scripts/probe-gameweek.ts <teamId> <gameweek>
// Probes exactly three endpoints, sequentially, continuing past
// failures:
//   1. entry/<teamId>/event/<gameweek>/picks/
//   2. event/<gameweek>/live/
//   3. entry/<teamId>/history/
// Run it with a FINISHED gameweek (e.g. the finished+checked GW14
// observed by probe-shapes) so picks/live data exists to describe.
// Output is structural metadata ONLY: status/content-type, sorted key
// names with JSON types (depth 2), array lengths, and for live the
// union of keys inside elements[].stats with types. Scalar values are
// never printed (type names only): no player/team names, no points, no
// picks element numbers, and no other values ever reach stdout — by
// construction only keys, types and lengths are printed.
// Non-2xx or unparseable bodies degrade to a status-only line.
// Goal: field discovery for the M3 gate (picks + live shapes, plus the
// history entry shape still unknown after P0/probe-shapes).

const BASE_URL = 'https://fantasy.premierleague.com/api/';
const TIMEOUT_MS = 10_000;
const USER_AGENT = 'mzagy-kora/0.1 (+167242025+Mlesh7l@users.noreply.github.com)';

function usage(): never {
  console.error(
    'Usage: npx tsx scripts/probe-gameweek.ts <teamId> <gameweek>',
  );
  process.exit(1);
}

function parseArgs(): { teamId: number; gameweek: number } {
  const args = process.argv.slice(2);
  if (args.length !== 2) {
    usage();
  }
  const [teamIdArg, gameweekArg] = args;
  if (
    teamIdArg === undefined ||
    gameweekArg === undefined ||
    !/^[0-9]+$/.test(teamIdArg) ||
    !/^[0-9]+$/.test(gameweekArg)
  ) {
    usage();
  }
  const teamId = Number(teamIdArg);
  const gameweek = Number(gameweekArg);
  if (
    !Number.isSafeInteger(teamId) ||
    teamId <= 0 ||
    !Number.isSafeInteger(gameweek) ||
    gameweek < 1 ||
    gameweek > 38
  ) {
    usage();
  }
  return { teamId, gameweek };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function jsonType(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

function cleanKey(key: string): string {
  return key.replace(/[\r\n]+/g, ' ');
}

// Sorted "key:type" list for one object (types only, never values).
function keyTypeList(obj: Record<string, unknown>): string {
  const keys = Object.keys(obj).sort();
  if (keys.length === 0) return 'none';
  return keys
    .map((key) => `${cleanKey(key)}:${jsonType(obj[key])}`)
    .join(', ');
}

// Sorted union of keys across array entries, each with the union of
// JSON types observed for that key ("key:type|type").
function itemKeysValue(entries: readonly unknown[]): string {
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
    .map(
      (key) =>
        `${cleanKey(key)}:${[...(entryTypes.get(key) ?? [])].sort().join('|')}`,
    )
    .join(', ');
}

// Generic depth-2 descriptor for a parsed top-level object body.
function describeBody(body: unknown): string[] {
  if (!isRecord(body)) {
    return ['top-level-keys: none'];
  }

  const topLevelKeys = Object.keys(body).sort();
  const lines: string[] = [
    topLevelKeys.length > 0
      ? `top-level-keys: ${topLevelKeys.map(cleanKey).join(', ')}`
      : 'top-level-keys: none',
  ];

  for (const key of topLevelKeys) {
    const value = body[key];
    const label = cleanKey(key);
    if (Array.isArray(value)) {
      lines.push(`${label}: array length=${value.length}`);
      lines.push(`${label}-item-keys: ${itemKeysValue(value)}`);
    } else if (isRecord(value)) {
      lines.push(`${label}-keys: ${keyTypeList(value)}`);
    } else {
      // Scalar (including null): type name only, never the value.
      lines.push(`${label}: ${jsonType(value)}`);
    }
  }

  return lines;
}

// Live special case: sorted union of keys inside elements[].stats
// with JSON types (types only — no element ids, points or any values).
function elementsStatsKeysLine(body: unknown): string {
  if (!isRecord(body)) return 'elements-stats-keys: none';
  const elements = body['elements'];
  if (!Array.isArray(elements)) return 'elements-stats-keys: none';

  const statsEntries: unknown[] = [];
  for (const element of elements) {
    if (!isRecord(element)) continue;
    const stats = element['stats'];
    if (isRecord(stats)) {
      statsEntries.push(stats);
    }
  }
  return `elements-stats-keys: ${itemKeysValue(statsEntries)}`;
}

async function probe(path: string, isLive: boolean): Promise<void> {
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
  if (!hasBody) {
    // Non-2xx / network / timeout / unparseable: status-only line.
    return;
  }
  for (const line of describeBody(body)) {
    console.log(line);
  }
  if (isLive) {
    console.log(elementsStatsKeysLine(body));
  }
}

async function main(): Promise<void> {
  const { teamId, gameweek } = parseArgs();
  await probe(`entry/${teamId}/event/${gameweek}/picks/`, false);
  await probe(`event/${gameweek}/live/`, true);
  await probe(`entry/${teamId}/history/`, false);
}

main().catch(() => {
  process.exitCode = 1;
});
