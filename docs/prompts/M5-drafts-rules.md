# Phase M5: Local Drafts and Rules Engine

Gate (hard gate, all must hold):
1. Phase R is DONE in `docs/STATUS.md`, and `rules/2026-27.json` exists with every required field in `rules/README.md` recorded as `verified`, `not_found`, or `conflict`.
2. M3 is DONE in `docs/STATUS.md` with real pass/fail counts.
3. `entry/{id}/transfers/` event field meaning is verified with a recorded source. D-23 depends on it.
4. Player fields used by the engine (position, club, price) are verified in `bootstrap-static/` with a recorded source.
5. The chip name for Free Hit is `verified` in `rules/2026-27.json` (`chips.list`).

If any item fails, stop and report which one. Do not build a partial M5.

Read `00-global-contract.md` first. Then read `DECISIONS.md`, `FACTS.md`, `STATUS.md`, `REQUIREMENTS.md`, `docs/DATA_CONTRACT.md`, and `rules/README.md`. Implement only this phase.

## Goal

The user can build local drafts of a squad for a team: transfers in and out, captain, vice-captain, bench order, and chip choices. The app checks each draft against the 2026/27 rules and reports violations. Drafts are never sent to FPL. The app reads its rules only from `rules/2026-27.json`.

## Scope

1. **Dexie v3 (D-29).**
   - Keep v1 (`teams`) and v2 (`groups`, `groupTeams`, and `publicLeagues` if it exists) unchanged.
   - Add table `drafts`: `id` (auto), `name` (string, 1 to 40 code points), `teamId` (number or null), `baseline` (object: `kind` is `"fpl"` or `"manual"`, plus the player IDs), `changes` (array of transfer, captain, vice, bench, and chip entries), `rulesVersion` (`"2026/27"`), `rulesSha256` (the snapshot hash recorded in `rules/snapshots/index.json` for the file that was used), `createdAt`, `updatedAt`. Index on `teamId` and `updatedAt`.
   - Upgrade test: a seeded v2 database (teams, groups, memberships) upgrades to v3, every existing row is unchanged, and `drafts` exists and is empty.

2. **Rules loader.**
   - One module reads `rules/2026-27.json`, validates it with zod, and exposes typed accessors.
   - Each accessor returns the value only when its status is `verified`. For `not_found` or `conflict`, it returns a typed "unavailable" result with the field name.
   - The loader is the only place in `src/` that imports the rules file. No other module may hard-code a squad size, quota, budget, chip count, or hit cost.

3. **Rules engine (pure functions, no DOM, no network, no IndexedDB).**
   - Input: a draft, the baseline squad, player metadata, and the loaded rules object.
   - Output: a list of checks. Each check has `id`, `status` (`pass`, `violation`, or `not_checked`), the rule field it reads, and the reason when `not_checked`.
   - Checks, each only when its rule field is verified:
     - squad size;
     - maximum players from one club;
     - position quotas in the squad and in the starting XI;
     - allowed starting XI formations;
     - budget (see item 5);
     - free transfers per gameweek and rollover, using the cap from the rules file;
     - hit points per extra transfer;
     - chip usage (count and usage rules from `chips.list`);
     - captain and vice-captain present in the XI.
   - A `not_checked` check never counts as a pass. The UI shows it as "Not checked: <reason>".

4. **Baseline (D-23).**
   - For a Free Hit gameweek G, the baseline is the squad picked for G', where G' is the last gameweek before G that was not a Free Hit gameweek. Then apply the transfers made after G' except those made in Free Hit gameweeks.
   - Wildcard transfers are kept as normal transfers.
   - Reads picks through the proxy (TTL 900 s) and transfers through the proxy (TTL 900 s). Validate both with zod.
   - Fallback: the user enters a baseline manually. A manual baseline is labelled "Manual baseline. Not from FPL." on every screen that shows it, and the draft stores `kind: "manual"`.
   - If the transfers field is not verified, only the manual fallback is available.

5. **Budget and selling price.**
   - The budget starts from `budget.initial`.
   - Selling price follows `sellingPrice.rule` only. The rule must be in a form the agent can implement exactly. If the verified value is prose only and has no structured parameters, the budget check returns `not_checked` with the reason "Selling price rule has no structured form". Do not translate prose into code silently. Record the mapping from wording to code in the report, so the owner can review it.
   - The formula is never taken from a previous season (D-10).

6. **Planner page (destination from M0).**
   - Create, rename, delete, and open drafts. Delete removes the draft only.
   - Edit a draft: choose transfers in and out, set captain, vice-captain, bench order, and chips.
   - Show the check list with pass, violation, and not-checked states. Violations do not block saving the local draft. They block nothing except the labelled "Ready" indicator, which appears only when every check is `pass`.
   - Every draft screen carries the label "Local draft. Not submitted to FPL." in both languages.
   - There is no submit, confirm transfer, or send button. Any such control is a violation of this phase.

7. **Rules provenance on screen.**
   - Each check shows its rule's source URL and the rules file's snapshot hash, so the user can see which official text the check used.

8. **Documentation.** Update `docs/DATA_CONTRACT.md` for the transfers and player fields used by the engine, with their verification status and source. Record the Dexie v3 schema.

## Unverified data

- Transfers event field meaning: gate. Required by D-23.
- Selling price rule form: if prose only, the budget check is `not_checked`.
- Any rule field with status `not_found` or `conflict`: its check is `not_checked` with the field name.

For each UNVERIFIED field the UI depends on, show the fallback text and report it. Do not guess field names.

## Out of scope

- Any write to FPL. No transfer submission, no team edit, no login.
- Captain candidates and estimates (M7, D-37).
- Backup, export, import, and comparison (M6).
- Explore and dream-team (M7).
- Changing any value in `rules/2026-27.json`. Report any issue; do not edit it.
- Running `scripts/probe-fpl.ts` or any command that calls live FPL. Tests use mocks and route interception only.
- Deployment.

## Tests (Vitest and RTL, no network)

Rules in the tests come from fixtures that are clearly labelled `TEST FIXTURE. Not 2026/27 values.` The tests never use the real rule values as expected numbers, except in the test that proves the app reads the real file.

- **Dexie v3 migration:** seeded v2 data upgrades to v3 unchanged; `drafts` exists.
- **Loader:** a `verified` field returns its value; a `not_found` field returns the unavailable result with the field name; a `conflict` field does the same.
- **Engine, hand-calculated:** for each check, a fixture rule and a fixture draft with expected status written by hand, with the arithmetic as comments. Include at least:
  - squad size exactly at the limit passes; one above fails;
  - a club count at the maximum passes; one above fails;
  - a position quota violated in the XI but satisfied in the squad is reported in the XI check only;
  - an unlisted formation fails;
  - a draft with more transfers than free transfers yields the hit count from `hitPoints`, computed by hand;
  - rollover is applied only up to the cap in the fixture;
  - a chip used more times than allowed fails;
  - captain absent from the XI fails the captain check.
- **Not checked is not pass:** a draft with a `not_found` budget rule shows "Not checked", and the "Ready" indicator does not appear.
- **Mutation test:** change one value in the rules fixture and the engine result changes accordingly. This proves the engine reads the rules object and does not embed constants.
- **Real file test:** the loader reads `rules/2026-27.json`, validates it, and every field's status is one of the three allowed values.
- **Baseline, hand-calculated:** a fixture season with a Free Hit in gameweek 5 and a Wildcard in gameweek 3. Expected baseline for gameweek 5 is the picks of gameweek 4 plus the transfers after gameweek 4 excluding those in Free Hit gameweeks, with the Wildcard transfers kept. Write each step as a comment.
- **Manual baseline:** the label "Manual baseline. Not from FPL." appears, and the draft stores `kind: "manual"`.
- **No FPL write path (static test):** a test scans `src/` and `functions/` and fails on:
  - any request method other than GET in code that calls `fetch` against `/api/`;
  - any string containing `fantasy.premierleague.com` outside the proxy module;
  - any identifier or UI string containing `submit`, `confirm transfer`, or `send to FPL`, excluding the phrase in the label "Not submitted to FPL".
- **Labels:** every draft screen contains "Local draft. Not submitted to FPL."
- **Delete draft:** removes only that draft; teams and groups are unchanged; no request is sent.
- **Wording (REQ-049):** no new string contains "account", "login", or "password".
- **Key parity:** still passes.
- **Proxy route:** the transfers route rejects disallowed paths and traversal variants, and uses TTL 900.

Do not write a test whose only check is that a function exists (contract section 9).

## Stop conditions (in addition to the contract)

- Any item in the gate fails.
- The engine would need a rule value that is absent or not verified, and no fallback check is defined.
- Selling price needs a formula that cannot be implemented exactly from the verified text.
- The static no-write test finds a write path. Stop and report the file and line.
- A draft feature would require a request to FPL.

## Report

End with the contract section 13 format. Also list:
- Each rule check with its status in the real file (verified, not_found, or conflict), and which checks ran as `not_checked`.
- The selling price mapping from wording to code, if one was written, with the source quote.
- The baseline steps as implemented, and the Free Hit gameweek numbers covered by tests.
- The Dexie v3 schema as implemented.
- Every UI element that shows a fallback because a field is UNVERIFIED or not verified in the rules file.
- The result of the static no-write test.
- Any REQ ID tagged M5 that is not DONE, with the reason.
