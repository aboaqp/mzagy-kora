# STATUS

Last updated: 2026-12-10 by: owner (planning)

## Current state
- Active phase: none
- Phases complete: 0 / 11
- Probe P0: NOT RUN (owner runs `npx tsx scripts/probe-fpl.ts <teamId> <completedGameweek>` and sends status codes, content types, and paths only)
- Project stage: planning complete. No application code exists yet.
- Next action: owner runs P0. After that, start phase R and phase M0 in separate sessions (R runs in parallel with M0).

## Phase tracker

Allowed values: NOT STARTED | IN PROGRESS | DONE | BLOCKED

| Phase | Status | Gate | Completed on | Notes |
|---|---|---|---|---|
| P0 probe | NOT RUN | none | | Owner runs locally. Sends status codes only. |
| R rules 2026-27 | NOT STARTED | none (parallel with M0) | | Official 2026/27 sources only |
| M0 foundation | NOT STARTED | none | | |
| M1 FPL teams and data path | NOT STARTED | M0 done | | Probe preferred, not required. fixtures route per D-40 (approved, built here). |
| M2 groups and dashboard | NOT STARTED | M1 done and D-34 shape verified | | Dexie v2 |
| M3 gameweek view | NOT STARTED | M2 done and picks and live fields verified; rules/2026-27.json has autoSubs.rule and captain.multiplier with status verified | | |
| M4 history chart | NOT STARTED | M3 done | | |
| M5 drafts and rules | NOT STARTED | R done AND M3 done (hard gate); player fields (position, club, price) verified in bootstrap-static/; transfers event field verified; Free Hit verified in chips.list | | Dexie v3 |
| M6 backup and comparison | NOT STARTED | M5 done | | |
| M7 explore | NOT STARTED | M3 and M4 done; D-40 settled (approved); D-37 settled | | |
| M8 release | NOT STARTED | all previous phases done | | |

## Owner decisions pending

- [ ] P0: probe output received (status codes, content types, and paths only, not bodies). Not yet run.

- [x] D-40: fixtures placement FINAL (2026-12-10). Built in M1. Shape still UNVERIFIED.
  - Decision: approved (choice delegated by owner; recommendation adopted)
  - Built in: M1

- [x] D-34: page cap for `leagues-classic` standings confirmed at 5 pages. Decided 2026-12-10. Still conditional on verified response shape (required in M2).

- [x] D-25a: placeholder `{{CONTACT_EMAIL}}` accepted. Preview allowed. Decided 2026-12-10.

- [x] D-25b: replace `{{CONTACT_EMAIL}}` with `167242025+Mlesh7l@users.noreply.github.com`. Decided 2026-12-10. Production unblocked for this gate only; other release gates still apply.
  - Agent instruction for the phase that performs the replacement: replace every occurrence of `{{CONTACT_EMAIL}}` with the address above, including the User-Agent, which becomes `mzagy-kora/0.1 (+167242025+Mlesh7l@users.noreply.github.com)`. Run `grep -r "{{CONTACT_EMAIL}}" .` and report zero matches.

- [ ] M8: `style-src` decision.
  - Decision: deferred to the M8 session.
  - Default until decided: `style-src 'self'`, no exception.

Not an owner decision: D-12 (xG and Clean Sheet from the official Premier League site) is verified by the agent in M7 (page, robots and terms, attribution). The owner has already named the source.

## UNVERIFIED items (do not build UI on these)

Items stay here until the agent verifies them with evidence in a report, or the owner confirms them in writing. Passing code does not remove an item. When verified, change `[ ]` to `[x]` and note the source (status code, path, or page URL).

- [ ] FPL endpoint stability and CORS behaviour. Blocks: M1 proxy design.
- [ ] `fixtures/` response shape. Blocks: M1 (provisional schema), M7.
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

None yet. The agent replaces this section at the end of each session with its DONE / BLOCKED / NOT VERIFIED report, including the real pass/fail counts from typecheck, lint, test, and build.
