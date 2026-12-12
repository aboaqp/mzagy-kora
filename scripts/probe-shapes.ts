// Shape probe — owner-run only (agents never run this script).
// Usage: npx tsx scripts/probe-shapes.ts <teamId>
// Probes exactly two endpoints, in order, continuing past failures:
//   1. entry/<teamId>/
//   2. bootstrap-static/
// Output is structural metadata ONLY: status/content-type, sorted key
// names with JSON types (depth 2), array lengths, and — for bootstrap
// events only — the index, numeric id and true boolean flags of flagged
// events. Scalar values are never printed (type names only), and no
// names, points, totals or other values from events/entry are printed.
// Non-2xx or unparseable bodies degrade to a status-only line.
// Goal: field discovery for REQ-022 (entry overall-points field name
// and type) and REQ-024 (bootstrap events round-state boolean fields).

const BASE_URL = 'https://fantasy.premierleague.com/api/';
const TIMEOUT_MS = 10_000;
const USER_AGENT = 'mzagy-kora/0.1 (+167242025+Mlesh7l@users.noreply.github.com)';

function usage(): never {
  console.error('Usage: npx tsx scripts/probe-shapes.ts <teamId>');
  process.exit(1);
}

function parseTeamId(): number {
  const args = process.argv.slice(2);
  if (args.length !== 1) {
    usage();
  }
  const teamIdArg = args[0];
  if (teamIdArg === undefined || !/^[0-9]+$/.test(teamIdArg)) {
    usage();
  }
  const teamId = Number(teamIdArg);
  if (!Number.isSafeInteger(teamId) || teamId <= 0) {
    usage();
  }
  return teamId;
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

// Bootstrap special case: one line listing every event entry carrying
// any boolean field set to true, as "index=<i> id=<number> <key>=true".
// Event id and boolean flag names are structural public data; nothing
// else from events is printed (no names, points or totals).
function flaggedEventsLine(body: unknown): string {
  if (!isRecord(body)) return 'flagged-events: none';
  const events = body['events'];
  if (!Array.isArray(events)) return 'flagged-events: none';

  const segments: string[] = [];
  events.forEach((entry, index) => {
    if (!isRecord(entry)) return;
    const flags = Object.keys(entry)
      .sort()
      .filter((key) => entry[key] === true)
      .map((key) => `${cleanKey(key)}=true`);
    if (flags.length === 0) return;
    const id = entry['id'];
    const idPart = typeof id === 'number' ? `id=${id}` : 'id=absent';
    segments.push(`index=${index} ${idPart} ${flags.join(' ')}`);
  });

  return segments.length > 0
    ? `flagged-events: ${segments.join(' ')}`
    : 'flagged-events: none';
}

async function probe(path: string, isBootstrap: boolean): Promise<void> {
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
  if (isBootstrap) {
    console.log(flaggedEventsLine(body));
  }
}

async function main(): Promise<void> {
  const teamId = parseTeamId();
  await probe(`entry/${teamId}/`, false);
  await probe('bootstrap-static/', true);
}

main().catch(() => {
  process.exitCode = 1;
});
