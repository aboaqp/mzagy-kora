# STATUS

Last updated: 2026-12-11 by: agent (P0 evidence recorded)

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
| M0 foundation | DONE | none | 2026-12-11 | Breakpoint md (768px). typecheck/lint/test/build all pass (30 tests). REQ-012 M1 part pending. |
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
Phase: M0
Gate check: PASS (gate: none)
Commands:
  typecheck: PASS (tsc --noEmit, 0 errors)
  lint:      PASS (eslint ., 0 problems)
  test:      PASS (vitest run, 10 files, 30 passed / 0 failed)
  build:     PASS (vite build; PWA generateSW precache 15 entries, 858.72 KiB)
Requirements:
  REQ-012: NOT VERIFIED (M0 shell offline done; saved-teams part is M1)
  REQ-015: DONE (direction test; logical utilities only, grep clean)
  REQ-016: DONE (key parity test, ar/en identical key sets)
  REQ-017: DONE (contrast test on shipped CSS; ratios in ACCESSIBILITY.md)
  REQ-018: NOT VERIFIED (M0 evidence done: manifest tests, shell-only precache, update-prompt tests, preview HTTP 200; real-browser install/offline-reload deferred to M8)
  REQ-019: DONE (legal page test, ar and en, D-25b address present)
  REQ-020: DONE (original logo.svg; scripts/build-icons.ts on Node built-ins only, PNG IHDR dimensions asserted)
  REQ-048: DONE (M0 scope; remains binding for M1-M8)
  REQ-049: DONE (M0 scope; remains binding for M1-M8)
Files changed:
  package.json, package-lock.json, tsconfig.json, vite.config.ts, eslint.config.js, index.html, .gitignore
  src/ (main.tsx, App.tsx, routes.tsx, index.css, vite-env.d.ts,
        i18n/translations.ts, i18n/LocaleProvider.tsx,
        theme/ThemeProvider.tsx,
        components/AppShell.tsx, components/NavIcon.tsx, components/UpdatePrompt.tsx,
        pwa/UpdatePromptContainer.tsx,
        pages/PlaceholderPage.tsx, pages/DashboardPage.tsx, pages/TeamsPage.tsx,
        pages/PlannerPage.tsx, pages/ComparePage.tsx, pages/ExplorePage.tsx,
        pages/LegalPage.tsx, pages/NotFoundPage.tsx,
        test/setup.ts, test/match-media.ts, test/render-app.tsx,
        plus tests: App.test.tsx, i18n/translations.test.ts, i18n/LocaleProvider.test.tsx,
        theme/ThemeProvider.test.tsx, theme/contrast.test.ts,
        components/AppShell.test.tsx, components/UpdatePrompt.test.tsx,
        pages/LegalPage.test.tsx, pwa/UpdatePromptContainer.test.tsx, pwa/manifest.test.ts)
  scripts/build-icons.ts
  public/logo.svg, public/manifest.ar.webmanifest, public/manifest.en.webmanifest,
  public/icons/icon-192.png, public/icons/icon-512.png, public/icons/maskable-512.png, public/icons/apple-touch-icon.png,
  public/fonts/IBMPlexSansArabic-Regular.ttf, public/fonts/IBMPlexSansArabic-Bold.ttf,
  public/fonts/Tajawal-Regular.ttf, public/fonts/Tajawal-Bold.ttf,
  public/fonts/IBMPlexSansArabic-OFL.txt, public/fonts/Tajawal-OFL.txt
  ACCESSIBILITY.md, docs/STATUS.md, docs/REQUIREMENTS.md (status column only)
Stopped at: none. Item 6 (icons) was NOT stopped: PNGs are rasterised by a
pure Node built-ins script (zlib + hand-rolled CRC32), so no unapproved
rasteriser dependency was added. Item 7 (fonts) obtained from the Google
Fonts CSS API files (fonts.gstatic.com, HTTP 200) with the OFL licence
texts from the IBM/plex and google/fonts repositories; no CDN at runtime. Real-browser install/offline-reload was
not exercised (no browser run in M0; evidence is build precache + preview
HTTP 200 + jsdom prompt tests).
Breakpoint chosen: Tailwind md = 48rem (768px). Sidebar at >=768px, bottom
navigation below 768px.
Icons: icon-192.png 192x192 (2288 bytes), icon-512.png 512x512 (7336 bytes),
maskable-512.png 512x512 (7336 bytes), apple-touch-icon.png 180x180 (2150 bytes).
Fonts: IBMPlexSansArabic-Regular.ttf (219592 bytes) + IBMPlexSansArabic-OFL.txt;
IBMPlexSansArabic-Bold.ttf (229352 bytes) + same OFL;
Tajawal-Regular.ttf (55072 bytes) + Tajawal-OFL.txt;
Tajawal-Bold.ttf (55520 bytes) + same OFL.
Proposed palette with contrast: see ACCESSIBILITY.md (proposed for owner to
record in FACTS.md; FACTS.md not edited). Worst text pairs: light muted on
canvas 7.03:1, light accent on canvas 7.05:1; worst non-text: dark line on
surface 4.69:1. All text pairs >= 7.03:1, all non-text pairs >= 4.69:1.
Placeholder grep: grep "{{CONTACT_EMAIL}}" in src/, public/, scripts/ ->
zero matches in all three.
REQ not DONE: REQ-012 (cross-phase; M1 part pending), REQ-018 (NOT VERIFIED;
real-browser install/offline-reload deferred to M8). No other M0 REQ is
BLOCKED or NOT VERIFIED.
Dependencies note: runtime deps are react, react-dom, react-router,
vite-plugin-pwa (all D-02). Dev deps are the Vite/React/Tailwind-Vite
integration plugins, Vitest + jsdom + React Testing Library (+ jest-dom and
user-event companions), TypeScript incl. @types/node and @types/react*, and
ESLint for the required lint check. No Dexie, TanStack Query, zod, or
Playwright (added in the phase that first uses them).
```
