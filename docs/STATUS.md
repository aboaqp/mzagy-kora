# STATUS

Last updated: 2026-12-11 by: agent (M0 polish side task)

## Current state
- Active phase: none
- Phases complete: 2 / 11
- Probe P0: RUN 2026-12-11 (owner-run, completed GW14) — all 8 endpoints status=200 content-type=application/json. Bodies/shapes NOT captured (by design); response shapes and fields remain UNVERIFIED. See "P0 probe evidence" below.
- Project stage: M0 foundation shell built (bilingual ar RTL default / en LTR, themes, 5 placeholder pages, legal page, PWA shell). No FPL data, no proxy, no Dexie in M0.
- Next action: start R and M1 in separate sessions (M1 mocks/provisional only; shapes still UNVERIFIED — no live data path or UI beyond team ID + nickname until verified).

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
| R rules 2026-27 | NOT STARTED | none (start in parallel with M1) | | Official 2026/27 sources only |
| M0 foundation | DONE | none | 2026-12-11 | Breakpoint md (768px). typecheck/lint/test/build all pass (30 tests at M0 completion; 37 passed / 11 files after polish 3315a34). REQ-012 M1 part pending. |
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
- [ ] Free Hit chip name in `chips.list` (`rules/2026-27.json`). Blocks: M5 baseline, D-23.
- [ ] `entry/{id}/transfers/` event field meaning. Blocks: M5 Free Hit baseline, D-23.
- [ ] `leagues-classic/{leagueId}/standings/` response shape. Blocks: M2 public leagues section, D-34.
- [ ] `dream-team/{gw}/` response shape. Blocks: M7.
- [ ] Premier League `robots.txt` and terms of use for the xG and Clean Sheet source. Blocks: M7, D-12.
- [ ] 2026/27 FPL rules (squad, budget, selling price, transfers, chips). Blocks: M5, via phase R. Values must come from official 2026/27 pages only (D-08, D-10).

## Blockers

None recorded for technical work. Open owner decision:
- M8 `style-src` is deferred to the M8 session. Default is `'self'`.

## Last agent report

```
Phase: M0 polish round 2 (Neon Stadium flair)
Gate check: PASS (automated + owner visual layout check; aesthetic flair iteration in this round, final visual acceptance on owner recheck)
Commands:
  typecheck: PASS (tsc --noEmit, 0 errors)
  lint:      PASS (eslint ., 0 problems)
  test:      PASS (vitest run, 11 files, 43 passed / 0 failed)
  build:     PASS (vite build; PWA generateSW precache 15 entries, 870.25 KiB)
Requirements:
  REQ-012: NOT VERIFIED (unchanged; saved-teams part still M1)
  REQ-015: DONE (unchanged; logical utilities only, no new strings)
  REQ-016: DONE (unchanged; ar/en key parity untouched)
  REQ-017: DONE (neon pairs measured in ACCESSIBILITY.md; min text 4.97:1, min non-text 4.69:1)
  REQ-018: NOT VERIFIED (unchanged; real-browser install/offline deferred to M8)
  REQ-019: DONE (unchanged; legal visuals only, text preserved)
  REQ-020: DONE (unchanged; PWA PNG icons untouched)
  REQ-048: DONE (no dead buttons added)
  REQ-049: DONE (unchanged; no login/account wording added)
Files changed:
  src/index.css (neon tokens, page-enter keyframes, reduced-motion off switch)
  src/components/AppShell.tsx (glow layer, duotone active nav, page-enter wrapper, press/lift)
  src/components/icons/ (duotone secondary strokes + NavIcons.test.tsx duotone cases)
  src/pages/PlaceholderPage.tsx, LegalPage.tsx, NotFoundPage.tsx (card top accents, pitch motif, motion)
  src/theme/contrast.test.ts (neon text/non-text pairs)
  ACCESSIBILITY.md (neon palette hexes + measured ratios + icons/flair section)
  docs/STATUS.md (E-09 metadata, E-10 gate record, this report)
Stopped at: none.
Owner visual check (pre-flair, recorded verbatim): "site opens correctly, text/layout correct, nothing misaligned."
Design: Neon Stadium controlled vibrancy - navy+lime kept; neon-a #22D3EE/#0E7490, neon-b #F472B6/#BE185D, deep #155E75/#9D174D (see ACCESSIBILITY.md). Pitch motif decorative only, M3 pitch not built.
```
