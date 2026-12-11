# DECISIONS — MZAGY KORA

Status key: FINAL = confirmed by owner | PENDING = waiting for owner or verification | ACCEPTED PLACEHOLDER = allowed with a limit | SUPERSEDED = replaced by a later entry.

| ID | Area | Decision | Status |
|---|---|---|---|
| D-01 | Repo | New project from scratch. | FINAL |
| D-02 | Stack | Vite + React + TypeScript; Tailwind CSS with logical utilities only; Dexie (IndexedDB); TanStack Query; React Router; vite-plugin-pwa; zod; Vitest + React Testing Library (M0–M7); Playwright (M8 only); npm. | FINAL |
| D-03 | Product name | UI name "MZAGY KORA" / "مزاجي كورة". Never "Mazagy FPL". | FINAL |
| D-04 | Cloudflare project | Project slug `mzagy-kora`. Verify at creation time. | FINAL |
| D-05 | Domain | No custom domain. Use `*.pages.dev`. | FINAL |
| D-06 | Topology | SPA on Cloudflare Pages; API as Pages Functions under `/api/*`, same origin. No CORS. No separate Worker. | FINAL |
| D-07 | Environments | `production` and `preview` only. | FINAL |
| D-08 | Season | 2026/27. Rules fetched once from official sources, committed as a snapshot, never fetched at runtime. | FINAL |
| D-09 | Rule fields | Each rule stores value, status (verified / not_found / conflict), sourceUrl, quote. Never inferred from prior seasons. | FINAL |
| D-10 | Selling price | Formula taken from the official 2026/27 text only. Until verified: not_found, and dependent drafts show a warning. | FINAL |
| D-11 | Explore (official) | First release uses FPL official data only. | FINAL |
| D-12 | xG and Clean Sheet | Source: official Premier League website. PENDING VERIFICATION: (1) exact page or feed, (2) robots.txt and terms allow automated access, (3) display with attribution allowed. Until all three pass: not_configured. Using the site as a source does not imply endorsement. | PENDING |
| D-13 | Proxy allowlist | Only: bootstrap-static/, entry/{id}/, entry/{id}/history/, entry/{id}/event/{gw}/picks/, entry/{id}/transfers/, event/{gw}/live/, fixtures/. Later additions: leagues-classic (D-34), dream-team/{gw} (D-35). Anything else returns 404. No open proxy. | FINAL |
| D-14 | Cache TTL | bootstrap-static 1 h; live 60 s. The 24 h value for finished gameweeks is SUPERSEDED for entry/* routes by D-33. | FINAL (partly SUPERSEDED) |
| D-15 | Rate limit | 60 requests per minute per client IP. Use the RATE_LIMITER binding if configured. Otherwise a documented best-effort in-memory limiter (does not persist across isolates; not a hard guarantee). Recorded in STATUS.md. | FINAL |
| D-16 | Upstream concurrency | Max 4 concurrent requests from the proxy to FPL. | FINAL |
| D-17 | Team identity | FPL Team ID is an identifier, not authentication or proof of ownership. Positive safe integer. | FINAL |
| D-18 | Local data | Teams, nicknames, groups, drafts, preferences: IndexedDB only. No server-side user data. | FINAL |
| D-19 | Groups | Many-to-many. No hard limit. Deleting a group never deletes teams. Groups are never shown as FPL leagues or rankings. | FINAL |
| D-20 | Round states | Derived from bootstrap-static: upcoming, live, finished, finished_points_pending. Field names must be confirmed by probe or FACTS.md; otherwise show "unknown". | FINAL (field names PENDING) |
| D-21 | "Live" label | Only when the source confirms it updates. Otherwise "last updated" with time. | FINAL |
| D-22 | Points definitions | Gross, transfer cost, and net are always labelled. Net = gross − transfer cost. Captain multiplier never double-counted. | FINAL |
| D-23 | Free Hit baseline | Baseline for gameweek G: picks of the last non-Free-Hit gameweek G' before G, plus later transfers, excluding transfers made during Free Hit gameweeks. Wildcard transfers are kept. If not buildable: warning and labelled manual entry. | FINAL |
| D-24 | Accessibility | WCAG 2.2 AA. Text contrast ≥ 4.5:1, large text ≥ 3:1. Visible focus. Keyboard operable. Screen-reader state labels. Reduced motion respected. | FINAL |
| D-25 | Legal and contact | Placeholder `{{CONTACT_EMAIL}}` accepted. Preview release allowed. Production release blocked until a real email replaces it (checked in M8). | ACCEPTED PLACEHOLDER |
| D-26 | Digits | Western digits 0–9 everywhere. | FINAL |
| D-27 | Arabic font | IBM Plex Sans Arabic (OFL), fallback Tajawal (OFL). Self-hosted. | FINAL |
| D-28 | Backup format | JSON, schemaVersion 1, exportedAt, appVersion, SHA-256 checksum. Import: preview first; Merge by key (newest updatedAt wins, tie keeps local and reports it) or Replace (explicit confirmation, one transaction). Reject unknown schemaVersion and bad checksum. | FINAL |
| D-29 | Dexie versioning | v1 in M1, v2 in M2, v3 in M5. Each bump has an explicit upgrade and a test. | FINAL |
| D-30 | Service worker updates | Prompt the user to reload. Never update silently. | FINAL |
| D-31 | Retry policy | Up to 3 attempts with exponential backoff for network errors and 5xx. Never retry 4xx. No retry loop on 429. | FINAL |
| D-32 | Testing | Vitest + RTL in M0–M7. Playwright in M8. | FINAL |
| D-33 | Entry route cache | entry/{id}/* routes: 900 s. Supersedes the 24 h value in D-14 until the proxy can determine finished state safely. | FINAL |
| D-34 | Public FPL leagues | leagues-classic/{leagueId}/standings/ added in M2 only after the response shape is verified. Query allowed: page_standings only. Page cap is set in M2 and recorded here (proposed: 5 pages). Shown in a separate section, never mixed with local groups. | FINAL (conditional) |
| D-35 | Allowlist and chart ranges | dream-team/{gw} (gw 1–38) added in M7. fixtures/ TTL 3600 s. Chart ranges in M4: 5 (default), 10, full season. | FINAL |
| D-36 | Chart library | Custom SVG. No chart library. | FINAL |
| D-37 | Captain candidates | Disabled by default. Enabled only after the formula, verified FPL inputs, and deterministic tests are documented in docs/EXPLORE_MODELS.md. Label: "MZAGY KORA estimate. Not a prediction or a guarantee." | FINAL (default OFF) |
| D-38 | Playwright | Approved for M8. Route interception. CI never calls live FPL. | FINAL |
| D-39 | Security and CSP | default-src 'self'; script-src 'self'; connect-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'. style-src: 'self' by default; any exception recorded in M8. | FINAL |
| D-40 | Fixtures placement | `fixtures/` and `fixtures/?event={gw}` are built in M1 with the other proxy routes, TTL 3600 seconds. Choice delegated by owner; assistant recommendation adopted. Shape UNVERIFIED until the agent records a source; M1 uses a provisional zod schema. Reversal if ever needed: move the route to M3 and update M1 and `00-global-contract.md` section 4.1. | FINAL (2026-12-10) |
