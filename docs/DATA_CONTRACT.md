# DATA_CONTRACT — MZAGY KORA (M1 + M2 leagues route)

Same-origin proxy: Cloudflare Pages Functions catch-all under `functions/api/`
(`functions/api/[[path]].ts`), mounted at `/api/*`. Upstream base:
`https://fantasy.premierleague.com/api/`. The proxy never forwards the raw
client path upstream: it rebuilds the upstream URL from validated segments.

## Verification status

Every route below except `leagues-classic/{leagueId}/standings/` is
**UNVERIFIED**. Source: P0 probe, owner-run 2026-12-11 (completed
gameweek 14) — all 8 probed endpoints returned status 200 with
content-type `application/json`. No response bodies or shapes were
captured (by design), so no field of those responses is verified.
M1 therefore ships provisional zod schemas (see "Schema" column), builds
and tests the proxy and add flow against mocks only, makes no live FPL
calls, and shows no UI field beyond team ID + nickname. The M2 leagues
route is the exception: its shape is VERIFIED (D-34, owner-run probe v2,
league 83, pages 1–5, 2026-12-12 — see "leagues-classic standings"
below), so its zod schema is built from that recorded structure.

Update (owner preview smoke, after demo-range fix `60a6bd5`): the deployed
Pages Function and the real-mode entry add-flow were live-verified by the
owner on the preview deployment (`main.mzagy-kora.pages.dev`) —
owner-reported success end-to-end with no response bodies recorded; the
saved team renders only the local fallback, numeric ID, and local date,
as the unverified regime requires. Owner-observed response headers from
that deployment (`GET /api/entry/<teamId>/` on the real add): Status
200 OK; `Cache-Control: public, s-maxage=900`;
`Content-Type: application/json`; cf-ray present (edge MRS).
`cf-cache-status` was NOT supplied — no cache HIT is claimed, and
internal Cache API hit behaviour, `CF-Connecting-IP` keying, and
per-isolate limiter behaviour remain pending observations. The in-memory
limiter fallback stays not a hard guarantee. All shapes above stay
UNVERIFIED.

## Routes

Error codes on every route: `not_found` (upstream 404, also invalid
id/gw, non-allowlisted path, traversal markers),
`private_or_unavailable` (upstream 403), `rate_limited` (upstream 429 or
the local 60/minute limiter; `Retry-After` passed through when upstream
sends a valid value), `unavailable_source` (upstream 5xx/network/3xx/other
non-2xx, non-JSON 200 body, or concurrency queue timeout). Non-GET methods
return 405 `method_not_allowed` (see below). Error bodies are exactly
`{ "error": "<code>" }` — no stack traces, no upstream body. Success
returns the upstream JSON body with `Content-Type: application/json` and
our own `Cache-Control: public, s-maxage=<TTL>`; no other upstream header
is passed through. Non-2xx responses are never cached.

| Path pattern (under `/api/`) | Parameters & validation | TTL | Zod schema | Verification |
|---|---|---|---|---|
| `bootstrap-static/` | none; any query string → 404 | 3600 s | `bootstrapStaticSchema` (provisional) | UNVERIFIED (P0: 200 application/json, body not captured) |
| `entry/{id}/` | `id` digits only, integer 1..2147483647 (leading zeros normalised); invalid → 404 | 900 s | `entrySchema` (provisional; only `id` required) | UNVERIFIED (P0: 200 application/json, body not captured) |
| `entry/{id}/history/` | `id` as above | 900 s | `entryHistorySchema` (provisional) | UNVERIFIED (P0: 200 application/json, body not captured) |
| `entry/{id}/event/{gw}/picks/` | `id` as above; `gw` integer 1..38 | 900 s | `entryPicksSchema` (provisional) | UNVERIFIED (P0: 200 application/json, body not captured) |
| `entry/{id}/transfers/` | `id` as above | 900 s | `entryTransfersSchema` (provisional) | UNVERIFIED (P0: 200 application/json, body not captured) |
| `event/{gw}/live/` | `gw` integer 1..38 | 60 s | `liveSchema` (provisional) | UNVERIFIED (P0: 200 application/json, body not captured) |
| `fixtures/` and `fixtures/?event={gw}` | optional single `event` param, integer 1..38; any other/duplicated param → 404. Approved for M1 by D-40; **no fixtures UI in M1** | 3600 s | `fixturesSchema` (provisional) | UNVERIFIED (P0: 200 application/json for both forms, body not captured) |
| `leagues-classic/{leagueId}/standings/` | `leagueId` digits only, integer 1..2147483647 (leading zeros normalised); optional `page_standings` integer 1..5 — outside 1..5 (0, 6, non-integer) → 404 `not_found` with no upstream request; any extra query parameter is DROPPED before upstream (M2 choice); repeated `page_standings` uses the first value, the rest are dropped; absent `page_standings` uses the upstream default page. Added in M2 per D-34 | 900 s | `leagueStandingsSchema` (+ `leagueSchema`, `leagueStandingsEntrySchema`) — VERIFIED shape, see below | VERIFIED shape (owner-run probe v2, league 83, pages 1–5, all 200 application/json, 2026-12-12; D-34 recording in the section below) |

Not allowed (return 404, no upstream request): `dream-team/`
(M7, D-35), and every other path.

## leagues-classic standings — verified structure and M2 route (D-34)

Verification source: owner-run probe v2 (`scripts/probe-league.ts`, never
agent-run), league 83, pages 1–5, all 200 `application/json`, 2026-12-12.
Structure-only output (key names/types/array lengths/pagination scalars;
no entry or league values recorded).

Observed shape:

- Top-level keys: `last_updated_data`, `league`, `new_entries`, `standings`.
- `league` object keys (types): `admin_entry:null`, `closed:boolean`,
  `code_privacy:string`, `created:string`, `cup_league:null`,
  `has_cup:boolean`, `id:number`, `league_type:string`, `max_entries:null`,
  `name:string`, `rank:null`, `scoring:string`, `start_event:number`.
- `standings` object: `has_next:boolean`, `page:number` (echoed 1–5 as
  requested), `results` array length 50 on every probed page.
- Result entry keys (union across probed entries, types):
  `club_badge_src:null|string`, `entry:number`, `entry_name:string`,
  `event_total:number`, `last_rank:number`, `player_name:string`,
  `rank:number`, `rank_sort:number`, `total:number`.
- `new_entries` object keys: `has_next:boolean`, `page:number`,
  `results:array` (entry internals unprobed).
- Pagination: `total_pages` ABSENT in `standings`; rely on `has_next`
  plus the D-34 cap of 5 pages (`has_next` was still true at page 5).

Caveats: league fields observed `null` in this sample (`admin_entry`,
`cup_league`, `max_entries`, `rank`; `club_badge_src` null|string across
entries) may be non-null in other leagues — types above are this probe's
observations, not guarantees. `last_updated_data` type/shape was not
probed (top-level presence only). `new_entries` entry internals were
unprobed (only its `{has_next, page, results}` object keys observed).

Route (implemented in M2):

- Path: `leagues-classic/{leagueId}/standings/` under `/api/`, rebuilt
  from validated segments like every other route (D-34).
- Validation: `leagueId` digits only, integer 1..2147483647 (leading
  zeros normalised); `page_standings` optional, integer 1..5. A page
  outside 1..5 returns 404 `not_found` with no upstream request.
- Query handling: `page_standings` is the ONLY query parameter sent
  upstream. Any extra query parameter is dropped before the upstream
  call (never forwarded, never an error). A repeated `page_standings`
  uses the first value and drops the rest (M2 choice). Absent
  `page_standings` requests the upstream default page.
- TTL: 900 s (`Cache-Control: public, s-maxage=900` on success).
- Zod schema: `leagueStandingsSchema` in `src/data/schemas.ts`
  (with `leagueSchema` and `leagueStandingsEntrySchema`). Entry is the
  observed 9-key union with `club_badge_src` null|string (tolerated,
  not rendered in M2); league `admin_entry` / `cup_league` /
  `max_entries` / `rank` are nullable-optional as sampled;
  `total_pages` is absent and never expected — paging uses
  `standings.has_next` with the D-34 cap of 5.
- Error codes: the general list above (`not_found`,
  `private_or_unavailable`, `rate_limited`, `unavailable_source`,
  `method_not_allowed`).
- Verification source: owner-run probe v2 (`scripts/probe-league.ts`,
  never agent-run), league 83, pages 1–5, all 200 `application/json`,
  2026-12-12 (D-34 recording). `dream-team/` stays out (M7, D-35).

## Method handling

`method_not_allowed` — returned with status 405 and body
`{ "error": "method_not_allowed" }` for any non-GET request, before
allowlist matching. This code is new in M1 (not in contract section 4.3)
and is listed here, in `functions/api/[[path]].ts`, and in the M1 report.

## Path safety

Before matching, the raw path is rejected (404 `not_found`) if it contains
`..`, `%`, `\`, `//`, or control characters. Encoded/traversal forms
therefore never reach matching or upstream. (Edge runtimes may normalise
dot segments before the function runs; the rebuilt-from-segments upstream
URL keeps the allowlist authoritative either way.)

## Upstream requests

- Method `GET`, redirects treated as non-2xx (`redirect: manual`, 3xx →
  `unavailable_source`).
- Headers: exactly one — `User-Agent: mzagy-kora/0.1 (+167242025+Mlesh7l@users.noreply.github.com)`
  (D-25b). No cookies, authorization, or other client headers are forwarded.
- Retries (D-31): up to 3 attempts total for network errors and 5xx;
  never for 4xx (including 429). Backoff chosen in M1: 250 ms, then 500 ms.
- On upstream 429 the proxy returns `rate_limited` and passes through a
  valid upstream `Retry-After` value unchanged.

## Limits

- Rate limit: 60 requests/minute per client IP (`CF-Connecting-IP`),
  fixed window; the 61st request returns 429 `rate_limited` with
  `Retry-After`. Mode used in M1: **in-memory fallback** (per-isolate
  map). The `RATE_LIMITER` binding API could not be confirmed without an
  unapproved Cloudflare types package, so per the M1 stop condition the
  fallback is used whether or not the binding exists. It does not persist
  across isolates and is not a hard guarantee.
- Concurrency: at most 4 upstream requests in flight per isolate. A
  request that waits longer than 5 seconds for a slot returns 503
  `unavailable_source` (the 5-second value is an M1 choice, not in
  `DECISIONS.md`).
- Cache: Cache API where available (`caches.default`), keyed by the
  canonical upstream URL, honouring `s-maxage` from the stored response;
  a no-op (skip) when the Cache API is unavailable. Only 200 JSON
  responses are stored. (Edge observation of Cache API behaviour on the
  preview is still pending — see Verification status.)

## Client side (src/data)

- TanStack Query reads: teams list and data-mode preference from Dexie;
  entry validation on add via mutation → `fetchValidated` →
  `entrySchema`. Every response is zod-validated before UI use; a failed
  validation maps to `unavailable_source` and saves nothing (route and
  status only are kept on the error, never the body).
- Providers: `real` (default; calls `/api/entry/{id}/` through the proxy)
  and `demo` (local synthetic entry; label `Demo data. Not from FPL.`).
  Demo team IDs use the reserved range **2000000000 and above** (near the
  parser ceiling 2147483647; real sequential IDs in the millions cannot
  reach it):
  demo IDs are never sent to the real proxy, and real-mode adds of demo
  IDs are refused. Demo data contains no real team names, player names,
  or real IDs.
- Team ID parsing (pure): trim, Arabic-Indic (U+0660–U+0669) and Extended
  Arabic-Indic (U+06F0–U+06F9) digits normalised to Western digits,
  digits only, positive safe integer ≤ 2147483647. Typed errors:
  `empty`, `not_integer`, `out_of_range`. Leading zeros are **accepted
  and normalised** (`000123` → 123; `000` → out_of_range) — M1 choice,
  tested in `src/teams/parseTeamId.test.ts`.
- Nickname: optional, trimmed, max 40 code points; blank → null.
- Groups (M2, local only): Dexie v2 `groups` (auto `id`, `name`,
  timestamps, index `name`) and `groupTeams` (compound primary key
  `[groupId+teamId]`, `createdAt`, index `teamId`). Creating, renaming,
  deleting groups and assigning/unassigning teams are local IndexedDB
  writes only — no FPL request is ever made for a group (D-18/D-19).
  Group names: trimmed, 1–40 code points, unique on a comparison key of
  the trimmed name lowercased with `toLowerCase()` (Latin letters
  case-insensitive; Arabic compares exactly — rule stated in
  `src/groups/groupName.ts`). Deleting a group removes the group and
  its memberships only; removing a team also removes its memberships
  (M2 choice, transactional in the teams repository).
- Public leagues (M2, D-34): Dexie v2 `publicLeagues` (`leagueId` PK,
  optional cached `name` from `league.name` when standings are fetched,
  timestamps). Add flow is validate-before-save like teams: parse with
  the M1 numeric parser (no demo-range logic — league IDs are not team
  IDs), reject local duplicates, fetch standings page 1 via
  `fetchLeagueStandings`, then save. Standings pages themselves are
  not stored locally; they are fetched through the proxy and validated
  with `leagueStandingsSchema` before use.

## UI fields depending on UNVERIFIED data

M1 regime unchanged for teams: the Teams UI shows only the numeric team
ID and the local nickname (plus locally generated `createdAt`), exactly
because every upstream field — including the official team `name` in
`entry/{id}/` — is UNVERIFIED. The provisional `entrySchema` accepts an
optional `name`, but no screen renders it; official team names stay
hidden until the shape is verified.

M2 fallbacks for UNVERIFIED fields (fields are never guessed):

- Dashboard overall-points aggregate: the overall-points field in
  `entry/{id}/` is UNVERIFIED, so the aggregate shows "Not available
  yet" and no sum is computed in the DOM. The pure aggregation
  (`src/dashboard/aggregate.ts`) is unit-tested with hand-calculated
  fixtures behind this gate and is not wired to any production field.
- Dashboard round state: round-state fields in `bootstrap-static/` are
  UNVERIFIED, so the dashboard shows "Round state unavailable" and
  never derives a state from dates. "Live" can appear only from an
  explicitly verified source flag (`src/dashboard/roundState.ts`);
  production passes no such source.
- Public-league standings ARE verified (D-34) and are rendered from
  `leagueStandingsSchema`, except `club_badge_src`, which the schema
  tolerates but M2 does not render (no badge images this phase).
