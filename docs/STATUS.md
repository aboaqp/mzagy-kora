# STATUS

Last updated: 2026-12-12 by: agent (M2 builder round)

## Current state
- Active phase: M2 builder round complete, awaiting fixer verification (phase row stays IN PROGRESS: REQ-022/024/036 are open)
- Phases complete: 4 / 11
- Probe P0: RUN 2026-12-11 (owner-run, completed GW14) — all 8 endpoints status=200 content-type=application/json. Bodies/shapes NOT captured (by design); response shapes and fields remain UNVERIFIED. See "P0 probe evidence" below.
- Project stage: M1 DONE (closed 2026-12-12). M2 builder round delivered (awaiting fixer verification): Dexie v2 groups/memberships/publicLeagues, dashboard with URL filter and UNVERIFIED fallbacks ("Not available yet", "Round state unavailable"), and the D-34 public-leagues proxy route + section on the verified schema. M2 is NOT DONE: overall-points and round-state fields remain UNVERIFIED (REQ-022/024 open; REQ-036 v3 part pending M5). Teams UI regime unchanged (team ID + nickname only).
- Precache budget: 1158.74 KiB / 15 entries at M2 builder build (was 1121.69 KiB at D-34 recording); >500 kB chunk warning accepted; code-splitting decision by M8.
- Next action: fixer verifies the M2 builder round (re-run gates; check exact labels, unverified fallbacks with no sum in DOM, leagues paging). M3 is NOT started: its gate requires M2 DONE, which is blocked on REQ-022/024 verification. Owner preview-smoke cache/CF/limiter observations remain pending in Blockers.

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
| M2 groups and dashboard | IN PROGRESS | M1 done and D-34 shape verified | | Builder round complete 2026-12-12 (awaiting fixer): Dexie v2 (v1 teams unchanged, seeded-v1 upgrade test), groups many-to-many + team-removal membership cascade, dashboard URL filter with unverified aggregate/round-state fallbacks, public-leagues section + proxy route TTL 900 on the verified D-34 schema. NOT DONE (never DONE with open REQs, M1 precedent): REQ-022 NOT VERIFIED (overall-points field UNVERIFIED), REQ-024 NOT VERIFIED (round-state fields UNVERIFIED), REQ-036 NOT VERIFIED overall (M2 v2 part DONE, v3 pending M5). REQ-021/023 DONE. |
| M3 gameweek view | NOT STARTED | M2 done and picks and live fields verified; rules/2026-27.json has autoSubs.rule and captain.multiplier with status verified | | |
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
- [ ] `entry/{id}/event/{gw}/picks/` response shape and privacy. Blocks: M3.
- [ ] `event/{gw}/live/` field names. Blocks: M3 live state.
- [ ] Round state fields in `bootstrap-static/` (current, finished, is_current, and similar). Blocks: M2 round states, D-20.
- [ ] Overall points field in `entry/{id}/`. Blocks: REQ-022 production dashboard aggregate. M2 shows "Not available yet" with no sum (owner-accepted fallback for this phase); the pure aggregate logic is unit-tested behind that gate and no field name is guessed.
- [ ] Player fields in `bootstrap-static/` used by the M5 engine: position, club, price. Blocks: M5 rules engine.
- [x] Free Hit chip name in `chips.list` (`rules/2026-27.json`). Blocks: M5 baseline, D-23. Verified in Phase R: `rules/2026-27.json` `chips.list` includes Free Hit (status verified; source https://fantasy.premierleague.com/en/help/rules, snapshot `rules/snapshots/fpl-help-rules.txt`, HTTP 200, 2026-12-12).
- [ ] `entry/{id}/transfers/` event field meaning. Blocks: M5 Free Hit baseline, D-23.
- [x] `leagues-classic/{leagueId}/standings/` response shape. Blocks: M2 public leagues section, D-34. Verified in D-34 recording round: owner-run probe v2 (league 83, pages 1–5, all 200 application/json, 2026-12-12) — top-level {last_updated_data, league, new_entries, standings}; standings object {has_next:boolean, page:number, results[50] entries with 9 union keys}; league object 13 typed keys; new_entries object {has_next, page, results}; total_pages absent (has_next + cap 5). Full structure + caveats in docs/DATA_CONTRACT.md ("leagues-classic standings" section); route implementation (allowlist/TTL 900/zod) remains M2.
- [ ] `dream-team/{gw}/` response shape. Blocks: M7.
- [ ] Premier League `robots.txt` and terms of use for the xG and Clean Sheet source. Blocks: M7, D-12.
- [x] 2026/27 FPL rules (squad, budget, selling price, transfers, chips). Blocks: M5, via phase R. Values must come from official 2026/27 pages only (D-08, D-10). Verified via Phase R: `rules/2026-27.json` + `rules/snapshots/` (9 snapshots, all HTTP 200, 2026-12-12; sha256 in `rules/snapshots/index.json`). Caveat: added field `chips.firstHalfDeadline` is conflict/warning-only for M5 (value null; FPL Rules GW19 Fri 1 Jan 20:30 vs premierleague.com Sat 2 Jan 13:30 GMT — no value chosen).

## Blockers

- REQ-012: M1 part DONE; combined carried to M8 per owner exception (M0 precedent). Real-browser offline evidence deferred to M8.
- M2 NOT DONE: REQ-022 (overall-points field UNVERIFIED — dashboard aggregate fallback only), REQ-024 (round-state fields UNVERIFIED — "Round state unavailable", never live), REQ-036 v3 part pending M5. M3 gate (M2 done) therefore not met.
- RATE_LIMITER: in-memory fallback limiter in use (per-isolate map; does not persist across isolates; not a hard guarantee). Binding API unconfirmed without an unapproved types package (M1 stop condition).
- Edge smoke (owner-reported on preview `main.mzagy-kora.pages.dev` after `60a6bd5`): deployed Pages Function + real-mode entry add-flow live-verified end-to-end by owner WITH observed response headers (Status 200 OK; `Cache-Control: public, s-maxage=900`; `Content-Type: application/json`; cf-ray present at edge MRS; `cf-cache-status` NOT supplied — no HIT claimed; no bodies recorded; saved team renders local fallback/ID/date only per the unverified regime). Still pending observation: internal Cache API hit behaviour/expiry, `CF-Connecting-IP` keying, and per-isolate rate/concurrency limits (agents do not deploy).

Open owner decision:
- M8 `style-src` is deferred to the M8 session. Default is `'self'`.

## Last agent report

```
Phase: M2 groups, dashboard, public leagues (builder round; awaiting fixer verification)
Gate check: PASS (M1 DONE in STATUS; leagues-classic shape verified in DATA_CONTRACT - owner-run probe v2, league 83, pages 1-5, all 200 application/json, 2026-12-12. Overall-points and round-state fields remain UNVERIFIED; owner accepted the prompt fallback for this phase)
Commands (2026-12-12):
  verify-rules: PASS (node scripts/verify-rules.ts, offline: 9 snapshots hash-verified, 17 rule fields structurally valid, 15 required fields present)
  typecheck: PASS (tsc --noEmit, 0 errors)
  lint:      PASS (eslint ., 0 problems)
  test:      PASS (vitest run, 26 files, 273 passed / 0 failed)
  build:     PASS (vite build; PWA generateSW precache 15 entries, 1158.74 KiB; >500 kB chunk warning only, accepted)
Requirements:
  REQ-021: DONE (many-to-many groups; group delete removes memberships only with team counts before/after tested; "teams stay in the app" confirmation; local assign/unassign only)
  REQ-022: NOT VERIFIED (dashboard filter All teams/one group via URL ?group=<id> and exact aggregate label DONE; overall-points field UNVERIFIED so production aggregate shows "Not available yet" with no sum in DOM and no production partial totals - partial logic hand-calculated-tested behind the gate)
  REQ-023: DONE (D-34 verified with recorded source; separate "Public FPL league (official)" section, proxy route TTL 900, verified zod schema, paging by has_next cap 5)
  REQ-024: NOT VERIFIED (round-state fields UNVERIFIED; UI shows "Round state unavailable", never derives from dates, "live" only via an explicitly verified source flag which production does not pass)
  REQ-036: NOT VERIFIED overall (M2 part DONE: seeded-v1 -> v2 upgrade keeps teams/preferences unchanged, new tables present, tested; v3 part pending M5)
M2 extras (per phase prompt):
  Group name rule: trimmed, 1-40 code points; uniqueness key = trimmed name with toLowerCase() (locale-insensitive Unicode default mapping) - Latin letters case-insensitive ("Friends" = " friends " = "FRIENDS"), Arabic compares exactly (no case), no diacritic stripping or further normalisation (src/groups/groupName.ts).
  Team-removal behaviour: removing a team also removes its groupTeams memberships in the same Dexie transaction (builder choice, not in DECISIONS.md); groups and other teams' memberships untouched. League IDs use the M1 parser with NO demo-range logic.
  publicLeagues table: created because D-34 is verified (prompt condition). Fields: leagueId PK, name nullable (cached from league.name when standings are fetched, null until then), createdAt/updatedAt. Standings rows are not stored locally.
  page_standings validation: integer 1..5 forwarded upstream (leading zeros normalised); 0, 6 and non-integers -> 404 not_found with no upstream request; any extra query parameter DROPPED before upstream (repeated page_standings: first value wins; absent: upstream default page). TTL 900.
  UNVERIFIED-fallback UI elements: (1) dashboard overall-points aggregate - "Not available yet", no sum computed/shown; (2) dashboard round state - "Round state unavailable", never from dates; (3) official entry team name still never rendered (M1 regime). club_badge_src is schema-tolerated but badge images are not rendered this phase.
  Aggregate fields + verification source: none used in production (overall points in entry/{id}/ has no verified source). Pure aggregateOverallPoints (src/dashboard/aggregate.ts) is unit-tested with hand-calculated fixtures (1000 + 1200 = 2200, 2 of 3 counted, partial) behind OVERALL_POINTS_FIELD_VERIFIED=false.
Files changed:
  src/db/database.ts (Dexie v2; v1 stores unchanged), src/db/teamsRepository.ts (remove cascades memberships), src/db/groupsRepository.ts + src/db/dashboardRepository.ts (groups/memberships/publicLeagues, local only), src/groups/groupName.ts, src/dashboard/aggregate.ts, src/dashboard/roundState.ts, src/leagues/leagueStandings.ts, src/leagues/addPublicLeague.ts, src/data/schemas.ts (leagueStandingsSchema), src/data/client.ts (fetchLeagueStandings), functions/api/[[path]].ts (leagues-classic route TTL 900), src/pages/DashboardPage.tsx (dashboard+groups), src/pages/PublicLeaguesSection.tsx, src/i18n/translations.ts (dashboard/groups/leagues keys ar+en)
  Tests: updated database/proxy/AppShell tests for v2 + leagues route + real dashboard; new migration, groupsRepository, groupName, aggregate, roundState, leagueStandings, addPublicLeague, DashboardPage, PublicLeaguesSection tests (mocks/real fake-indexeddb only, zero network)
  docs/DATA_CONTRACT.md (leagues route row + M2 route subsection: path/validation/TTL 900/schema name/error codes/D-34 source; fallback UI fields), docs/STATUS.md (this report, M2 row IN PROGRESS, D-34 line de-conditionalised, overall-points UNVERIFIED bullet, blockers), docs/REQUIREMENTS.md (status cells REQ-021/022/023/024/036 only). DECISIONS/FACTS/criteria text untouched.
Stopped at: none for builder scope (no probe-fpl/probe-league run, no live FPL call, no deploy). Phase NOT DONE because REQ-022/024/036 remain open above; fixer verification is next.
```
