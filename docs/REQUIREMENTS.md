# REQUIREMENTS — مصفوفة التتبع

Status values: TODO | DONE | BLOCKED (reason) | NOT VERIFIED (reason). Only the agent updates this file, and only the status column.

| ID | Requirement | Phase | Status |
|---|---|---|---|
| REQ-001 | Add an FPL team by Team ID, validated through the proxy before saving | M1 | DONE |
| REQ-002 | Duplicate team ID is an explicit error state, never a silent merge | M1 | DONE |
| REQ-003 | Trim input and normalize Arabic-Indic digits to Western digits | M1 | DONE |
| REQ-004 | Nickname optional, max 40 characters | M1 | DONE |
| REQ-005 | Remove team deletes only the local record and makes no FPL call | M1 | DONE |
| REQ-006 | Distinct states: invalid ID, not found, private, rate limited, network error, unavailable source, loading | M1 | DONE |
| REQ-007 | Proxy allowlist: non-allowlisted paths (including traversal forms) return 404 with no upstream request | M1 | DONE |
| REQ-008 | Proxy validates id and gw; non-GET returns 405 | M1 | DONE |
| REQ-009 | Proxy Cache-Control matches route TTL; non-2xx responses are not cached | M1 | DONE |
| REQ-010 | Proxy rate limit 60 per minute per IP, concurrency cap 4, retries per D-31 | M1 | DONE |
| REQ-011 | Proxy never forwards cookies, auth headers, or client IP; never sends CORS headers; never returns upstream bodies | M1 | DONE |
| REQ-012 | Offline: shell and saved teams work; cached data is never labelled live | M0, M1 | NOT VERIFIED (M1 part DONE; combined carried to M8 per owner exception (M0 precedent) — saved teams render from Dexie with zero network calls and no live label exists in M1 UI, tested; real-browser offline evidence deferred to M8) |
| REQ-013 | Dexie v1 with createdAt and updatedAt on records; data-mode preference stored in Dexie | M1 | DONE |
| REQ-014 | Real data and DEMO data are never silently mixed; DEMO badge only in demo mode | M1 | DONE |
| REQ-015 | RTL (Arabic) and LTR (English) on shell, nav order, and technical values | M0 | DONE |
| REQ-016 | i18n key parity between ar and en; no hard-coded UI strings | M0 | DONE |
| REQ-017 | Dark theme meets WCAG 2.2 AA; contrast recorded in ACCESSIBILITY.md | M0 | DONE |
| REQ-018 | PWA installable; service worker caches the shell only; prompt to reload on update | M0 | NOT VERIFIED (M0 evidence done: manifest tests, shell-only precache, update-prompt tests, preview HTTP 200; real-browser install/offline-reload deferred to M8) |
| REQ-019 | Bilingual disclaimer and privacy text; contact via mailto button (address not displayed as page text) | M0 | DONE |
| REQ-020 | Original logo and icons (192, 512, maskable 512, apple-touch 180); no FPL, club, or player assets | M0 | DONE |
| REQ-021 | Groups many-to-many; deleting a group never deletes teams | M2 | DONE |
| REQ-022 | Dashboard filter by all teams or one group; aggregate labelled "not an FPL league"; partial aggregates shown as partial | M2 | DONE |
| REQ-023 | Public FPL leagues in a separate section, shown "not enabled" until D-34 is verified | M2 | DONE (D-34 verified 2026-12-12, owner-run probe v2 league 83 pages 1-5; separate labelled section built in M2 with proxy route TTL 900 and verified zod schema) |
| REQ-024 | "Live, provisional" only when round state is confirmed live (D-20, D-21) | M2, M3 | DONE (M2+M3: live only from validated is_current&&!finished — dashboard resolver and gameweek selection/state in M3; bootstrap error/absent keeps "Round state unavailable" and never shows live, tested in both phases) |
| REQ-025 | Gameweek view in list and pitch, from one model; goalkeeper at bottom in both directions; pitch not mirrored | M3 | DONE |
| REQ-026 | Captain multiplier counted once (×2 or ×3, shown as text); gross, transfer cost, and net labelled | M3 | DONE |
| REQ-027 | Auto-substitution tests with hand-calculated expected values | M3 | DONE |
| REQ-028 | Warning when computed total and official total disagree, showing both values | M3 | DONE |
| REQ-029 | "Final" shown only when the round is confirmed finished and checked | M3 | DONE |
| REQ-030 | History chart with 5 (default), 10, and full-season ranges; live gameweek excluded | M4 | DONE (custom SVG at /history from history current[].points; ranges last5/last10/full with hand-calculated sets incl. 12-completed default 8-12; live and finished_points_pending excluded from SVG and table in tests; partial labelled) |
| REQ-031 | History chart has a table alternative and keyboard-accessible tooltips | M4 | DONE (chart/table toggle persisted as ?view= with identical values from one data object; caption + Gameweek/Points headers; one focus stop per point with arrow-key movement, hover/focus tooltip equal to the accessible name, Escape dismisses; SVG role=img computed summary) |
| REQ-032 | Rules engine reads only rules/2026-27.json; not_found and conflict produce warnings, never errors | M5 | DONE (loader is the only src/ importer of the rules file, zod-validated; accessors return typed unavailable for not_found/conflict and engine checks report not_checked with the field name — src/rules/loader.ts + loader/engine tests) |
| REQ-033 | Drafts are local; a static test confirms no FPL write path | M5 | DONE (Dexie v3 drafts local only; static no-write scan GET-only/domain/write-strings green — src/planner/noWriteScan.test.ts) |
| REQ-034 | Free Hit baseline excludes temporary Free Hit transfers; Wildcard transfers kept; mismatch and missing data fall back to labelled manual baseline | M5 | DONE (D-23 baseline from verified picks/transfers/history: FH-event transfers excluded, Wildcard transfers kept, hand fixture FH GW5/WC GW3; manual fallback labelled "Manual baseline. Not from FPL." with kind manual — src/planner/baseline.ts + baseline/PlannerPage tests) |
| REQ-035 | Selling price from the verified rule, or manual entry labelled "manual" | M5 | DONE (selling price implemented in the pure engine from the verified structured sellingPrice.rule — fraction kept on rises rounded down, current price on falls, hand-calculated tests; budget aspect is not_checked with the exact reason when no purchase-price basis/bank input exists, never now_cost-as-purchase) |
| REQ-036 | Dexie v2 and v3 upgrades keep existing data, with tests | M2, M5 | DONE (M2 part: seeded-v1 -> v2 upgrade keeps teams/preferences unchanged; M5 part: seeded-v2 -> v3 upgrade keeps teams/groups/memberships/publicLeagues unchanged with drafts empty — both tested on real fake-indexeddb) |
| REQ-037 | Backup export with schemaVersion, checksum, and local data only | M6 | TODO |
| REQ-038 | Backup import: 5 MB limit, zod validation, checksum check, preview, merge or atomic replace | M6 | TODO |
| REQ-039 | Comparison shows only metrics with verified definitions and labelled freshness | M6 | TODO |
| REQ-040 | Explore uses FPL official data only, with source and fetch time on each statistic | M7 | TODO |
| REQ-041 | Team of the Week shown only for finished gameweeks | M7 | TODO |
| REQ-042 | Captain candidate module disabled by default (D-37) | M7 | TODO |
| REQ-043 | xG and Clean Sheet show "Not configured" with no numbers until D-12 passes (exact official page, robots.txt and terms, attribution) | M7 | TODO |
| REQ-044 | Accessibility audit (axe) passes on every screen in both themes and both locales | M8 | TODO |
| REQ-045 | E2E tests use route interception; CI never calls live FPL; console errors fail the run | M8 | TODO |
| REQ-046 | CSP and security headers verified in a preview build | M8 | TODO |
| REQ-047 | Production release blocked until the contact email is real (D-25) | M8 | TODO |
| REQ-048 | No dead buttons anywhere in the app | M0–M8 | DONE |
| REQ-049 | No login, no passwords, no FPL write requests, no "account" wording for FPL teams | M0–M8 | DONE |
| REQ-050 | No news, video, or reels sections | M0–M8 | TODO |
