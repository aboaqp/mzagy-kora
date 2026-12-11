# Phase M2: Local Groups and Dashboard

Gate: M1 is DONE in `docs/STATUS.md` with real pass/fail counts, AND the `leagues-classic/{leagueId}/standings/` response shape is verified with a recorded source (D-34). If either is missing, stop and report. Do not build a partial M2 around a missing gate.

Read `00-global-contract.md` first. Then read `DECISIONS.md`, `FACTS.md`, `STATUS.md`, `REQUIREMENTS.md`, and `docs/DATA_CONTRACT.md`. Implement only this phase.

## Goal

The user can organise local teams into groups, see a dashboard with filters and aggregates over the selected teams, and (only if D-34 is verified) follow public FPL leagues in a separate section. Groups are a local organising tool. They are never presented as FPL leagues.

## Scope

1. **Dexie v2 (D-29).**
   - Keep version 1 (`teams`) unchanged.
   - Add table `groups`: `id` (auto), `name` (string), `createdAt`, `updatedAt`. Index on `name`.
   - Add table `groupTeams`: compound primary key `[groupId+teamId]`, `createdAt`. Index on `teamId`.
   - Add table `publicLeagues` only if the D-34 shape is verified. Otherwise do not create it.
   - Upgrade test: open a v1 database seeded with teams, upgrade to v2, and confirm the teams are unchanged and the new tables exist.

2. **Groups (D-19).**
   - Create: name trimmed, 1 to 40 code points, unique after trimming (case-insensitive for Latin letters). Report the rule you chose.
   - Rename: same validation. Duplicate names are rejected.
   - Delete: removes the group and its `groupTeams` rows only. Teams are never deleted. The confirmation text must say that the teams stay in the app.
   - A team may belong to many groups (many-to-many).
   - Assign and unassign teams from a group. Both are local writes. No request to FPL.
   - Removing a team from the app (M1 remove) also removes that team's `groupTeams` rows. Report this as a choice; it is not in `DECISIONS.md`.

3. **Labelling (D-19).** Every screen showing a group carries the text "Local group. Not an FPL league." in both languages.

4. **Dashboard.**
   - Filter: "All teams" or one group. Filter state is shown in the URL or in React state, and survives navigation inside the session.
   - Aggregates over the selected teams. Only fields verified by the probe may be aggregated. If the overall points field is UNVERIFIED, the aggregate shows "Not available yet" and no sum is computed.
   - The aggregate label must read "Aggregate of your local selection. Not an FPL league." in both languages.
   - Partial aggregates: if some selected teams have no data, show "Partial: N of M teams" and label the total as partial. Do not present a partial total as complete.
   - Per-team rows use the states from M1 (`loading`, `empty`, `error`, `not_found`, `private_or_unavailable`, `rate_limited`, `unavailable_source`). One failing team does not hide the others.

5. **Round states.**
   - The round state fields in `bootstrap-static/` are UNVERIFIED (see `STATUS.md`). Do not guess field names.
   - If verified: show the current gameweek state (upcoming, in progress, finished) from those fields.
   - If not verified: show "Round state unavailable" and do not derive any state from dates or other guesses.
   - "Live" appears only when the source confirms it (D-21). Never infer it.

6. **Public leagues section (D-34). Conditional.**
   - Build this section only if the `leagues-classic` shape is verified. If not verified, the section is not rendered at all. No placeholder button, no empty card.
   - Add a public league by numeric ID using the M1 parser.
   - Request `leagues-classic/{leagueId}/standings/` with `page_standings` only. Page number is validated as an integer from 1 to 5. The cap of 5 pages is approved in D-34.
   - Show the standings page by page with previous and next controls. Previous is disabled on page 1, next is disabled on page 5 or when the upstream reports no further page.
   - Keep this section separate from groups. Its label reads "Public FPL league (official)" in both languages.

7. **Proxy changes.**
   - Add the `leagues-classic/{leagueId}/standings/` route to the allowlist with TTL 900 seconds (contract section 4.2).
   - Allowed query parameter: `page_standings` only. Any other query parameter is dropped before the upstream call.
   - A page outside 1 to 5 returns 404 `not_found`, consistent with the allowlist rule. Report this choice.
   - `dream-team` stays out (M7). Fixtures follow the D-40 status recorded in `STATUS.md`, unchanged in this phase.

8. **Accessibility.** Filter, group forms, and paging controls are keyboard operable. Each has a label. Errors are announced (`role="alert"` or `aria-live`). Touch targets follow the M0 rule.

9. **Documentation.** Update `docs/DATA_CONTRACT.md` for the leagues route: path, query parameter, validation, TTL, zod schema name, error codes, and verification status with source.

## Unverified data

- Overall points field in `entry/{id}/`: UNVERIFIED unless the probe recorded it. Aggregates depend on it.
- Round state fields in `bootstrap-static/`: UNVERIFIED (D-20). Use "Round state unavailable".
- `leagues-classic` shape: this is the phase gate. If it is not verified, do not build the section.

For each UNVERIFIED field the UI depends on, the agent shows the fallback text and reports it. It does not guess the field name.

## Out of scope

- Gameweek view, picks, auto-substitutions, live points (M3).
- History chart (M4).
- Drafts, rules reading, Free Hit baseline (M5).
- Backup, export, import, comparison (M6).
- Explore, dream-team, xG, Clean Sheet, captain candidates (M7).
- Any write to FPL, any login, any account wording.
- Running `scripts/probe-fpl.ts` or any command that calls live FPL. Tests use mocks and route interception only.
- Deployment.

## Tests (Vitest and RTL, no network)

- **Migration:** a seeded v1 database upgrades to v2 with teams unchanged and the new tables present.
- **Many-to-many:** one team in two groups; both memberships exist; removing one membership leaves the other.
- **Group delete:** deleting a group removes its memberships and leaves every team in the `teams` table. The test counts teams before and after.
- **Team removal:** removing a team removes its memberships and no other group's teams.
- **Group validation:** empty name rejected; 41 code points rejected; 40 Arabic letters accepted; duplicate after trim rejected.
- **Aggregate, hand-calculated:** three teams with overall points 1000, 1200, and missing. Expected: sum 2200, 2 of 3 counted, label "Partial: 2 of 3 teams". Write the reasoning as comments. Do not generate the expected values by running the code under test.
- **Aggregate, unverified field:** when the overall points field is marked unverified, the dashboard shows "Not available yet" and no sum appears in the DOM.
- **Labels:** every group view contains "Local group. Not an FPL league." Every aggregate contains "Not an FPL league."
- **Round state:** when unverified, the text "Round state unavailable" appears. The word "live" never appears unless the test feeds a verified live flag.
- **Public leagues (if built):** hidden when the verified flag is off (test the absence). Page 0 and page 6 rejected. Page 1 to 5 forwarded. The `page_standings` parameter is the only query parameter sent upstream; an extra parameter is dropped.
- **Proxy route:** the leagues route returns 404 for disallowed paths and traversal variants; it uses TTL 900.
- **Error states:** each state renders text in `ar` and `en`.
- **Keyboard:** the filter and the group form are operable by keyboard.
- **Wording (REQ-049):** no new string contains "account", "login", or "password".
- **Key parity:** still passes.

Do not write a test whose only check is that a function exists (contract section 9).

## Stop conditions (in addition to the contract)

- M1 is not DONE in `STATUS.md`.
- D-34 shape is not verified. Stop before the public leagues section. The rest of M2 may proceed only if the owner explicitly changes the gate in `STATUS.md`. Otherwise stop the whole phase.
- The overall points field is UNVERIFIED and the owner has not accepted the "Not available yet" fallback.
- A schema change needs a Dexie version other than v2.

## Report

End with the contract section 13 format. Also list:
- Group name rule chosen (uniqueness, case handling).
- Team-removal behaviour for memberships.
- Whether `publicLeagues` was created, and why.
- The `page_standings` validation outcome (404 for out-of-range pages).
- Every UI element that shows a fallback because a field is UNVERIFIED.
- Which aggregate fields were used, with their verification source.
- Any REQ ID tagged M2 that is not DONE, with the reason.
