# STATUS

Last updated: 2026-12-12 by: agent (M3 builder round)

## Current state
- Active phase: none (M3 DONE awaiting fixer verification; Dexie stays v2 — no schema change, no new table)
- Phases complete: 6 / 11
- Probe P0: RUN 2026-12-11 (owner-run, completed GW14) — all 8 endpoints status=200 content-type=application/json. Bodies/shapes NOT captured (by design); response shapes and fields remain UNVERIFIED. See "P0 probe evidence" below.
- Project stage: M1 DONE (closed 2026-12-12). M2 DONE (2026-12-12): groups/dashboard/public-leagues with verified fields wired (dashboard aggregate sums `summary_overall_points`; round state from verified bootstrap flags, live only is_current&&!finished). Official entry name still never rendered. M3 DONE (builder round 2026-12-12, awaiting fixer): gameweek view at `/gameweek` (linked from Teams rows; no new bottom-nav destination) with list + pitch from one pure computed model — picks/live/history schemas tightened to the verified fields (active_chip/automatic_subs/picks[].multiplier tolerated-and-ignored, never interpreted), auto-subs computed from the verified `autoSubs.rule` clauses, captain.multiplier (2, from rules file) applied exactly once with vice-captain fallback, gross/transfer-cost/net labelled, official-total mismatch warning with both numbers (official vs calculated net, E-26), "Final" only on finished+data_checked with official present and equal to net, "Live" only from the verified resolver state. REQ-024 closed overall in M3; REQ-036 v3 part remains carried to M5.
- Precache budget: 1196.38 KiB / 15 entries at M3 builder build (was 1164.41 KiB at M2 completion); >500 kB chunk warning accepted; code-splitting decision by M8.
- Next action: fixer verifies M3, then M4 (history chart) in a separate session — its gate is M3 done. Owner preview-smoke cache/CF/limiter observations remain pending in Blockers.

## P0 probe evidence

- Date: 2026-12-11 (owner-run; completed gameweek 14)
- Evidence: 8 endpoints, all `status=200 content-type=application/json`:
  - GET bootstrap-static/ -> status=200 content-type=application/json
  - GET entry/<teamId>/ -> status=200 content-type=application/json
  - GET entry/<teamId>/history/ -> status=200 content-type=application/json
  - GET entry/<teamId>/event/14/picks/ -> status=200 content-type=application/json
  - GET entry/<teamId>/transfers/ -> status=200 content-type=application/json
  - GET event/14/live/ -> status=200 content-type=application/json
  - GET fixtures/ -> status=200 content-type=application/json
  - GET fixtures/?event=14 -> status=200 content-type=application/json
- Scope: status codes, content types, and paths only. No bodies captured (privacy contract). This does NOT verify any response shape or field: all shape/field items below remain UNVERIFIED.

## Phase tracker

Allowed values: NOT STARTED | IN PROGRESS | DONE | BLOCKED

| Phase | Status | Gate | Completed on | Notes |
|---|---|---|---|---|
| P0 probe | DONE | none | 2026-12-11 | Owner-run probe received: 8/8 endpoints 200 application/json (completed GW14). Shapes/fields NOT verified (bodies not captured). |
| R rules 2026-27 | DONE | none (start in parallel with M1) | 2026-12-12 | Delivered `rules/2026-27.json` + 9 snapshots (all HTTP 200, sha256 in `rules/snapshots/index.json`) + `rules/README.md` + offline `scripts/verify-rules.ts` (PASS). All 15 required fields verified. Added: `transfers.maxPerGameweekWithoutChip` verified (20); `chips.firstHalfDeadline` conflict (FPL Rules GW19 Fri 1 Jan 20:30 vs premierleague.com Sat 2 Jan 13:30 GMT — no value chosen, does not affect chips.list). REQ-032/034/035 remain BLOCKED on M5 (see REQUIREMENTS). |
| M0 foundation | DONE | none | 2026-12-11 | Breakpoint md (768px). typecheck/lint/test/build all pass (30 tests at M0 completion; 37 passed / 11 files after polish 3315a34; 45 passed / 11 files at 6c17e99). REQ-012 M1 part pending. |
| M1 FPL teams and data path | DONE | M0 done | 2026-12-12 | Builder round complete (mocks/provisional only, shapes UNVERIFIED): team-ID parser, validate-before-save add flow, nickname, local remove/rename, bilingual states, same-origin proxy (allowlist incl. fixtures per D-40, TTL cache, rate limit/concurrency/retries), real/demo providers, Dexie v1, TanStack Query reads, zod validation, docs/DATA_CONTRACT.md. typecheck/lint pass, 170 tests pass, build pass, verify-rules PASS. DONE 2026-12-12 (closure round): owner recorded the REQ-013/REQ-017 criteria amendments in REQUIREMENTS.md; REQ-013 DONE on existing evidence; REQ-012 carried to M8 per owner exception (M0 precedent). |
| M2 groups and dashboard | DONE | M1 done and D-34 shape verified | 2026-12-12 | Builder round + completion round (awaiting fixer): Dexie v2, groups many-to-many, dashboard URL filter, public-leagues section + proxy TTL 900; completion wires verified `summary_overall_points` aggregate (sum/partial/no-sum) and verified bootstrap round states. DONE per M0/M1 carryover precedent with BOTH carryovers recorded here: REQ-024 overall remains NOT VERIFIED (M2 part DONE; M3 part carried to M3) and REQ-036 overall remains NOT VERIFIED (M2 v2 part DONE; v3 part carried to M5). REQ-021/022/023 DONE. Phases complete 5/11 on this annotation basis. |
| M3 gameweek view | DONE | M2 done and picks and live fields verified; rules/2026-27.json has autoSubs.rule and captain.multiplier with status verified | 2026-12-12 | Builder round (awaiting fixer): schemas tightened to verified fields; pure computation in `src/gameweek/` (did-not-play = appearance or yellow/red card, bench-order auto-subs with formation legality incl. GK clause and quota-skip, captain multiplier from rules file applied once with vice fallback, gross/cost/net, official check vs calculated net — E-26 fix round corrected the comparison basis from gross to net, REQ-028/029 DONE now stand on the corrected basis); `/gameweek` page (team + started-only gameweek selectors from verified flags, bootstrap-unavailable -> "Round state unavailable"), list + pitch views from one model (GK bottom in both locales, pitch container dir=ltr never mirrored, striped surface in neon tokens, position chips measured AA), Teams-row links, no new bottom-nav destination, Dexie stays v2. REQ-024/025/026/027/028/029 DONE. |
| M4 history chart | NOT STARTED | M3 done | | |
| M5 drafts and rules | NOT STARTED | R done AND M3 done (hard gate); player fields (position, club, price) verified in bootstrap-static/; transfers event field verified; Free Hit verified in chips.list | | Dexie v3 |
| M6 backup and comparison | NOT STARTED | M5 done | | |
| M7 explore | NOT STARTED | M3 and M4 done; D-40 settled (approved); D-37 settled | | |
| M8 release | NOT STARTED | all previous phases done | | |

## Owner decisions pending

- [x] P0: probe output received 2026-12-11 (owner-run, completed GW14): 8/8 endpoints status=200 content-type=application/json (status codes, content types, paths only; no bodies). Response shapes/fields still UNVERIFIED.

- [x] REQ-017 acceptance-text amendment: proposed wording "Dark theme meets WCAG 2.2 AA; contrast recorded in ACCESSIBILITY.md" — RECORDED by owner 2026-12-12 (criteria text amended in REQUIREMENTS.md). Dark-only per owner decision 2026-12-12; light theme retired. REQ-017 DONE (dark-theme contrast in ACCESSIBILITY.md + contrast tests).

- [x] REQ-013 acceptance-text amendment: proposed wording "Dexie v1 with createdAt and updatedAt on records; data-mode preference stored in Dexie" — RECORDED by owner 2026-12-12 (criteria text amended in REQUIREMENTS.md; verified at M1 closure: criteria contains the new wording and no longer says "preferences moved from localStorage"). Locale preference remains in localStorage; scope per amended text. REQ-013 DONE (Dexie v1 teams+preferences with createdAt/updatedAt, CRUD/schema tests on real fake-indexeddb, data-mode stored in Dexie).

- [x] REQ-019 acceptance-text amendment: wording "Bilingual disclaimer and privacy text; contact via mailto button (address not displayed as page text)" — RECORDED by owner 2026-12-12 (criteria text amended in REQUIREMENTS.md; verified at docs round: criteria contains the exact new clause and no longer says "contact placeholder listed as pending"). REQ-019 DONE (independent + data bodies present ar/en; contact via decision-card mailto button asserted; address absent as visible text — removals 4cee481).

- [x] D-40: fixtures placement FINAL (2026-12-10). Built in M1. Shape still UNVERIFIED.
  - Decision: approved (choice delegated by owner; recommendation adopted)
  - Built in: M1

- [x] D-34: page cap for `leagues-classic` standings confirmed at 5 pages. Decided 2026-12-10. Response shape VERIFIED (owner-run probe v2, league 83, pages 1–5, 2026-12-12; recorded in DATA_CONTRACT "leagues-classic standings" section). Route, TTL 900, zod schema and public-leagues section built in M2 on that verified shape.

- [x] D-25a: placeholder `{{CONTACT_EMAIL}}` accepted. Preview allowed. Decided 2026-12-10.

- [x] D-25b: replace `{{CONTACT_EMAIL}}` with `167242025+Mlesh7l@users.noreply.github.com`. Decided 2026-12-10. Production unblocked for this gate only; other release gates still apply.
  - Agent instruction for the phase that performs the replacement: replace every occurrence of `{{CONTACT_EMAIL}}` with the address above, including the User-Agent, which becomes `mzagy-kora/0.1 (+167242025+Mlesh7l@users.noreply.github.com)`. Run `grep -r "{{CONTACT_EMAIL}}" .` and report zero matches.
  - Scope clarified (M0 fix round, commit c40c85d): grep covers shipped code only (src/ public/ scripts/ index.html vite.config.* package.json) per M0 procedure step 7; docs/ retain {{CONTACT_EMAIL}} as instruction text and are excluded. Shipped-scope result: 0.

- [ ] M8: `style-src` decision.
  - Decision: deferred to the M8 session.
  - Default until decided: `style-src 'self'`, no exception.

Not an owner decision: D-12 (xG and Clean Sheet from the official Premier League site) is verified by the agent in M7 (page, robots and terms, attribution). The owner has already named the source.

## UNVERIFIED items (do not build UI on these)

Items stay here until the agent verifies them with evidence in a report, or the owner confirms them in writing. Passing code does not remove an item. When verified, change `[ ]` to `[x]` and note the source (status code, path, or page URL).

- [ ] FPL endpoint stability and CORS behaviour. Blocks: the VERIFIED/live data path and any UI beyond team ID + nickname. M1 proceeds with mocks + provisional schema only; no live FPL calls until verified (per M1 prompt).
- [ ] `fixtures/` response shape. Blocks: the VERIFIED/live data path, any UI beyond team ID + nickname, and M7. M1 proceeds with mocks + provisional schema only; no fixtures UI and no live FPL calls until verified (per M1 prompt).
- [x] `entry/{id}/event/{gw}/picks/` response shape and privacy. Blocks: M3. Verified in gameweek shape recording round: owner-run probe-gameweek output (finished GW14, all 200 application/json, 2026-12-12, structure only, teamId recorded only as `<teamId>`) — top keys active_chip/automatic_subs/entry_history/picks; picks[15] item keys element/element_type/position/is_captain/is_vice_captain/multiplier; entry_history 13-key set recorded in docs/DATA_CONTRACT.md ("Verified shapes (owner probe-gameweek)" section). Caveats there: active_chip type unprobed (null sample), automatic_subs item shape unprobed (empty sample), values never recorded. Schema tightened to these verified fields in M3.
- [x] `event/{gw}/live/` field names. Blocks: M3 live state. Verified in gameweek shape recording round: same owner-run probe-gameweek output (finished GW14, 2026-12-12, structure only) — top key elements only; elements[679] {id, modified, explain, stats}; stats union incl. total_points/played/minutes/bonus/bps, goal/assist/defence/penalty/card fields, can_auto_sub_in/out, in_dreamteam, string-typed creativity/influence/threat/expected_* (full recorded list + caveats in DATA_CONTRACT). Schema tightened to these verified fields in M3.
- [x] `entry/{id}/history/` entry shape (`total_points` + `event_transfers_cost` verified). Blocks: M4. Verified in gameweek shape recording round: same owner-run probe-gameweek output (finished GW14, 2026-12-12, structure only) — top keys chips/current/past; chips[4] {event,name,time}, current[15] same entry_history key set as picks (overall_rank_percentage null|string there) incl. number-typed total_points and event_transfers_cost, past[1] {rank,rank_percentage,season_name,total_points}; recorded in DATA_CONTRACT. M4 chart semantics for other history fields follow that recording.
- [x] Round state fields in `bootstrap-static/` (`is_current`, `is_next`, `is_previous`, `finished`, `data_checked` booleans + `id`). Blocks: M2 round states, D-20. Verified in M2 completion round: owner-run probe-shapes output 2026-12-12 (GW1-14 finished+data_checked, GW14 also is_previous, GW15 is_current, GW16 is_next, GW17-38 released only); recorded in docs/DATA_CONTRACT.md ("Verified fields" section). Resolver + schema wired in M2; error/absent keeps "Round state unavailable".
- [x] Overall points field in `entry/{id}/` (`summary_overall_points`: number, top-level). Blocks: REQ-022 production dashboard aggregate. Verified in M2 completion round: owner-run probe-shapes output 2026-12-12; recorded in docs/DATA_CONTRACT.md ("Verified fields" section). Required by `entrySchema`; dashboard aggregates it per selected team (counted==0 keeps "Not available yet" with no sum).
- [ ] Player fields in `bootstrap-static/` used by the M5 engine: position, club, price. Blocks: M5 rules engine.
- [x] Free Hit chip name in `chips.list` (`rules/2026-27.json`). Blocks: M5 baseline, D-23. Verified in Phase R: `rules/2026-27.json` `chips.list` includes Free Hit (status verified; source https://fantasy.premierleague.com/en/help/rules, snapshot `rules/snapshots/fpl-help-rules.txt`, HTTP 200, 2026-12-12).
- [ ] `entry/{id}/transfers/` event field meaning. Blocks: M5 Free Hit baseline, D-23.
- [x] `leagues-classic/{leagueId}/standings/` response shape. Blocks: M2 public leagues section, D-34. Verified in D-34 recording round: owner-run probe v2 (league 83, pages 1–5, all 200 application/json, 2026-12-12) — top-level {last_updated_data, league, new_entries, standings}; standings object {has_next:boolean, page:number, results[50] entries with 9 union keys}; league object 13 typed keys; new_entries object {has_next, page, results}; total_pages absent (has_next + cap 5). Full structure + caveats in docs/DATA_CONTRACT.md ("leagues-classic standings" section); route implementation (allowlist/TTL 900/zod) remains M2.
- [ ] `dream-team/{gw}/` response shape. Blocks: M7.
- [ ] Premier League `robots.txt` and terms of use for the xG and Clean Sheet source. Blocks: M7, D-12.
- [x] 2026/27 FPL rules (squad, budget, selling price, transfers, chips). Blocks: M5, via phase R. Values must come from official 2026/27 pages only (D-08, D-10). Verified via Phase R: `rules/2026-27.json` + `rules/snapshots/` (9 snapshots, all HTTP 200, 2026-12-12; sha256 in `rules/snapshots/index.json`). Caveat: added field `chips.firstHalfDeadline` is conflict/warning-only for M5 (value null; FPL Rules GW19 Fri 1 Jan 20:30 vs premierleague.com Sat 2 Jan 13:30 GMT — no value chosen).

## Blockers

- REQ-012: M1 part DONE; combined carried to M8 per owner exception (M0 precedent). Real-browser offline evidence deferred to M8.
- Carryovers: REQ-024 closed overall in M3 (M3 live gating done — live badge only from the verified resolver state). REQ-036 overall remains NOT VERIFIED with M2 (v2) part DONE and v3 part carried to M5 (M3 kept Dexie at v2, no schema change). M4 gate is M3 done.
- RATE_LIMITER: in-memory fallback limiter in use (per-isolate map; does not persist across isolates; not a hard guarantee). Binding API unconfirmed without an unapproved types package (M1 stop condition).
- Edge smoke (owner-reported on preview `main.mzagy-kora.pages.dev` after `60a6bd5`): deployed Pages Function + real-mode entry add-flow live-verified end-to-end by owner WITH observed response headers (Status 200 OK; `Cache-Control: public, s-maxage=900`; `Content-Type: application/json`; cf-ray present at edge MRS; `cf-cache-status` NOT supplied — no HIT claimed; no bodies recorded; saved team renders local fallback/ID/date only per the unverified regime). Still pending observation: internal Cache API hit behaviour/expiry, `CF-Connecting-IP` keying, and per-isolate rate/concurrency limits (agents do not deploy).

Open owner decision:
- M8 `style-src` is deferred to the M8 session. Default is `'self'`.

## Last agent report

```
Phase: M3 gameweek view (builder round)
Gate check: PASS (M2 DONE in STATUS; picks/live/history shapes VERIFIED in DATA_CONTRACT from owner probe-gameweek, finished GW14; rules autoSubs.rule + captain.multiplier + viceCaptainRule + formation rules verified. Dexie schema unchanged at v2 — no new table needed, so no stop)
Commands (2026-12-12):
  verify-rules: PASS (node scripts/verify-rules.ts, offline: 9 snapshots hash-verified, 17 rule fields structurally valid, 15 required fields present)
  typecheck: PASS (tsc --noEmit, 0 errors)
  lint:      PASS (eslint ., 0 problems)
  test:      PASS (vitest run, 30 files, 376 passed / 0 failed)
  build:     PASS (vite build; PWA generateSW precache 15 entries, 1196.38 KiB; >500 kB chunk warning only, accepted)
Selection rule: a gameweek is selectable iff its verified bootstrap event has finished OR is_current (src/gameweek/selection.ts); default = current started gameweek, else latest started. Bootstrap unavailable/invalid -> "Round state unavailable", gameweek selector disabled, no date inference, no badge.
Auto-substitution scenarios (hand-calculated in src/gameweek/computeGameweek.test.ts, reasoning comments in-file): none (gross 59); one eligible DEF sub (58); GK clause sub (55); quota-blocked DEF>=3 skip to next eligible (47) and none-eligible (40); bench-DNP skipped (61); captain DNP -> vice doubled (59); both DNP -> no multiplier (51); booked-with-0-minutes counts as played, no sub (57). Clauses: autoSubs.rule playingDefinition/goalkeeper/outfield/priorityOrder + squad.startingXIFormationRules.
Multiplier: value 2 read from rules/2026-27.json captain.multiplier (never hard-coded in computation; picks[].multiplier validated but ignored — proven by a fixture setting it to 99). Source URL: https://fantasy.premierleague.com/en/help/rules. Test: captain base 5 contributes exactly 10.
Gross/cost/net: fixture gross 60 / cost 4 / net 56 asserted in computation and UI (labels present ar+en). Official check compares history current[event].total_points with calculated NET (E-26 corrected basis, applied in the E-26 fix round): Final case gross 60 / cost 4 / official 56 (== net) -> Final, no mismatch; mismatch case gross 60 / cost 4 / official 60 -> warning calculated 56 vs official 60, no Final; cost-0 case unchanged (gross == net); net-null (cost unavailable) -> provisional, no Final, no mismatch warning (no fabricated number). E-26 CLOSED in this fix round; REQ-028/029 DONE now stand on the corrected net basis.
UNVERIFIED fallbacks in UI/computation: (1) transfer cost unavailable when history has no entry for the selected gameweek or history fails — Net absent from DOM, cost never assumed zero; (2) official total unavailable (same condition) — no Final, Provisional shown; (3) round state unavailable — message only, no state badge; (4) history query failure degrades as (1)/(2) while picks+live still render (picks/live validation failure instead shows unavailable_source only); (5) player name fallback "#<elementId>" when bootstrap has no web_name; (6) demo-range teams are never fetched and show the demo label + unavailable_source. active_chip/automatic_subs are tolerated and never interpreted/rendered.
Final: shown in tests only (finished+data_checked AND official present AND official==net per E-26, net non-null); never shown on live/pending/unavailable/mismatch/absent-official/net-null. Live shown only from the verified resolver state.
Requirements:
  REQ-024: DONE overall (M3 live gating complete)
  REQ-025: DONE
  REQ-026: DONE
  REQ-027: DONE
  REQ-028: DONE
  REQ-029: DONE
  REQ-036: NOT VERIFIED overall (unchanged: M2 v2 part DONE, v3 part carried to M5; M3 kept Dexie v2)
  All other REQ statuses unchanged.
Files changed:
  src/data/schemas.ts + src/data/client.ts (verified-field tightening + fetchEntryPicks/fetchLive/fetchEntryHistory), src/data/schemas.test.ts + client.test.ts + proxy.test.ts (M3 TTL/traversal cases)
  src/gameweek/rules.ts, computeGameweek.ts, selection.ts, GameweekView.tsx (+ tests), src/pages/GameweekPage.tsx (+ tests), src/routes.tsx (/gameweek), src/pages/TeamsPage.tsx (row link) + TeamsPage.test.tsx
  src/i18n/translations.ts (gameweek keys ar+en), src/index.css (pitch stripes + position chips), src/theme/contrast.test.ts + ACCESSIBILITY.md (chip pairs measured AA)
  docs/DATA_CONTRACT.md (schema names/statuses tightened to VERIFIED fields + M3 reads/rendered fields), docs/STATUS.md (this report, M3 row), docs/REQUIREMENTS.md (REQ-024/025/026/027/028/029 status cells only)
Stopped at: none
```
