# DATA_CONTRACT — MZAGY KORA (M1 + M2 + M3 + M4 + M5)

Same-origin proxy: Cloudflare Pages Functions catch-all under `functions/api/`
(`functions/api/[[path]].ts`), mounted at `/api/*`. Upstream base:
`https://fantasy.premierleague.com/api/`. The proxy never forwards the raw
client path upstream: it rebuilds the upstream URL from validated segments.

## Verification status

Most fields below remain **UNVERIFIED**. Source: P0 probe, owner-run
2026-12-11 (completed gameweek 14) — all 8 probed endpoints returned
status 200 with content-type `application/json`. No response bodies or
shapes were captured by P0 (by design). Recorded verifications since:
(1) `leagues-classic/{leagueId}/standings/` shape VERIFIED (D-34,
owner-run probe v2, league 83, pages 1–5, 2026-12-12 — see
"leagues-classic standings" below); (2) `entry/{id}/`
`summary_overall_points` (number, top-level) VERIFIED (owner-run
probe-shapes, 2026-12-12 — see "Verified fields (owner probe-shapes,
2026-12-12)" below; all other entry fields stay tolerated/unverified
and the official entry `name` is still never rendered); (3)
`bootstrap-static/` events round-state booleans (`is_current`,
`is_next`, `is_previous`, `finished`, `data_checked`) VERIFIED (same
probe-shapes run, with the observed season pattern recorded below;
all other bootstrap fields stay tolerated/unverified); (4)
`entry/<teamId>/event/<gw>/picks/`, `event/<gw>/live/` and
`entry/<teamId>/history/` shapes VERIFIED (owner-run probe-gameweek,
finished GW14, all 200 `application/json`, 2026-12-12 — see "Verified
shapes (owner probe-gameweek, 2026-12-12)" below; teamId is recorded
only as `<teamId>`, entry/league VALUES were never recorded anywhere,
and the picks/live/history zod schemas were tightened to these
VERIFIED fields in M3 — see "Verified shapes (owner probe-gameweek)"
below for the exact required/tolerated split); (5)
`entry/<teamId>/transfers/` shape VERIFIED (owner-run probe-transfers,
200 `application/json`, 2026-12-12, structure only — see "Verified
shape (owner probe-transfers, 2026-12-12)" below; `entryTransfersSchema`
tightened to that structure in M5); (6) `bootstrap-static/` `elements[]` player fields
(`element_type`, `team`, `now_cost`, `web_name`/`name`) and
`element_types[]` `singular_name` VERIFIED, types only (same
probe-shapes run — see "Verified fields" below; consumed by the M5
engine through the strict parser in `src/planner/playerMetadata.ts`).
Everything else keeps the M1 provisional-schema
regime: mocks only in tests, no live FPL calls by agents, no UI on
unverified fields.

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
limiter fallback stays not a hard guarantee. Other shapes above stay
UNVERIFIED (verified-field exceptions are recorded at the top).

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
| `bootstrap-static/` | none; any query string → 404 | 3600 s | `bootstrapStaticSchema` (+ `bootstrapEventSchema`: per-event `id` + five round-state booleans required, rest tolerated; `elements[]`/`element_types[]` tolerated since M3) | Round-state fields VERIFIED (owner probe-shapes 2026-12-12; observed pattern below). Player fields VERIFIED, types only (same probe-shapes run; see "Verified fields" below): `elements[]` `element_type` (position), `team` (club id), `now_cost` (price), `web_name`/`name` display lookup, `element_types[]` `singular_name` — all other fields UNVERIFIED |
| `entry/{id}/` | `id` digits only, integer 1..2147483647 (leading zeros normalised); invalid → 404 | 900 s | `entrySchema` (`id` + `summary_overall_points` finite number required; rest tolerated, `name` never rendered) | `summary_overall_points` VERIFIED (owner probe-shapes 2026-12-12) — all other fields UNVERIFIED |
| `entry/{id}/history/` | `id` as above | 900 s | `entryHistorySchema` (+ `entryHistoryCurrentEntrySchema`: `current[]` requires `event` + `points` + `total_points` + `event_transfers_cost` numbers — `points` required added in M4 on current[] only; the picks `entry_history` schema `entryHistoryEntrySchema` keeps the M3 set without `points`; `past`/`chips` tolerated) — VERIFIED fields tightened in M3, `points` tightened in M4 | VERIFIED structure (owner probe-gameweek, finished GW14, 2026-12-12; see "Verified shapes (owner probe-gameweek)" below). M4 chart fields recorded in "History chart (M4)" below |
| `entry/{id}/event/{gw}/picks/` | `id` as above; `gw` integer 1..38 | 900 s | `entryPicksSchema` (`picks[]` requires `element`/`element_type`/`position` numbers, `is_captain`/`is_vice_captain` booleans, `multiplier` number; `entry_history` requires `event`/`total_points`/`event_transfers_cost`; `active_chip` tolerated unknown and never interpreted; `automatic_subs` array of unknown, tolerated and IGNORED) — VERIFIED fields tightened in M3 | VERIFIED structure (owner probe-gameweek, finished GW14, 2026-12-12; see "Verified shapes (owner probe-gameweek)" below) |
| `entry/{id}/transfers/` | `id` as above | 900 s | `entryTransfersSchema` (tightened in M5: `element_in`/`element_out`/`event` finite numbers required per item; `element_in_cost`/`element_out_cost`/`entry` numbers and `time` string tolerated when present, costs never interpreted — units unprobed) | VERIFIED structure (owner probe-transfers, 2026-12-12, structure only, teamId recorded only as `<teamId>`; see "Verified shape (owner probe-transfers, 2026-12-12)" below) |
| `event/{gw}/live/` | `gw` integer 1..38 | 60 s | `liveSchema` (`elements[]` requires `id` number + `stats` object with `total_points` number, `played` boolean, `minutes` number; `yellow_cards`/`red_cards` tolerated numbers; rest tolerated) — VERIFIED fields tightened in M3 | VERIFIED structure (owner probe-gameweek, finished GW14, 2026-12-12; see "Verified shapes (owner probe-gameweek)" below) |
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

## Verified fields (owner probe-shapes, 2026-12-12)

Source: owner-run `scripts/probe-shapes.ts <teamId>` output, 2026-12-12
(agents never run probe scripts). Structural metadata only (key names,
JSON types, array lengths, flagged-event booleans); no values recorded
beyond the event ids/flags the probe is designed to print.

`entry/{id}/` (top level, observed types):

- `summary_overall_points`: number — VERIFIED and REQUIRED by
  `entrySchema` (finite). This is the only entry field the dashboard
  aggregate reads. A body missing it (or with a non-number) fails
  validation as `unavailable_source` and that team counts as missing.
- Also observed as numbers (tolerated, unused): `summary_event_points`,
  `summary_event_rank`, `summary_overall_rank`, `current_event`,
  `started_event`, `id`.
- `name`: string — observed, tolerated by the schema, but NEVER
  rendered anywhere (M1 regime; official team names stay hidden).

`bootstrap-static/` `events[]` (per-event observed types):

- `id`: number; `is_current`, `is_next`, `is_previous`, `finished`,
  `data_checked`: boolean — VERIFIED and REQUIRED per event by
  `bootstrapEventSchema`. Also observed (tolerated, unused):
  `can_enter`, `can_manage`, `released` booleans.
- Observed pattern 2026-12-12 (league-independent season state):
  GW1–14 `finished` + `data_checked` (GW14 also `is_previous`), GW15
  `is_current` only, GW16 `is_next` + `can_enter`/`can_manage`,
  GW17–38 released only.
- Resolver (`src/dashboard/roundState.ts`, pure, no dates consulted):
  current event `finished && data_checked` → finished;
  `finished && !data_checked` → finished_points_pending;
  `is_current && !finished` → live; `is_next` (no current) → upcoming;
  otherwise finished-rules fallback over any finished event, else
  unavailable. On bootstrap query error or schema failure the
  dashboard keeps "Round state unavailable" and never shows "live"
  (D-21: live only from the validated `is_current` flag).

`bootstrap-static/` `elements[]` + `element_types[]` (player fields,
VERIFIED types only, same probe-shapes run 2026-12-12; no values
recorded anywhere — no ids, names or prices beyond key/type metadata):

- `elements[]`: `element_type`: number (position), `team`: number
  (club id), `now_cost`: number (price), and the `web_name`/`name`
  keys for display lookup (`web_name` already used since M3 with the
  element-id fallback when a name is absent).
- `element_types[]`: `singular_name` for position labels (already
  tolerated/used since M3 for the name/position lookup).
- Schema status: these fields stay tolerated/optional in
  `bootstrapStaticSchema` (M3, unchanged for the M2/M3 uses). The M5
  engine reads them only through the strict parser
  `parsePlayerMetadata` (`src/planner/playerMetadata.ts`), which
  requires `id`, `element_type`, `team`, `now_cost` and `web_name`
  per element and resolves position from `element_types[]`
  `singular_name`; elements failing any requirement are omitted
  and the affected engine checks report not_checked. Units were
  recorded as types only: the engine works end-to-end in bootstrap
  `now_cost` units, and the planner display formats `now_cost / 10`
  as £m — the tenths scale itself was not probed (see M5 handoff).

## Verified shape (owner probe-transfers, 2026-12-12)

Source: owner-run `scripts/probe-transfers.ts <teamId>` output
(agents never run probe scripts), `GET entry/<teamId>/transfers/` ->
200 `application/json`, 2026-12-12. Structure only (key names, JSON
types, array length); the teamId is recorded here only as `<teamId>`
and entry VALUES were never recorded anywhere.

- Top level: array, length 52 in this sample (sample only — not a
  schema constraint; other teams/seasons will differ).
- Item keys/types (union across items): `element_in`: number,
  `element_in_cost`: number, `element_out`: number,
  `element_out_cost`: number, `entry`: number, `event`: number,
  `time`: string.
- `event` semantics: recorded as the gameweek in which the transfer
  was made, for D-23 Free Hit baseline usage (the baseline excludes
  transfers made during Free Hit gameweeks). The probe itself records
  only the key name and its number type; the semantics above are the
  recorded D-23 usage, with no values probed.
- Caveats: cost units were NOT probed (`element_in_cost` /
  `element_out_cost` are recorded as number types only — no unit or
  scale is claimed); `time` values and element/entry values were
  never recorded (types/keys/lengths only, by probe design).
- Schema status: tightened in M5 — `entryTransfersSchema` requires
  `element_in`, `element_out` and `event` numbers per item and
  tolerates `entry`/`element_in_cost`/`element_out_cost` numbers
  and `time` string when present. Cost values are never
  interpreted (units unprobed). Sample length 52 is not enforced.

## Verified shapes (owner probe-gameweek, 2026-12-12)

Source: owner-run `scripts/probe-gameweek.ts <teamId> <gameweek>`
output, finished GW14, all three endpoints 200 `application/json`,
2026-12-12 (agents never run probe scripts; structure only — key
names, JSON types, array lengths; the teamId is recorded here only as
`<teamId>` and entry/league VALUES were never recorded anywhere).
The zod schemas for these routes (`entryPicksSchema`, `liveSchema`,
`entryHistorySchema`) were tightened in M3 to the VERIFIED fields
recorded here (`src/data/schemas.ts`, locked by
`src/data/schemas.test.ts`):

- `entryPicksSchema`: `picks[]` requires `element:number`,
  `element_type:number`, `position:number`,
  `is_captain`/`is_vice_captain:boolean`, `multiplier:number`;
  `entry_history` requires `event:number`, `total_points:number`,
  `event_transfers_cost:number` (rest tolerated). `active_chip` is
  tolerated as unknown (null in the sample; string/object also
  accepted) and is NEVER interpreted. `automatic_subs` is an array
  of unknown (empty in the sample, item shape unprobed), tolerated
  and IGNORED for computation — the gameweek view computes
  substitutions itself from the verified rules. `picks[].multiplier`
  is validated but NOT used for computation (cross-check only in
  tests proving it is ignored).
- `liveSchema`: `elements[]` requires `id:number` and a `stats`
  object with `total_points:number`, `played:boolean`,
  `minutes:number`; `yellow_cards`/`red_cards` are tolerated numbers
  used by the did-not-play definition; all other stats fields are
  tolerated and unused in M3.
- `entryHistorySchema`: `current[]` requires `event:number`,
  `total_points:number`, `event_transfers_cost:number` (rest
  tolerated); `past`/`chips` are tolerated arrays. M4 tightens
  `current[]` only: `points:number` (recorded in the same number key
  set) is also required by `entryHistoryCurrentEntrySchema`; picks
  `entry_history` keeps the M3 required set above.
- `bootstrapStaticSchema` events already required `id` + the five
  round-state booleans (M2, unchanged). M3 additionally tolerates
  `elements[]` (`id`, `web_name`, `element_type`) and
  `element_types[]` (`id`, `singular_name`) for the name/position
  lookup (element id -> `web_name`, element id's type ->
  singular name); absent names fall back to the element id.

Nothing beyond these verified fields is rendered in M3.

`entry/<teamId>/event/<gw>/picks/`:

- Top-level keys: `active_chip`, `automatic_subs`, `entry_history`,
  `picks`.
- `picks` array length 15 in the sample; item keys (types):
  `element`: number, `element_type`: number, `position`: number,
  `is_captain`: boolean, `is_vice_captain`: boolean,
  `multiplier`: number.
- `entry_history` object keys (numbers unless noted): `bank`, `event`,
  `event_transfers`, `event_transfers_cost`, `overall_rank`,
  `overall_rank_percentage`: string, `percentile_rank`, `points`,
  `points_on_bench`, `rank`, `rank_sort`, `total_points`, `value`.

`event/<gw>/live/`:

- Top-level key: `elements` only.
- `elements` array length 679 in the sample; item keys: `id`: number,
  `modified`: boolean, `explain`: array, `stats`: object.
- `stats` union (across elements) includes: `total_points`: number,
  `played`: boolean, `minutes`: number, `goals_scored`, `assists`,
  `bonus`, `bps`, `clean_sheets`, `goals_conceded`, `own_goals`,
  `penalties_missed`, `penalties_saved`, `red_cards`, `yellow_cards`,
  defence contribution stats, `can_auto_sub_in`: boolean,
  `can_auto_sub_out`: boolean, `in_dreamteam`: boolean, and
  string-typed `creativity`/`influence`/`threat`/`expected_*` fields.
  (Key names/types exactly as reported by the probe output; the
  `defence contribution` and `expected_*` groups are recorded as
  reported groups, not expanded into invented key names.)

`entry/<teamId>/history/`:

- Top-level keys: `chips`, `current`, `past`.
- `chips` array length 4 in the sample; item keys: `event`, `name`,
  `time`.
- `current` array length 15 in the sample; items carry the same
  `entry_history` key set as picks above, except
  `overall_rank_percentage` is null|string there.
- `past` array length 1 in the sample; item keys: `rank`,
  `rank_percentage`, `season_name`, `total_points`.

Caveats: `active_chip` type unprobed (null in this sample only);
`automatic_subs` item shape unprobed (empty array in this sample);
entry/league VALUES never recorded anywhere (structure only, by
probe design). Sample lengths (15 picks, 679 live elements, 4 chips,
15 current, 1 past) describe this finished-GW14 sample only and are
not schema constraints.

## History chart (M4)

- Route: `entry/{id}/history/` via the existing same-origin proxy only,
  TTL 900 s (row above; the route itself is unchanged since M1/M3 and
  its proxy TTL/404 behaviour stays covered by the proxy tests).
- Schema: `entryHistorySchema` with `entryHistoryCurrentEntrySchema`
  for `current[]` items (`src/data/schemas.ts`, tightened in M4 to add
  `points` — the pre-M4 schema tolerated its absence as an unlisted
  loose key, so the tightening is current[]-only and the picks
  `entry_history` required set is unchanged).
- Fields used by the M4 chart, all VERIFIED (owner-run probe-gameweek,
  finished GW14, all 200 `application/json`, 2026-12-12; `current[]`
  items carry the same recorded `entry_history` key set as picks):
  `current[].event` (number, the gameweek) and `current[].points`
  (number, the plotted metric — "Points per gameweek"). The schema
  also requires `total_points` and `event_transfers_cost` numbers on
  each item (M3 validation; the M4 chart does not plot them).
  `past`/`chips` stay tolerated and unused in M4.
- Completed determination: bootstrap-static `events[]` `id` +
  `finished` + `data_checked` booleans (VERIFIED, owner-run
  probe-shapes 2026-12-12, see "Verified fields" above), mapped per
  the M2 resolver: only `finished && data_checked` is completed;
  `finished_points_pending` and live (`is_current && !finished`) are
  excluded even when history already carries their points. Bootstrap
  error/absent gives "Round state unavailable" and nothing is plotted;
  completion is never derived from dates.
- Cumulative line: NOT built. `total_points` is recorded only as a
  number key in the probe-gameweek key set, and the M3 evidence treats
  history `current[].total_points` as the per-gameweek official total
  for that event (compared against the calculated net for the selected
  gameweek) — no recorded evidence in this contract justifies reading
  it as a cumulative season total, so no cumulative semantics were
  guessed.

## Planner drafts and rules engine (M5)

- Route: `/planner` (the M0 destination; no new nav destination).
  Drafts are local IndexedDB records only (D-18); the planner makes
  no write request of any kind (REQ-033 static scan in
  `src/planner/noWriteScan.test.ts`: GET-only `/api` fetches, the FPL
  domain only in the proxy module request code, no write-control
  strings in M5 modules outside the exact local-draft label).
- Dexie v3 (D-29): v1 (`teams`, `preferences`) and v2 (`groups`,
  `groupTeams`, `publicLeagues`) stores are unchanged; v3 adds only
  `drafts` (`++id, teamId, updatedAt`). Record shape (typed design):
  `id` auto, `name` (trimmed, 1–40 code points), `teamId`
  (number|null), `baseline`, `changes`, `rulesVersion`, `rulesSha256`,
  `createdAt`, `updatedAt`. `baseline` is either
  `{ kind: "fpl", teamId, gameweek (target G), sourceGameweek (G'),
  playerIds, captainId, viceCaptainId, benchIds }` or
  `{ kind: "manual", playerIds, captainId, viceCaptainId, benchIds }`.
  `changes` is an ordered array of
  `{type:"transfer", elementIn, elementOut}`,
  `{type:"captain"|"viceCaptain", playerId}`,
  `{type:"bench", playerIds}` and
  `{type:"chip", name, gameweek}` entries, applied in order by the
  pure engine. Seeded-v2 → v3 upgrade test keeps every row and
  starts with `drafts` empty (`src/db/migration.test.ts`).
- Rules loader (`src/rules/loader.ts`): the only `src/` module
  importing `rules/2026-27.json` (imported as raw text). The file is
  zod-validated; each accessor returns the value only when its
  status is `verified`, otherwise a typed unavailable result naming
  the field (REQ-032: warnings, never errors). No squad
  size/quota/budget/chip/hit value is hard-coded in any other
  module. `rulesSha256`: method — lowercase hex SHA-256 of the exact
  shipped file bytes, computed synchronously in
  `src/rules/sha256.ts` over the `?raw` import; the real-file test
  recomputes the digest with `node:crypto` over
  `rules/2026-27.json` on disk and asserts equality (current value
  recorded in the M5 handoff).
- Engine (`src/planner/rulesEngine.ts`, pure): input draft
  baseline+changes, player metadata, loaded rules, and the optional
  caller inputs `bankTenths`, `purchasePrices`,
  `storedFreeTransfers`. Output checks `{id, status
  pass|violation|not_checked, ruleField, sourceUrl, reason/detail}`
  for: squad size (`squad.size`), max per club
  (`squad.maxPlayersPerClub`), squad quotas and XI quotas
  (`squad.positionQuotas`), allowed formation
  (`squad.startingXIFormationRules`), budget (`budget.initial` +
  `sellingPrice.rule` aspect), free transfers
  (`transfers.freePerGameweek`, including the verified
  `maxPerGameweekWithoutChip` hard limit when no freeing chip is
  played), rollover (`transfers.rollover`), hit points
  (`transfers.hitPoints`), chips (`chips.list` count/restrictions/
  one-per-gameweek), captain+vice in XI
  (`captain.viceCaptainRule`). XI maxima are derived only from the
  definitional XI total 11 minus the recorded minima (plus the
  recorded GK maximum); no other maximum is invented. `not_checked`
  is never a pass; the UI "Ready" badge appears only when every
  check is `pass`. `chips.firstHalfDeadline` (conflict) is
  warning-only in the chips section and is not a check.
- Budget/selling price: the budget check is sequential transfer
  affordability — net spend (transfer-in `now_cost` minus selling
  proceeds) must fit the caller-supplied bank. Selling proceeds
  follow `sellingPrice.rule` only: on a rise, purchase +
  `fractionOfRiseKept` × rise rounded down to a whole bootstrap
  unit (nearest 0.1m); on a fall, the current price (recorded
  example). If the selling rule has no structured fraction/rounding,
  or a sold baseline player's purchase price was not supplied
  (never silently `now_cost`), or no bank input exists, the budget
  check is `not_checked` with that exact reason. The planner UI
  supplies none of bank/purchase prices/stored free transfers —
  no verified source for them exists in the stored draft model —
  so in the UI those aspects report not_checked honestly (see the
  M5 handoff UNVERIFIED fallbacks).
- Baseline reads (D-23): `fetchEntryHistory` (TTL 900; Free Hit
  gameweeks from the verified history `chips[]` `event`/`name`
  keys, matched against the loader's verified `chips.list` Free
  Hit name), `fetchEntryTransfers` (TTL 900, tightened schema
  above), and `fetchEntryPicks` (TTL 900) for G′, all through the
  proxy and zod-validated. Manual fallback: the user picks exactly
  15 players; every manual screen carries "Manual baseline. Not
  from FPL." and the draft stores `kind: "manual"`. If transfers
  are unavailable at runtime, only the manual fallback is offered.
- Rendered planner fields are only the verified ones above:
  bootstrap `elements[]` player fields via the strict parser,
  picks order/flags for the FPL baseline, transfers
  `element_in`/`element_out`/`event`, history `chips[]`
  `event`/`name`, and bootstrap round-state flags for the default
  target gameweek. Every draft screen carries "Local draft. Not
  submitted to FPL." (ar/en). No other upstream field is read.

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
- Gameweek reads (M3): `fetchEntryPicks` → `entryPicksSchema` (TTL
  900), `fetchLive` → `liveSchema` (TTL 60), `fetchEntryHistory` →
  `entryHistorySchema` (TTL 900), plus `fetchBootstrapStatic` for
  round states and the element name/type lookup. Pure computation
  (`src/gameweek/computeGameweek.ts`, rules read only from
  `rules/2026-27.json` via `src/gameweek/rules.ts`) derives
  did-not-play, automatic substitutions, the single captain
  multiplier, gross/transfer-cost/net and the official-total check;
  `src/gameweek/selection.ts` derives started/selectable gameweeks
  from the verified flags only. A picks/live validation failure
  surfaces `unavailable_source` (route+status only, never a body);
  a history failure or a missing history entry for the selected
  gameweek degrades to the labelled transfer-cost/official
  unavailable fallbacks. Demo-range team IDs are never fetched.
- Planner reads (M5): `fetchBootstrapStatic` (events for the default
  target gameweek + elements/element_types for the strict player
  parser), `fetchEntryHistory` + `fetchEntryTransfers` +
  `fetchEntryPicks` for the FPL baseline only, all via
  `fetchValidated` (GET-only, zod before use). Draft CRUD is local
  Dexie only (`src/db/draftsRepository.ts`).
- History chart reads (M4): `fetchBootstrapStatic` (gated first — error
  or absent events keep "Round state unavailable" and the history
  route is not fetched) plus `fetchEntryHistory` →
  `entryHistorySchema` (TTL 900) for the selected non-demo team only.
  Pure model (`src/history/historyModel.ts`) keeps only
  finished+data_checked gameweeks and applies the 5/10/full ranges to
  `current[].points`; pure geometry (`src/history/chart.ts`) derives
  domain/ticks/coordinates. Chart and table render the same points
  array (`src/history/HistoryView.tsx`); a history validation failure
  surfaces `unavailable_source` (route+status only, never a body).
  Demo-range team IDs are never fetched.
- Dashboard reads (M2 completion): per selected non-demo team,
  `fetchEntry` → only `summary_overall_points` is extracted and
  aggregated (demo-range IDs are never fetched and count as missing;
  a failed/missing entry is an isolated row state with its own retry
  and counts as missing, so the total is labelled partial). Bootstrap
  via `fetchBootstrapStatic` → events only, into the round-state
  resolver above. The official entry `name` is never read for display.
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

Teams UI regime unchanged: the Teams screen still shows only the
numeric team ID and the local nickname (plus locally generated
`createdAt`). The official team `name` in `entry/{id}/` was observed
by probe-shapes but is still NEVER rendered on any screen (M1 regime
kept by instruction); `entrySchema` tolerates it and nothing reads it
for display.

Verified fields now rendered (owner probe-shapes 2026-12-12, above):

- Dashboard overall-points aggregate and per-team overall points:
  rendered from `summary_overall_points` only. Counted > 0 shows the
  sum (with the Partial label iff counted < total); counted == 0
  shows "Not available yet" with no sum in the DOM. Failed, missing
  or demo teams count as missing and stay isolated rows.
- Dashboard round state: rendered from the verified bootstrap event
  flags via the pure resolver. "Live" appears only for
  `is_current && !finished` on a validated event; bootstrap error or
  absent/invalid flags keep "Round state unavailable" and never show
  "live" (D-21). No state is ever derived from dates.
- Public-league standings ARE verified (D-34) and are rendered from
  `leagueStandingsSchema`, except `club_badge_src`, which the schema
  tolerates but M2 does not render (no badge images this phase).
- Gameweek view (M3): rendered from the VERIFIED fields above only —
  picks lineup/order/captaincy flags, live `total_points`/`minutes`/
  card counts, history `total_points` + `event_transfers_cost` for
  the selected gameweek, bootstrap round-state flags, and bootstrap
  `web_name`/`singular_name` for player display names/positions
  (element-id fallback when a name is absent). `active_chip`,
  `automatic_subs`, `picks[].multiplier` and all other tolerated
  fields are never rendered or interpreted. "Final" appears only
  when the round is `finished`+`data_checked`, the official total
  is present, and it equals the calculated net (gross − transfer
  cost; E-26 net basis — with net unavailable there is no mismatch
  warning and never "Final"); "Live" appears
  only from the resolver's verified live state (`is_current` and
  not finished). Both list and pitch views render the same computed
  figures (display-only switch).
- History chart (M4): rendered from `current[].points` (one team,
  completed gameweeks only per the finished+data_checked mapping
  above) as a custom SVG with a table alternative over the same
  points array; live and points-pending gameweeks are excluded from
  both. No cumulative series is rendered (see "History chart (M4)").
- Planner (M5): rendered from the verified transfers structure
  (`event` = the transfer's gameweek per D-23 usage, cost units
  unprobed and never interpreted), the bootstrap player fields
  `team`/`now_cost`/`element_type`/`web_name` via the strict parser,
  history `chips[]` `event`/`name`, and the rules file through the
  loader accessors only. See "Planner drafts and rules engine
  (M5)" above for the checks and their verified sources.

All other upstream fields remain UNVERIFIED and unrendered; no field
name is guessed anywhere.
