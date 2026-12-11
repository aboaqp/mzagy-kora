# Phase M1: FPL Teams and Data Path

Gate: M0 must be DONE in `docs/STATUS.md` with real pass/fail counts. Probe P0 is preferred but not required. If the probe has not run, the entry response shape is UNVERIFIED and the rules in "Unverified data" apply.

Read `00-global-contract.md` first. Then read `DECISIONS.md`, `FACTS.md`, `STATUS.md`, and `REQUIREMENTS.md`. Implement only this phase.

## Goal

The user can add FPL team IDs locally, see them, rename them, and remove them. The app can request allowlisted FPL data through the same-origin proxy. M1 has no calculations, no groups, no gameweek view, and no history.

## Scope

1. **Team ID parsing.** A pure function, unit-tested, with no network.
   - Trim surrounding whitespace.
   - Convert Arabic-Indic digits (U+0660 to U+0669) and Extended Arabic-Indic digits (U+06F0 to U+06F9) to Western digits 0 to 9 (D-26).
   - Accept only digits after normalisation.
   - Accept only a positive safe integer no greater than 2147483647.
   - Return a typed error for each failure: `empty`, `not_integer`, `out_of_range`.
   - Leading zeros are not decided in `DECISIONS.md`. Choose a behaviour, test it, and report it.

2. **Add flow with validation before save.**
   - Parse the ID. On failure, show the error and stop.
   - Check for a duplicate in IndexedDB. If one exists, show a duplicate error and do not write.
   - When the provider is `real`, request `entry/{id}/` through the proxy. Save only if the response is valid.
   - On `not_found`, `private_or_unavailable`, `rate_limited`, or `unavailable_source`, show the matching state and do not save.
   - Adding a team needs the network in `real` mode. Report this behaviour.

3. **Nickname.** Optional. Trimmed. At most 40 characters, counted by code point, so Arabic letters count as one each.

4. **Remove.** Deletes the local record only. Show a confirmation. The text must say that the removal is local and does not affect FPL. This action never sends a request to FPL.

5. **States.** Each screen that loads data has these states, each with text in both languages: `loading`, `empty`, `error`, `not_found`, `private_or_unavailable`, `rate_limited`, `unavailable_source`. Show a retry control where a retry is meaningful. Do not show retry for `not_found`.

6. **Proxy (Pages Functions, same origin).** Implement a catch-all function under `functions/api/`.
   - Allow only `GET`. Any other method returns 405 with `{ "error": "method_not_allowed" }`. This code is new. List it in `DATA_CONTRACT.md` and in your report.
   - Reject before matching if the path contains `..`, `%`, `\`, `//`, or control characters.
   - Match the remaining path against an exact allowlist. Anything else returns 404 `not_found`. This includes traversal variants (REQ-007).
   - Validate team IDs with the same rule as the parser. Validate gameweeks as integers 1 to 38.
   - Allowlist for M1: `bootstrap-static/`, `entry/{id}/`, `entry/{id}/history/`, `entry/{id}/event/{gw}/picks/`, `entry/{id}/transfers/`, `event/{gw}/live/`.
   - Fixtures: check `STATUS.md` for D-40. If approved, also allow `fixtures/` and `fixtures/?event={gw}`. If pending or rejected, do not allow them in M1. Mark the fixtures item BLOCKED in your report. Do not invent a default.
   - Do not allow `leagues-classic` (M2) or `dream-team` (M7) in M1.
   - Cache each route with the TTL in contract section 4.2, using `Cache-Control: s-maxage` and the Cache API where available.
   - Map upstream results to error codes exactly as contract section 4.3.
   - Send the header `User-Agent: mzagy-kora/0.1 (+167242025+Mlesh7l@users.noreply.github.com)` on every upstream request. Forward no cookies and no other client headers. Treat redirects and 3xx as non-2xx.
   - On success, return the upstream JSON body with `Content-Type: application/json`. Pass no other upstream header.
   - Error bodies are only `{ "error": "<code>" }`. No stack traces, no upstream body.

7. **Rate limit and concurrency (D-15, D-16).**
   - 60 requests per minute per client IP, keyed on `CF-Connecting-IP`.
   - Use the `RATE_LIMITER` binding if the environment provides it. If it does not, use an in-memory fallback and state in the report that it is not persistent and not a hard guarantee.
   - At most 4 upstream requests in flight at once. This limit applies per isolate, not globally. Report that.
   - A request that waits for a slot longer than 5 seconds returns 503 `unavailable_source`. The 5-second value is not in `DECISIONS.md`. Report it.

8. **Retries (D-31).** Up to 3 attempts in total for network errors and 5xx. Never retry 4xx. Never retry 429. Report the backoff values you chose; they are not in `DECISIONS.md`.

9. **Providers.**
   - `real`: calls the proxy.
   - `demo`: returns local synthetic data.
   - Default: `real`.
   - Demo mode is visible on screen with the label "Demo data. Not from FPL."
   - Demo team IDs come from a reserved range that the app treats as demo. Use 900001 and above. Report this choice; it is not in `DECISIONS.md`.
   - Demo data must contain no real team names, no real player names, and no real IDs.

10. **Dexie v1 (D-29).**
    - Database name `mzagy-kora`.
    - Table `teams`, primary key `teamId` (number). Fields: `nickname` (string or null), `createdAt`, `updatedAt` (ISO 8601 strings).
    - Index on `updatedAt`.
    - Test: a fresh database opens at version 1, the schema matches, and create, read, update, and delete work.
    - Version 1 has no earlier version to upgrade from. State that in the test name.

11. **Data path.**
    - TanStack Query for reads from the proxy.
    - zod schema per response used in M1. Validate every response before the UI uses it (contract section 4.6).
    - Show the official team name only if the probe verified that field. Otherwise show the nickname and the ID only.

12. **Documentation.** Create `docs/DATA_CONTRACT.md`. For each allowlisted route, record: path pattern, parameters and validation, TTL, zod schema name, error codes, and verification status (VERIFIED or UNVERIFIED, with the source if verified).

## Unverified data

If the probe has not run, the entry response shape is UNVERIFIED. Then:
- Use a zod schema marked `provisional` in `DATA_CONTRACT.md`.
- Build the proxy and the add flow against mocks only.
- Do not show any field beyond the ID and the nickname.
- Report each UI element that depends on an UNVERIFIED field.

## Out of scope

- Groups, dashboard, gameweek view, history, drafts, backup, comparison, Explore UI, dream-team, and public leagues.
- Any UI for fixtures, even if the route is allowed.
- Any live call to FPL. Tests use mocks and route interception only. Do not run `scripts/probe-fpl.ts`.
- Deployment and `wrangler deploy` or `wrangler pages deploy`.
- Adding `wrangler` or any Cloudflare types package. Write the function against a locally declared `Env` and standard `Request` and `Response`, so no new dependency is needed. If you believe a dependency is required, stop and report.

## Tests (Vitest and RTL, no network)

- **Parsing:** a table covering Arabic-Indic digits, Extended Arabic-Indic digits, whitespace, `0`, `1`, `2147483647` (valid), `2147483648` (invalid), decimals, signs, empty input, letters, mixed scripts, and leading zeros.
- **Duplicate:** adding the same ID twice produces the duplicate error and exactly one record.
- **Validation before save:** when the mocked proxy returns `not_found`, nothing is written to IndexedDB.
- **Nickname:** 40 code points is accepted; 41 is rejected; an Arabic string of 40 letters is accepted.
- **Remove:** deletes the local record only. A spy confirms that no request is sent.
- **Allowlist:** each allowed path reaches the mocked upstream. Each disallowed path returns 404. Traversal variants (`..`, `%2e%2e`, `//`, `\`) return 404.
- **Method:** a non-GET request returns 405 `method_not_allowed`.
- **Error mapping:** each upstream status maps to the code in contract section 4.3.
- **Error body:** the body has exactly one key, `error`, and contains no stack text.
- **Retries:** a 5xx is attempted 3 times in total. A 4xx is attempted once. A 429 is attempted once and returns `rate_limited` with `Retry-After`.
- **Rate limit:** the 61st request within a minute returns 429 `rate_limited`. The window resets after 60 seconds (use a fake clock).
- **Concurrency:** with deferred mock responses, no more than 4 upstream requests are in flight at once.
- **User-Agent:** the outgoing header equals the value in item 6 exactly.
- **Dexie v1:** the schema test and CRUD test described in item 10.
- **States:** each state renders text in both `ar` and `en`.
- **Wording (REQ-049):** no new UI string contains "account", "login", or "password".
- **Key parity:** still passes after new keys are added.

Do not write a test whose only check is that a function exists (contract section 9).

## Stop conditions (in addition to the contract)

- M0 is not DONE in `STATUS.md`.
- A new dependency is required and not approved in `DECISIONS.md`.
- The `RATE_LIMITER` binding has an API you cannot confirm. Use the fallback and report.
- The Cache API is unavailable in the test environment. Use a no-op cache in tests and report it.

## Report

End with the contract section 13 format. Also list:
- Leading-zero behaviour you chose.
- Retry backoff values and the 5-second queue timeout.
- Whether `RATE_LIMITER` was present, and which rate-limit mode you used.
- The fixtures decision you applied (allowed, or BLOCKED pending D-40).
- The `method_not_allowed` code, and where it appears in `DATA_CONTRACT.md`.
- Every UI element that depends on an UNVERIFIED field.
- The demo ID range you used.
- Any REQ ID tagged M1 that is not DONE, with the reason.
