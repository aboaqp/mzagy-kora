import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Offline verification for rules/2026-27.json (phase R). Makes no network calls.
// Recomputes snapshot SHA-256 values against rules/snapshots/index.json and
// checks the D-09 field structure and required-field presence.

const scriptDir = dirname(fileURLToPath(import.meta.url));
const rootDir = join(scriptDir, "..");
const rulesDir = join(rootDir, "rules");
const snapshotsDir = join(rulesDir, "snapshots");

const OFFICIAL_HOSTS = new Set(["fantasy.premierleague.com", "www.premierleague.com"]);
const STATUSES = new Set(["verified", "not_found", "conflict"]);

const REQUIRED_PATHS = [
  "season",
  "squad.size",
  "squad.maxPlayersPerClub",
  "squad.positionQuotas",
  "squad.startingXIFormationRules",
  "budget.initial",
  "sellingPrice.rule",
  "transfers.freePerGameweek",
  "transfers.rollover",
  "transfers.hitPoints",
  "chips.list",
  "captain.multiplier",
  "captain.viceCaptainRule",
  "autoSubs.rule",
  "deadlines.rule",
] as const;

interface SnapshotEntry {
  id: string;
  file: string;
  url: string;
  sha256: string;
  retrievedAt: string;
  httpStatus: number;
}

interface RuleField {
  value: unknown;
  status: string;
  sourceUrl: string | null;
  quote: string | { url: string; quote: string }[] | null;
}

const errors: string[] = [];

function fail(message: string): void {
  errors.push(message);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalize(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function isOfficialUrl(url: string): boolean {
  try {
    return OFFICIAL_HOSTS.has(new URL(url).hostname);
  } catch {
    return false;
  }
}

function parseJsonFile(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, "utf8")) as unknown;
  } catch (error) {
    fail(`Cannot parse JSON at ${path}: ${error instanceof Error ? error.message : String(error)}`);
    return null;
  }
}

const indexRaw = parseJsonFile(join(snapshotsDir, "index.json"));
const rulesRaw = parseJsonFile(join(rulesDir, "2026-27.json"));

const snapshots: SnapshotEntry[] = [];
const snapshotTextByUrl = new Map<string, string>();

if (!Array.isArray(indexRaw) || indexRaw.length === 0) {
  fail("rules/snapshots/index.json must be a non-empty array");
} else {
  for (const entry of indexRaw) {
    if (!isRecord(entry)) {
      fail("Snapshot index entry is not an object");
      continue;
    }
    const snap = entry as unknown as SnapshotEntry;
    if (
      typeof snap.id !== "string" ||
      typeof snap.file !== "string" ||
      typeof snap.url !== "string" ||
      typeof snap.sha256 !== "string" ||
      typeof snap.retrievedAt !== "string"
    ) {
      fail(`Snapshot entry missing required keys: ${JSON.stringify(entry)}`);
      continue;
    }
    snapshots.push(snap);
    if (!isOfficialUrl(snap.url)) fail(`Snapshot ${snap.id}: non-official URL ${snap.url}`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(snap.retrievedAt)) {
      fail(`Snapshot ${snap.id}: retrievedAt is not an ISO date: ${snap.retrievedAt}`);
    }
    let buffer: Buffer;
    try {
      buffer = readFileSync(join(snapshotsDir, snap.file));
    } catch {
      fail(`Snapshot ${snap.id}: missing file ${snap.file}`);
      continue;
    }
    const recomputed = createHash("sha256").update(buffer).digest("hex");
    if (recomputed !== snap.sha256) {
      fail(`Snapshot ${snap.id}: sha256 mismatch (index ${snap.sha256}, recomputed ${recomputed})`);
    }
    snapshotTextByUrl.set(snap.url, normalize(buffer.toString("utf8")));
    console.log(`snapshot ${snap.id}: sha256 OK (${recomputed})`);
  }
}

function collectFields(node: unknown, path: string, out: Map<string, RuleField>): void {
  if (!isRecord(node)) return;
  if ("status" in node) {
    out.set(path, node as unknown as RuleField);
    return;
  }
  for (const [key, value] of Object.entries(node)) {
    collectFields(value, path === "" ? key : `${path}.${key}`, out);
  }
}

const fields = new Map<string, RuleField>();
if (isRecord(rulesRaw)) {
  collectFields(rulesRaw, "", fields);
} else if (rulesRaw !== null) {
  fail("rules/2026-27.json root must be an object");
}

for (const required of REQUIRED_PATHS) {
  if (!fields.has(required)) fail(`Required field missing: ${required}`);
}

const season = fields.get("season");
if (season && season.status === "verified" && season.value !== "2026/27") {
  fail(`season.value must equal "2026/27", got ${JSON.stringify(season.value)}`);
}

for (const [path, field] of fields) {
  const keys = Object.keys(field).sort().join(",");
  if (keys !== "quote,sourceUrl,status,value") {
    fail(`${path}: field keys must be exactly value/status/sourceUrl/quote, got ${keys}`);
    continue;
  }
  if (!STATUSES.has(field.status)) {
    fail(`${path}: invalid status ${JSON.stringify(field.status)}`);
    continue;
  }
  if (field.status === "verified") {
    if (field.value === null) fail(`${path}: verified field has null value`);
    if (typeof field.sourceUrl !== "string" || !isOfficialUrl(field.sourceUrl)) {
      fail(`${path}: verified field sourceUrl is not an official URL`);
    } else {
      const text = snapshotTextByUrl.get(field.sourceUrl);
      if (text === undefined) {
        fail(`${path}: no snapshot indexed for sourceUrl ${field.sourceUrl}`);
      } else if (typeof field.quote !== "string" || field.quote.trim() === "") {
        fail(`${path}: verified field quote must be a non-empty string`);
      } else if (!text.includes(normalize(field.quote))) {
        fail(`${path}: quote is not present verbatim in snapshot for ${field.sourceUrl}`);
      }
    }
  } else if (field.status === "not_found") {
    if (field.value !== null) fail(`${path}: not_found field must have null value`);
    if (field.quote !== null) fail(`${path}: not_found field must have null quote`);
  } else {
    if (field.value !== null) fail(`${path}: conflict field must have null value`);
    if (!Array.isArray(field.quote) || field.quote.length < 2) {
      fail(`${path}: conflict field quote must be an array of at least two {url, quote} entries`);
    } else {
      for (const item of field.quote) {
        if (!isOfficialUrl(item.url)) {
          fail(`${path}: conflict quote URL is not official: ${item.url}`);
          continue;
        }
        const text = snapshotTextByUrl.get(item.url);
        if (text === undefined) {
          fail(`${path}: no snapshot indexed for conflict URL ${item.url}`);
        } else if (!text.includes(normalize(item.quote))) {
          fail(`${path}: conflict quote is not present verbatim in snapshot for ${item.url}`);
        }
      }
    }
  }
  console.log(`field ${path}: ${field.status}`);
}

if (errors.length > 0) {
  console.error(`FAIL: ${errors.length} problem(s)`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}
console.log(
  `PASS: ${snapshots.length} snapshots hash-verified, ${fields.size} rule fields structurally valid, ${REQUIRED_PATHS.length} required fields present.`,
);
