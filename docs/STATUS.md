# STATUS

Last updated: 2026-12-12 by: agent (Phase R session)

## Current state
- Active phase: none
- Phases complete: 3 / 11
- Probe P0: RUN 2026-12-11 (owner-run, completed GW14) — all 8 endpoints status=200 content-type=application/json. Bodies/shapes NOT captured (by design); response shapes and fields remain UNVERIFIED. See "P0 probe evidence" below.
- Project stage: M0 foundation shell built (bilingual ar RTL default / en LTR, dark-only theme, 5 placeholder pages, legal page, PWA shell, Formation M logo). No FPL data, no proxy, no Dexie in M0.
- Next action: start M1 in a separate session (mocks/provisional only; shapes still UNVERIFIED — no live data path or UI beyond team ID + nickname until verified).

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
| M1 FPL teams and data path | NOT STARTED | M0 done | | Probe preferred, not required. fixtures route per D-40 (approved, built here). |
| M2 groups and dashboard | NOT STARTED | M1 done and D-34 shape verified | | Dexie v2 |
| M3 gameweek view | NOT STARTED | M2 done and picks and live fields verified; rules/2026-27.json has autoSubs.rule and captain.multiplier with status verified | | |
| M4 history chart | NOT STARTED | M3 done | | |
| M5 drafts and rules | NOT STARTED | R done AND M3 done (hard gate); player fields (position, club, price) verified in bootstrap-static/; transfers event field verified; Free Hit verified in chips.list | | Dexie v3 |
| M6 backup and comparison | NOT STARTED | M5 done | | |
| M7 explore | NOT STARTED | M3 and M4 done; D-40 settled (approved); D-37 settled | | |
| M8 release | NOT STARTED | all previous phases done | | |

## Owner decisions pending

- [x] P0: probe output received 2026-12-11 (owner-run, completed GW14): 8/8 endpoints status=200 content-type=application/json (status codes, content types, paths only; no bodies). Response shapes/fields still UNVERIFIED.

- [ ] REQ-017 acceptance-text amendment: proposed wording "Dark theme meets WCAG 2.2 AA; contrast recorded in ACCESSIBILITY.md" — pending owner to record (dark-only per owner decision 2026-12-12; light theme retired; current criteria text still says "Dark and light themes meet WCAG 2.2 AA; contrast recorded in ACCESSIBILITY.md").

- [x] D-40: fixtures placement FINAL (2026-12-10). Built in M1. Shape still UNVERIFIED.
  - Decision: approved (choice delegated by owner; recommendation adopted)
  - Built in: M1

- [x] D-34: page cap for `leagues-classic` standings confirmed at 5 pages. Decided 2026-12-10. Still conditional on verified response shape (required in M2).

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
- [ ] Player fields in `bootstrap-static/` used by the M5 engine: position, club, price. Blocks: M5 rules engine.
- [x] Free Hit chip name in `chips.list` (`rules/2026-27.json`). Blocks: M5 baseline, D-23. Verified in Phase R: `rules/2026-27.json` `chips.list` includes Free Hit (status verified; source https://fantasy.premierleague.com/en/help/rules, snapshot `rules/snapshots/fpl-help-rules.txt`, HTTP 200, 2026-12-12).
- [ ] `entry/{id}/transfers/` event field meaning. Blocks: M5 Free Hit baseline, D-23.
- [ ] `leagues-classic/{leagueId}/standings/` response shape. Blocks: M2 public leagues section, D-34.
- [ ] `dream-team/{gw}/` response shape. Blocks: M7.
- [ ] Premier League `robots.txt` and terms of use for the xG and Clean Sheet source. Blocks: M7, D-12.
- [x] 2026/27 FPL rules (squad, budget, selling price, transfers, chips). Blocks: M5, via phase R. Values must come from official 2026/27 pages only (D-08, D-10). Verified via Phase R: `rules/2026-27.json` + `rules/snapshots/` (9 snapshots, all HTTP 200, 2026-12-12; sha256 in `rules/snapshots/index.json`). Caveat: added field `chips.firstHalfDeadline` is conflict/warning-only for M5 (value null; FPL Rules GW19 Fri 1 Jan 20:30 vs premierleague.com Sat 2 Jan 13:30 GMT — no value chosen).

## Blockers

None recorded for technical work. Open owner decision:
- M8 `style-src` is deferred to the M8 session. Default is `'self'`.

## Last agent report

```
Phase: R — Official 2026/27 Rules (commit b9c03b6; this hygiene fix E-11..E-14 docs-only)
Gate check: PASS (no gate for R; deliverables complete: rules/2026-27.json, rules/snapshots/ + index.json with sha256/url/retrievedAt, rules/README.md, scripts/verify-rules.ts offline; no src/ change)
Commands (re-run for THIS docs-only hygiene fix on 2026-12-12; same results as the Phase R round, no code or rules changed since b9c03b6):
  verify-rules: PASS (node scripts/verify-rules.ts, offline/no network: 9 snapshots hash-verified, 17 rule fields structurally valid, 15 required fields present; every verified/conflict quote present verbatim in its snapshot)
  typecheck: PASS (tsc --noEmit, 0 errors)
  lint:      PASS (eslint ., 0 problems)
  test:      PASS (vitest run, 11 files, 45 passed / 0 failed — unchanged)
  build:     PASS (vite build; PWA generateSW precache 15 entries, 876.78 KiB — unchanged)
Requirements:
  REQ-032: BLOCKED (M5 implementation pending; phase R delivered rules/2026-27.json — engine itself not built in R)
  REQ-034: BLOCKED (transfers event field UNVERIFIED, M1/M5 API verification pending; Free Hit chip verified in phase R chips.list)
  REQ-035: BLOCKED (M5 implementation pending; sellingPrice.rule verified in phase R)
  Required fields (all verified unless noted): season verified ("2026/27"); squad.size verified (15); squad.maxPlayersPerClub verified (3); squad.positionQuotas verified; squad.startingXIFormationRules verified; budget.initial verified (£100 million); sellingPrice.rule verified; transfers.freePerGameweek verified (1); transfers.rollover verified (max stored 5); transfers.hitPoints verified (4); chips.list verified (Bench Boost, Free Hit, Triple Captain, Wildcard — 2 each); captain.multiplier verified (2); captain.viceCaptainRule verified; autoSubs.rule verified; deadlines.rule verified (90 minutes before first kick-off).
  Added fields: transfers.maxPerGameweekWithoutChip verified (20); chips.firstHalfDeadline conflict (value null; FPL Rules GW19 Fri 1 Jan 20:30 vs premierleague.com Sat 2 Jan 13:30 GMT — warning-only for M5, no value chosen, chips.list unaffected).
Files changed:
  Phase R (b9c03b6): rules/2026-27.json, rules/snapshots/ (9 snapshots + index.json + .gitattributes eol=lf), rules/README.md, scripts/verify-rules.ts, docs/STATUS.md R row, docs/REQUIREMENTS.md REQ-032/034/035 status fields.
  This hygiene fix: docs/STATUS.md only (byline, phases complete 3/11, next action, two UNVERIFIED ticks, this report; no code, no rules changes).
Stopped at: none.
```
