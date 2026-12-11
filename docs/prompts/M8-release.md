# Phase M8: Release Readiness

Gate (all must hold):
1. M0 through M7 are DONE in `docs/STATUS.md`, each with real pass/fail counts.
2. D-40 and D-37 are settled in `docs/STATUS.md`.
3. D-25b is `[x]` in `docs/STATUS.md`, and `{{CONTACT_EMAIL}}` has no matches in any source, public, function, script, or doc file outside `docs/`.
4. The `style-src` decision is recorded in `docs/STATUS.md` (approved exception or default `'self'`).

If any item fails, stop and report which one. Do not start a partial M8.

Read `00-global-contract.md` first. Then read `DECISIONS.md` (D-24, D-25, D-32, D-38, D-39 in particular), `FACTS.md`, `STATUS.md`, `REQUIREMENTS.md`, `docs/DATA_CONTRACT.md`, and `rules/README.md`. Implement only this phase.

## Goal

Make the application ready to release, and document how the owner releases it. The agent verifies, hardens, tests end to end, and writes the release documents. The agent does not deploy. The owner runs every deployment command.

## Scope

1. **No schema change.** Dexie stays at v3.

2. **Accessibility audit.**
   - Run an automated audit (axe) against every destination in both themes, in both `ar` and `en`, at a mobile and a desktop viewport.
   - Zero violations of WCAG 2.2 AA are allowed. Report any violation with its rule ID, element selector, and the fix applied.
   - Manual checks, recorded in `docs/RELEASE_CHECKLIST.md` as owner-verifiable items: screen reader reading order on the gameweek view, keyboard path through the planner, reduced-motion behaviour.

3. **End-to-end tests (Playwright, D-38).**
   - Playwright is approved in D-38. Add it as a dev dependency only.
   - Every FPL request is intercepted. The same-origin `/api/*` requests are intercepted in the browser and answered from fixtures. No test calls `fantasy.premierleague.com`.
   - Block the FPL host at the network level for the whole run. Fail the suite if any request reaches it.
   - Flows to cover, in both languages, on mobile and desktop viewports:
     - add a team (valid, duplicate, not found), rename, remove;
     - create a group, assign teams, delete the group (teams stay);
     - dashboard filter and partial aggregate label;
     - gameweek view: list and pitch, switch between them, substitution marker, gross and net labels;
     - history chart: range change, table alternative, keyboard tooltip;
     - planner: create draft, check list, "Ready" appears only when all checks pass, no submit control;
     - backup: export, import preview, cancel, merge, replace with confirmation;
     - explore: filters, fixtures selector, xG section shows "Not configured", no candidate UI;
     - theme toggle persists across reload;
     - language switch sets `lang` and `dir`;
     - offline: after first load, the app shell opens with the network disabled.
   - Each flow asserts visible text, not only that the page did not crash.

4. **Security headers and CSP (D-39).**
   - Create `public/_headers` (Cloudflare Pages format) with the CSP exactly as D-39 states, plus:
     - `X-Content-Type-Options: nosniff`
     - `Referrer-Policy: strict-origin-when-cross-origin`
     - `Permissions-Policy` disabling camera, microphone, geolocation, and payment
     - `X-Frame-Options: DENY` (the header counterpart of `frame-ancestors 'none'`)
   - `frame-ancestors` is ignored when set in a `<meta>` tag. It must be sent as a header. Do not rely on a meta tag for it.
   - Cache headers for the shell: `index.html` and `sw.js` not cached long-term; hashed assets cached immutable.
   - Test: the headers file contains each required directive exactly. No `<meta http-equiv="Content-Security-Policy">` contradicts the header.
   - Run the E2E suite with the CSP applied. Zero CSP violations in the console. If the suite cannot apply headers in the local preview server, report it and verify the CSP with a headers-aware static server, or state the gap.

5. **`style-src` decision (M8 item).**
   - The `STATUS.md` decision is either the default `'self'` or an approved exception.
   - Check whether the built app needs any inline style. Report the result.
   - If `'self'` works with zero violations, keep it and record "no exception needed" in `STATUS.md`.
   - If an exception is needed, do not add it yourself. Report the exact directive and the reason. The owner records it.

6. **Dependency audit.**
   - Run `npm audit`. Report the counts by severity.
   - Do not force major-version upgrades. Report any high or critical advisory with its package, version, and a proposed fix. The owner decides.

7. **Release documents.**
   - `docs/RELEASE_CHECKLIST.md`: every gate in this file, each as a checkbox, plus the owner-only steps: probe result on record, D-40 and D-37 settled, D-25b confirmed, `npm audit` reviewed, the production deploy steps, and a post-deploy smoke test on the `*.pages.dev` URL.
   - `README.md` at the repository root:
     - what the app is, in both languages, including the statement that it is independent and unofficial;
     - local development commands (`npm install`, `npm run dev`, `npm test`, `npm run build`, `npm run e2e`);
     - deployment commands for the owner, written as text only. Include a Cloudflare Pages project named `mzagy-kora` and the build output directory. Use this form: `npx wrangler pages deploy dist --project-name=mzagy-kora`. State that the owner runs it.
     - the optional `RATE_LIMITER` binding, and that without it the in-memory fallback applies and is not persistent;
     - the contact address from D-25b;
     - the data-privacy statement (local storage only).
   - Do not add `wrangler` to `package.json` unless it is approved in `DECISIONS.md`. The README documents the command for the owner's machine. If the owner wants wrangler as a dev dependency, that is a decision to make first. Stop and report if it is needed to build.

8. **Production gate.**
   - Check that no file outside `docs/` contains `{{CONTACT_EMAIL}}`. Run `grep -rn "{{CONTACT_EMAIL}}" . --exclude-dir=node_modules --exclude-dir=docs` and report zero matches.
   - Check that the address in the User-Agent, the legal page, and the README is the one recorded in D-25b, and that all three match.
   - Record in `RELEASE_CHECKLIST.md` that production is allowed only after this check passes.

9. **Final verification.**
   - Run typecheck, lint, unit tests, E2E tests, and build. Paste the real counts.
   - Confirm the built output contains no `{{CONTACT_EMAIL}}` and no reference to `Mazagy FPL` (D-03).
   - Confirm `dist/` contains the icons, fonts, manifest, `_headers`, and service worker.
   - Confirm no test or build step made a call to a live FPL host.

## Unverified data

- Any field still UNVERIFIED in `DATA_CONTRACT.md` that a page depends on: the release does not claim that page works with live data. The release notes list it.
- Live FPL behaviour is not tested in M8. CI and E2E use fixtures only (D-38).

## Out of scope

- Running `wrangler deploy`, `wrangler pages deploy`, or any deployment command. The owner runs these.
- Running `scripts/probe-fpl.ts` or any command that calls live FPL.
- Creating a custom domain (D-05).
- Adding a CI workflow that uses secrets, or that calls live FPL. If you add a CI file, it must run only the unit and E2E suites offline.
- Changing any decision in `DECISIONS.md` or any value in `rules/2026-27.json`.
- New features.

## Tests

- **Axe:** zero AA violations on every destination, both themes, both languages, two viewports.
- **E2E flows:** every flow listed in item 3, in both languages, on two viewports.
- **FPL isolation:** the run fails if any request reaches the FPL host.
- **Offline shell:** the shell renders with the network disabled after one prior load.
- **Headers:** `public/_headers` contains each required directive and value exactly.
- **CSP in browser:** zero CSP violations logged during the E2E run.
- **No placeholder:** the built output contains no `{{CONTACT_EMAIL}}`.
- **Brand name:** the built output contains no `Mazagy FPL`.
- **No candidate UI:** the string "MZAGY KORA estimate" appears nowhere in the built output unless D-37 has been enabled. D-37 default is disabled.
- **Wording (REQ-049, REQ-050):** the built output has no visible "account", "login", "password", "news", "video", or "reels" in UI strings.
- **Key parity:** still passes.

Do not write a test whose only check is that a function exists (contract section 9).

## Stop conditions (in addition to the contract)

- Any gate item fails.
- The axe package or any other new dev dependency is not approved in `DECISIONS.md`. Stop at the axe item and report. Do not install it.
- A CSP violation requires `unsafe-inline` or `unsafe-eval` to fix. Stop and report.
- Any step would require a deployment command or a live FPL call.
- `npm audit` reports a critical advisory with no non-breaking fix. Report it and stop before the release documents are marked complete.

## Report

End with the contract section 13 format. Also list:
- Axe result: violations found and fixed, per destination.
- E2E counts by flow, in both languages.
- `npm audit` counts by severity, and any advisory the owner must review.
- The `style-src` finding: whether an exception was needed.
- The header values written to `public/_headers`.
- The output of the placeholder grep and the brand-name check.
- The release gate result: PASS or FAIL, with the failing item.
- Files created: `RELEASE_CHECKLIST.md`, `README.md`, `public/_headers`, and the E2E suite.
- Any REQ ID tagged M8 that is not DONE, with the reason.
