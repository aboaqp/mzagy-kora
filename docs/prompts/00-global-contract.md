# 00 — Global Contract (MZAGY KORA)

This file applies to every phase. Read it before the phase file.

## 1. Authority order

When sources conflict, stop and report. Do not resolve a conflict by guessing.

1. `docs/DECISIONS.md`: decisions D-01 to D-40. A decision overrides any prompt.
2. `docs/REQUIREMENTS.md`: acceptance criteria REQ-001 to REQ-050.
3. `docs/FACTS.md`: verified facts with source. Items listed as UNVERIFIED are not facts.
4. `docs/STATUS.md`: phase state. You update it at the end of the session.
5. This file.
6. The phase file you were given.

## 2. Product identity

- Name: "MZAGY KORA" in English and "مزاجي كورة" in Arabic. Never write "Mazagy FPL" (D-03).
- The app is independent and unofficial. It is not affiliated with the Fantasy Premier League or the Premier League. The bilingual legal text must say so.
- The app is read-only with respect to FPL. It never writes to FPL, never logs in, never asks for a password, and never uses the word "account" in UI text (REQ-049).
- The team ID is an identifier, not authentication (D-17).
- No news, video, or reels (REQ-050).
- Season is 2026/27 only. Rules come only from `rules/2026-27.json`, which phase R builds from official 2026/27 pages. Never infer a rule from a previous season (D-08, D-10).

## 3. Stack

- Vite, React, TypeScript (strict).
- Tailwind CSS with logical utilities only: `ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`, `text-end`. Do not use `left-`, `right-`, `ml-`, `mr-`, `pl-`, `pr-`, `text-left`, `text-right` (D-02).
- Dexie for IndexedDB, TanStack Query, React Router, vite-plugin-pwa, zod.
- Vitest and React Testing Library for M0 to M7. Playwright only in M8 (D-32, D-38).
- npm only.
- No chart library. Charts use custom SVG (D-36).
- Do not add a dependency outside this list unless a decision in `DECISIONS.md` approves it first. If you think one is needed, stop and report.

## 4. Hosting and proxy

- Cloudflare Pages, project slug `mzagy-kora`, domain `*.pages.dev`. No custom domain (D-04, D-05).
- The proxy is Pages Functions under `/api/*`, on the same origin. Do not create a separate Worker. Do not enable CORS (D-06).
- Production and preview deployments only (D-07). You never run a deployment yourself.

### 4.1 Allowlist

Only these upstream paths are proxied. The base is `https://fantasy.premierleague.com/api/`.

- `bootstrap-static/`
- `entry/{id}/`
- `entry/{id}/history/`
- `entry/{id}/event/{gw}/picks/`
- `entry/{id}/transfers/`
- `event/{gw}/live/`
- `fixtures/` and `fixtures/?event={gw}` (approved in D-40: built in M1, TTL 3600)
- `leagues-classic/{leagueId}/standings/` (from M2, conditional on verified shape, D-34)
- `dream-team/{gw}/` (from M7, gameweeks 1 to 38, D-35)

Any other path returns 404. Path traversal (`..`, encoded variants, double slashes) returns 404 (REQ-007).

### 4.2 Cache TTL (per upstream path)

| Upstream | TTL (seconds) |
|---|---|
| `bootstrap-static/` | 3600 |
| `entry/{id}/` | 900 |
| `entry/{id}/history/` | 900 |
| `entry/{id}/event/{gw}/picks/` | 900 |
| `entry/{id}/transfers/` | 900 |
| `event/{gw}/live/` | 60 |
| `fixtures/` and `fixtures/?event={gw}` | 3600 |
| `leagues-classic/{leagueId}/standings/` | 900 |
| `dream-team/{gw}/` | 3600 |

The D-14 TTL (24 hours for finished gameweeks) is superseded by D-33. Do not implement it.

### 4.3 Errors

Errors return JSON `{ "error": "<code>" }` with no stack trace and no upstream body.

| Upstream result | Code returned |
|---|---|
| 404 | `not_found` |
| 403 | `private_or_unavailable` |
| 429 | `rate_limited` (honor `Retry-After`) |
| 5xx, network failure, other non-2xx | `unavailable_source` |

### 4.4 Limits and retries

- Rate limit: 60 requests per minute per IP (D-15). Use the `RATE_LIMITER` binding if it exists. If it does not, use the in-memory fallback and document in the report that it is not persistent and is not a hard guarantee.
- Concurrency: at most 4 concurrent upstream requests (D-16).
- Retries: up to 3 attempts for network errors and 5xx. Never retry 4xx. Never loop on 429 (D-31).

### 4.5 User-Agent

The User-Agent is `mzagy-kora/0.1 (+<contact>)`, where `<contact>` is the address recorded in D-25b. Do not hardcode any other address. Do not leave `{{CONTACT_EMAIL}}` in any built or committed file.

### 4.6 Response validation

Every upstream response is validated with zod before the UI uses it. If validation fails, return the error to the caller and report the route and status only. Do not print the response body. Do not build UI on a field marked UNVERIFIED in `STATUS.md`.

## 5. Data and privacy

- Local data lives only in IndexedDB (D-18). The only outbound requests are the allowlisted GET calls through the proxy.
- Dexie schema versions: v1 in M1, v2 in M2, v3 in M5. Each version has an upgrade and a test (D-29).
- Backup format follows D-28 (M6 only).
- No analytics, no third-party scripts, no external fonts or CDNs (D-27, D-39). Any exception needs a decision first.

## 6. Calculations and labels

- Points are shown as gross, transfer cost, and net. Net = gross minus transfer cost. Each figure is labelled (D-22).
- The captain multiplier is applied exactly once per player.
- Auto-substitution rules are tested with hand-calculated expected values (REQ-027). The expected values are written in the test as comments with the reasoning. Never generate expected values by running the code under test.
- If the sum of your calculated gameweek total differs from the official total, show the mismatch warning. Show "Final" only when the official data confirms the gameweek (M3).
- Live state is shown only when the source confirms it (D-21).
- Aggregates over several teams are labelled "not an FPL league" (D-19). Partial aggregates are labelled partial.
- Selling price comes only from the official 2026/27 text (D-10).
- Free Hit baseline follows D-23. A manual fallback is labelled as manual.
- Captain candidates are disabled by default (D-37). When enabled, they carry the exact label "MZAGY KORA estimate. Not a prediction or a guarantee."

## 7. Language, direction, accessibility

- Two languages: Arabic (`ar`, RTL) and English (`en`, LTR). Every key exists in both. A test checks key parity (M0).
- Set `lang` and `dir` on the document when the language changes.
- Digits are Western (0 to 9) in all output (D-26). Team ID input also accepts Arabic-Indic digits and normalises them (M1).
- WCAG 2.2 AA (D-24). Normal text contrast is at least 4.5:1, large text at least 3:1. Focus is always visible. Every control works by keyboard. Reduced motion is respected.
- Fonts are IBM Plex Sans Arabic with Tajawal as fallback, self-hosted (D-27).
- Palette is based on navy `#0B1220`, lime `#B8F34A`, and neutral `#F5F7F2`, adjusted to meet AA. Record the final values in `FACTS.md` after checking contrast.

## 8. Security

- CSP follows D-39: `default-src 'self'`, `script-src 'self'`, `connect-src 'self'`, `img-src 'self' data:`, `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'none'`. `style-src` is `'self'` unless the M8 decision records an exception.
- No secrets in the repository. Team IDs are user data, not secrets, but they are never committed as fixtures.
- Run `npm audit` in M8 and report the result.

## 9. Testing rules

- Tests never call live FPL or any live external source. Use route interception in Playwright (D-38) and mocks in Vitest.
- Report the real pass and fail counts. Never write a count you did not observe.
- A test that only checks that a function exists does not count as acceptance evidence.

## 10. Phase workflow

1. Check the gate in the phase file. If it fails, stop and report.
2. Write a short plan: files to touch, requirement IDs to cover.
3. Implement only this phase. Do not start the next phase, even if it looks easy.
4. Run typecheck, lint, test, and build. Paste the real results.
5. Update `docs/STATUS.md` (phase row, notes, last agent report) and `docs/REQUIREMENTS.md` (status per REQ ID).
6. End with a report.

Each requirement ID gets one status:
- `DONE`: evidence exists and is pasted.
- `BLOCKED`: a stated gate or decision is missing.
- `NOT VERIFIED`: the code exists but the evidence is missing, or the dependency is UNVERIFIED.

Never mark a phase `DONE` if any of its requirement IDs is not `DONE`.

## 11. Things you must not do

- Do not write to FPL, log in, or ask for credentials.
- Do not add an account, a password field, or the word "account" in UI text.
- Do not run `scripts/probe-fpl.ts` or any command that calls live FPL. The owner runs the probe.
- Do not deploy. Do not run `wrangler deploy` or `wrangler pages deploy`. The owner runs deployment.
- Do not edit the text of `DECISIONS.md`, `FACTS.md`, or acceptance criteria in `REQUIREMENTS.md`. You may update status fields only. Propose changes in your report.
- Do not add a number such as D-41 or REQ-051 to any file. Report the missing reference instead.
- Do not carry values from previous seasons into 2026/27 rules.

## 12. Stop conditions

Stop, report, and do not continue if any of these occur:

- A required doc is missing or empty.
- Two sources conflict.
- A route shape fails validation. Report the route and status only.
- A Cloudflare feature is missing. Use the documented fallback and report it.
- A 2026/27 rule value is needed but absent from `rules/2026-27.json`.
- The task needs a write to FPL, a login, or a secret.
- The UI depends on a field still marked UNVERIFIED.
- The phase needs a decision that is still pending.

## 13. Report format (end of every session)

```
Phase: <id>
Gate check: PASS | FAIL (reason)
Commands:
  typecheck: <pass/fail, counts>
  lint:      <pass/fail, counts>
  test:      <pass/fail, counts>
  build:     <pass/fail>
Requirements:
  REQ-xxx: DONE | BLOCKED | NOT VERIFIED (evidence or reason)
Files changed:
  <list>
Stopped at: <none, or the stop condition that applied>
```
