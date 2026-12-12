# STATUS

Last updated: 2026-12-12 by: agent (transfers + player fields recording round)

## Current state
- Active phase: none (M4 DONE awaiting fixer verification; Dexie stays v2 — no schema change, no new table)
- Phases complete: 7 / 11
- Probe P0: RUN 2026-12-11 (owner-run, completed GW14) — all 8 endpoints status=200 content-type=application/json. Bodies/shapes NOT captured (by design); response shapes and fields remain UNVERIFIED. See "P0 probe evidence" below.
- Project stage: M1 DONE (closed 2026-12-12). M2 DONE (2026-12-12): groups/dashboard/public-leagues with verified fields wired (dashboard aggregate sums `summary_overall_points`; round state from verified bootstrap flags, live only is_current&&!finished). Official entry name still never rendered. M3 DONE (builder round 2026-12-12, awaiting fixer): gameweek view at `/gameweek` (linked from Teams rows; no new bottom-nav destination) with list + pitch from one pure computed model — picks/live/history schemas tightened to the verified fields (active_chip/automatic_subs/picks[].multiplier tolerated-and-ignored, never interpreted), auto-subs computed from the verified `autoSubs.rule` clauses, captain.multiplier (2, from rules file) applied exactly once with vice-captain fallback, gross/transfer-cost/net labelled, official-total mismatch warning with both numbers (official vs calculated net, E-26), "Final" only on finished+data_checked with official present and equal to net, "Live" only from the verified resolver state. REQ-024 closed overall in M3; REQ-036 v3 part remains carried to M5. M4 history chart DONE (builder round 2026-12-12, awaiting fixer): dedicated `/history` route (linked from Teams rows; no new bottom-nav destination) for one selected team (`?team=` like M3) showing `current[].points` per completed gameweek only (finished+data_checked; live and finished_points_pending excluded from SVG and table) as a custom SVG (D-36, no chart library, no new dependency) with a table alternative over the same data object, chart/table toggle persisted as `?view=`, ranges last 5 (default) / last 10 / full with the exact partial label, one focus stop per point with arrow-key tooltips (Escape dismisses), SVG `role="img"` computed summary, physical-LTR chart container in both locales, and no draw-in animation in any motion setting. Cumulative line NOT built: `total_points` semantics as a cumulative total are not justified by recorded DATA_CONTRACT evidence (see DATA_CONTRACT "History chart (M4)").
- Precache budget: 1212.18 KiB / 15 entries at M4 builder build (was 1196.38 KiB at M3 builder build); >500 kB chunk warning accepted; code-splitting decision by M8.
- Next action: start M5 in a separate session — its gate is now satisfied on all five legs (R DONE; M3 DONE; transfers `event` verified, owner probe-transfers 2026-12-12; player fields verified, owner probe-shapes 2026-12-12; Free Hit verified in `chips.list`). Owner preview-smoke cache/CF/limiter observations remain pending in Blockers.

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
| M4 history chart | DONE | M3 done | 2026-12-12 | Builder round (awaiting fixer): `/history` page (Teams-row links, `?team=` selector, native labelled range/team selects) plotting `history current[].points` for completed (finished+data_checked) gameweeks only; pure DOM-free geometry in `src/history/chart.ts` (domain smallest multiple of 5 >= max, min 5; evenly spaced x with padding; ticks 0/top/+intermediate at top>=10), pure model in `src/history/historyModel.ts` (ranges 5 default/10/full max 38, exact `Partial: N of M gameweeks` label, zero-completed empty state), custom SVG + table over one data object (`?view=` toggle), focusable points with arrow-key/hover tooltips and Escape dismiss, computed `role="img"` summary, Western digits in ar labels, chart container pinned physical LTR in both locales, no draw-in animation, Dexie stays v2, no new dependency. Schema: `points` required on history `current[]` only (picks `entry_history` set unchanged). Cumulative line not built (total_points cumulative semantics unverified — see DATA_CONTRACT). REQ-030/031 DONE. |
| M5 drafts and rules | NOT STARTED | Satisfied 2026-12-12 on all five legs: R DONE; M3 DONE (hard gate); transfers event field verified (owner probe-transfers); player fields (position, club, price) verified in bootstrap-static/ (owner probe-shapes); Free Hit verified in chips.list | | Dexie v3 |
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
- [x] Player fields in `bootstrap-static/` used by the M5 engine: position, club, price. Blocks: M5 rules engine. Verified in transfers + player fields recording round: owner-run probe-shapes output 2026-12-12 (types only, no values recorded anywhere) — `elements[]` `element_type`:number (position), `team`:number (club id), `now_cost`:number (price), `web_name`/`name` keys for display lookup (already used since M3), `element_types[]` `singular_name` for position labels; recorded in docs/DATA_CONTRACT.md ("Verified fields" section). Fields stay tolerated/optional in `bootstrapStaticSchema`; any M5 tightening is M5 work.
- [x] Free Hit chip name in `chips.list` (`rules/2026-27.json`). Blocks: M5 baseline, D-23. Verified in Phase R: `rules/2026-27.json` `chips.list` includes Free Hit (status verified; source https://fantasy.premierleague.com/en/help/rules, snapshot `rules/snapshots/fpl-help-rules.txt`, HTTP 200, 2026-12-12).
- [x] `entry/{id}/transfers/` event field meaning. Blocks: M5 Free Hit baseline, D-23. Verified in transfers + player fields recording round: owner-run probe-transfers output 2026-12-12 (200 application/json, structure only, teamId recorded only as `<teamId>`, values never recorded) — top-level array length 52 in the sample (sample only, not a constraint); item keys/types `element_in`:number, `element_in_cost`:number, `element_out`:number, `element_out_cost`:number, `entry`:number, `event`:number, `time`:string; `event` semantics recorded as the transfer's gameweek per D-23 baseline usage. Caveats: cost units were not probed (types only); recorded in docs/DATA_CONTRACT.md ("Verified shape (owner probe-transfers)" section). `entryTransfersSchema` stays provisional in code, to be tightened in M5.
- [x] `leagues-classic/{leagueId}/standings/` response shape. Blocks: M2 public leagues section, D-34. Verified in D-34 recording round: owner-run probe v2 (league 83, pages 1–5, all 200 application/json, 2026-12-12) — top-level {last_updated_data, league, new_entries, standings}; standings object {has_next:boolean, page:number, results[50] entries with 9 union keys}; league object 13 typed keys; new_entries object {has_next, page, results}; total_pages absent (has_next + cap 5). Full structure + caveats in docs/DATA_CONTRACT.md ("leagues-classic standings" section); route implementation (allowlist/TTL 900/zod) remains M2.
- [ ] `dream-team/{gw}/` response shape. Blocks: M7.
- [ ] Premier League `robots.txt` and terms of use for the xG and Clean Sheet source. Blocks: M7, D-12.
- [x] 2026/27 FPL rules (squad, budget, selling price, transfers, chips). Blocks: M5, via phase R. Values must come from official 2026/27 pages only (D-08, D-10). Verified via Phase R: `rules/2026-27.json` + `rules/snapshots/` (9 snapshots, all HTTP 200, 2026-12-12; sha256 in `rules/snapshots/index.json`). Caveat: added field `chips.firstHalfDeadline` is conflict/warning-only for M5 (value null; FPL Rules GW19 Fri 1 Jan 20:30 vs premierleague.com Sat 2 Jan 13:30 GMT — no value chosen).

## Blockers

- REQ-012: M1 part DONE; combined carried to M8 per owner exception (M0 precedent). Real-browser offline evidence deferred to M8.
- Carryovers: REQ-024 closed overall in M3 (M3 live gating done — live badge only from the verified resolver state). REQ-036 overall remains NOT VERIFIED with M2 (v2) part DONE and v3 part carried to M5 (M3 and M4 kept Dexie at v2, no schema change). M4 is DONE (builder round, awaiting fixer); the M5 gate is satisfied on all five legs (see tracker) — next action is to start M5 in a separate session.
- RATE_LIMITER: in-memory fallback limiter in use (per-isolate map; does not persist across isolates; not a hard guarantee). Binding API unconfirmed without an unapproved types package (M1 stop condition).
- Edge smoke (owner-reported on preview `main.mzagy-kora.pages.dev` after `60a6bd5`): deployed Pages Function + real-mode entry add-flow live-verified end-to-end by owner WITH observed response headers (Status 200 OK; `Cache-Control: public, s-maxage=900`; `Content-Type: application/json`; cf-ray present at edge MRS; `cf-cache-status` NOT supplied — no HIT claimed; no bodies recorded; saved team renders local fallback/ID/date only per the unverified regime). Still pending observation: internal Cache API hit behaviour/expiry, `CF-Connecting-IP` keying, and per-isolate rate/concurrency limits (agents do not deploy).

Open owner decision:
- M8 `style-src` is deferred to the M8 session. Default is `'self'`.

## Last agent report

```
Phase: M4 history chart (builder round)
Gate check: PASS (M3 DONE in STATUS with 376 tests; history route verified in DATA_CONTRACT from owner probe-gameweek; round-state fields verified per D-20 via probe-shapes. Dexie stays v2, no new table, no new dependency — no stop)
Commands (2026-12-12):
  verify-rules: PASS (node scripts/verify-rules.ts, offline: 9 snapshots hash-verified, 17 rule fields structurally valid, 15 required fields present)
  typecheck: PASS (tsc --noEmit, 0 errors)
  lint:      PASS (eslint ., 0 problems)
  test:      PASS (vitest run, 35 files, 428 passed / 0 failed)
  build:     PASS (vite build; PWA generateSW precache 15 entries, 1212.18 KiB; >500 kB chunk warning only, accepted)
RTL x-axis choice: the chart container is pinned physical dir=ltr in both locales (earliest gameweek on the left, like the M3 pitch); ArrowRight moves to the later gameweek in both locales. Reported here and in src/history/HistoryView.tsx.
Y-axis rule as implemented (no change from the M4 prompt): top = smallest multiple of 5 >= max plotted value, minimum 5 (domainTop in src/history/chart.ts; hand tests 11->15, 0->5, 10->10, 1->5). Ticks 0 and top, plus intermediate top/2 when top >= 10.
Ranges covered (hand-calculated in tests): with 12 completed, default shows 8-12, last-10 shows 3-12, full shows 1-12 (src/history/historyModel.test.ts); page-level with 10 completed: default 6-10, last-10/full 1-10. Partial: 3 completed + default -> "Partial: 3 of 5 gameweeks" (ar equivalent added), no padded points. Zero completed -> friendly empty state, no polyline/path.
Completed gating: finished+data_checked only (M2 resolver mapping); live (is_current) and finished_points_pending are excluded from SVG and table even with partial history points (GW11=99 absent in tests). Bootstrap error/absent -> "Round state unavailable", history not fetched, nothing plotted; completion never derived from dates.
Metric/schema: history current[].points (recorded number key, owner probe-gameweek). The pre-M4 schema tolerated points absence on current[] (unlisted loose key), so M4 adds points as required on current[] only via entryHistoryCurrentEntrySchema; picks entry_history keeps the M3 required set (proven by test). History route/TTL 900 unchanged; proxy TTL/404 tests stay green.
Cumulative line: NOT built. DATA_CONTRACT records total_points only as a number key, and M3 evidence treats current[].total_points as the per-gameweek official total for that event (== calculated net); no recorded evidence justifies cumulative-season semantics, so none were guessed.
Accessibility: SVG role=img with computed name (series, range, count, highest/lowest points with their gameweeks, plus partial label when present) from the same points array; one focus stop per point (tabindex 0, r=14 hit circle) with ArrowLeft/ArrowRight/Home/End movement, focus/hover tooltip whose text equals the focused element's accessible name, Escape dismisses; chart/table toggle shows identical values (caption + Gameweek/Points headers) and persists as ?view= in the URL; no draw-in animation is applied in any motion setting (final state on first render, asserted under prefers-reduced-motion); Western digits in ar labels (no Arabic-Indic digits in chart text); muted axis text uses the already-measured AA muted-on-surface pair (6.70:1, contrast.test.ts); accent markers carry direct numeric labels (never colour alone); selects/toggle/buttons are >=44px (min-h-11) with visible focus.
UNVERIFIED fallbacks in UI (every element that depends on a fallback): (1) round state unavailable (bootstrap error/absent events) — message only, no chart/table, history not fetched; (2) history validation/query failure — teams.states.unavailable_source text (ar/en) with retry, no chart; (3) zero completed gameweeks — friendly emptyTitle/emptyBody, no flat line; (4) fewer completed than requested (last5/last10 only; full requests all completed) — exact Partial label, missing gameweeks never padded; (5) demo-range teams never fetched — demo label + unavailable_source (M3 pattern); (6) no saved teams — no-teams empty state linking to Teams. No cumulative line (see above). No other UNVERIFIED field is rendered.
Requirements:
  REQ-030: DONE (chart + ranges + live/pending exclusion + partial/empty evidenced above)
  REQ-031: DONE (table alternative + keyboard tooltips evidenced above)
  REQ-036: NOT VERIFIED overall (unchanged: M2 v2 part DONE, v3 part carried to M5; M4 kept Dexie v2)
  All other REQ statuses unchanged. No M4 REQ is left not DONE.
Files changed:
  src/data/schemas.ts (entryHistoryCurrentEntrySchema: points required on history current[] only) + src/data/schemas.test.ts, src/data/client.test.ts and src/pages/GameweekPage.test.tsx (history fixtures gain the recorded points key)
  src/history/chart.ts, src/history/historyModel.ts (pure geometry/model), src/history/HistoryView.tsx (SVG chart + table + tooltip/keyboard) (+ chart.test.ts, historyModel.test.ts, HistoryView.test.tsx, noChartLibrary.test.ts)
  src/pages/HistoryPage.tsx (+ HistoryPage.test.tsx), src/routes.tsx (/history), src/pages/TeamsPage.tsx (row link to /history?team=)
  src/i18n/translations.ts (history + pages.history keys ar+en), src/index.css (history-point focus ring)
  docs/DATA_CONTRACT.md (history row, Verified shapes note, "History chart (M4)" section, M4 reads/rendered fields), docs/STATUS.md (this report, M4 row, phase count 7/11), docs/REQUIREMENTS.md (REQ-030/031 status cells only)
Stopped at: none
```
