# Phase M6: Backup, Import, and Comparison

Gate: M5 is DONE in `docs/STATUS.md` with real pass/fail counts, and Dexie is at v3. If either is missing, stop and report. Do not build a partial M6 around a missing gate.

Read `00-global-contract.md` first. Then read `DECISIONS.md` (especially D-28), `FACTS.md`, `STATUS.md`, `REQUIREMENTS.md`, `docs/DATA_CONTRACT.md`, and `rules/README.md`. Implement only this phase.

## Goal

The user can export all local data to one JSON file, check that file before importing it, and import it either by merging or by replacing local data. The user can also compare selected teams, using only metrics that are verified. The backup is local only: it never reaches FPL, and no network request is made during export or import.

## Scope

1. **No schema change.** Dexie stays at v3. Do not add tables or versions. If you believe a schema change is needed, stop and report. Note that D-29 currently defines only v1, v2, and v3.

2. **Backup format (D-28).** The file is a single JSON object with these top-level keys:
   - `schemaVersion`: the integer `1`.
   - `exportedAt`: ISO 8601 string.
   - `appVersion`: the value from `package.json`.
   - `data`: an object with one array per Dexie table that exists at v3 (`teams`, `groups`, `groupTeams`, `drafts`, and `publicLeagues` only if it was created in M2).
   - `checksum`: SHA-256 hex digest over the canonical JSON of `data`.

3. **Canonical JSON (report your implementation).** Define one function used for both export and verification:
   - UTF-8 encoding.
   - Object keys sorted lexicographically at every depth.
   - No insignificant whitespace.
   - Arrays keep their order.
   - Numbers and strings are serialised by standard JSON rules.
   The same input must always produce the same bytes. A test checks this with two objects whose keys were inserted in a different order.

4. **Export.**
   - Read all tables in one read transaction so the snapshot is consistent.
   - Exclude demo records (team IDs from 900001 upward, as set in M1). Report this choice; it is not in `DECISIONS.md`.
   - Exclude cached proxy responses. None are stored, so none are exported.
   - Download the file with a name of the form `mzagy-kora-backup-<date>.json`, where the date is ISO 8601.
   - No request to FPL is made.

5. **Import: validation order.** Each step must pass before the next runs.
   1. File size check **before reading the file into memory**. Limit: 5 MB (D-28). Report the exact byte value you used (1 MB is 1,048,576 bytes unless the owner decides otherwise).
   2. JSON parse. Failure: reject with a message that shows no file content.
   3. `schemaVersion` must equal `1`. Any other value, including a missing one, is rejected as an unknown schema (D-28).
   4. Recompute the checksum over the canonical JSON of `data`. Mismatch: reject as bad checksum (D-28).
   5. Validate every record with zod against the same schemas used in M1 to M5. Any invalid record rejects the whole file. Report the table and record index only, never the record content.
   6. Team IDs must pass the M1 parser rule. Nicknames at most 40 code points. Group names follow the M2 rule.
   7. Unknown top-level keys or unknown fields inside records: reject. Report the choice.

6. **Preview (required before any write).** After validation succeeds, show:
   - the `schemaVersion`, `exportedAt`, and `appVersion` from the file;
   - the number of records per table in the file;
   - the number of records that would be added, updated, unchanged, or skipped in merge mode;
   - the number of local records that would be deleted in replace mode.
   The user confirms or cancels. Nothing is written before confirmation.

7. **Merge mode.**
   - Team identity: `teamId`. Newest `updatedAt` wins. On a tie, keep the local record and add a line to the merge report.
   - Group identity: `name`, which is unique under the M2 rule. Newest `updatedAt` wins. Tie: keep local and report.
   - Membership identity: the pair `(groupId, teamId)`. Map the group by name first, then add the membership if the team exists. If the team does not exist locally, skip the membership and report it.
   - Draft identity: no unique key exists in M5. Use the triple `(name, teamId, createdAt)` and report this as a risk. If a draft in the file has no match, add it as a new record with a new local ID.
   - Merge writes happen in one transaction. If any write fails, nothing is kept.
   - The merge report lists counts by table: added, updated, kept local on tie, skipped.

8. **Replace mode.**
   - Requires an explicit confirmation step separate from the preview confirmation. The confirmation text must state that all local teams, groups, and drafts will be replaced.
   - Clear and write all tables inside one Dexie transaction over every table. If any step fails, the transaction aborts and local data is unchanged.
   - Test this with an injected failure in the middle of the write.

9. **Compare (Compare destination from M0).**
   - Select 2 to 4 local teams.
   - Show only metrics whose field status is VERIFIED in `docs/DATA_CONTRACT.md`. Any metric that is not verified does not appear as a column, or appears as "Not available yet". Do not compute a substitute.
   - Points per completed gameweek use the M4 history rules: completed gameweeks only, live gameweek excluded, same range options, partial label when applicable.
   - If the overall points field is UNVERIFIED, the comparison shows "Not available yet" for it and does not rank by it.
   - Ties in any shown metric are displayed as ties. Do not pick an arbitrary winner.
   - Label the screen "Local comparison. Not an FPL league." in both languages.
   - Each team row uses the M1 states.

10. **Accessibility.** The file input and the buttons are keyboard operable and labelled. The preview and the merge report are announced (`role="status"` or `aria-live`). Tables have captions and header cells. Touch targets follow the M0 rule.

11. **Documentation.** Update `docs/DATA_CONTRACT.md` with the backup format, the canonical JSON definition, the validation order, the merge identity rules (including the draft risk), and the list of metrics shown in comparison with their verification status.

## Unverified data

- Any metric not VERIFIED in `DATA_CONTRACT.md`: not shown as a value.
- Overall points and any rank field: not shown until verified.
- Draft identity is a documented risk, not a verified fact. Report it.

For each UNVERIFIED field the UI depends on, show the fallback text and report it. Do not guess field names.

## Out of scope

- Any write to FPL, any login, any account wording.
- Any network request during export, import, or comparison. Comparison reads only local data and data already in the proxy cache flow from earlier phases.
- Schema changes (Dexie v4 or later).
- Explore and dream-team (M7).
- Changing the rules file or any decision.
- Running `scripts/probe-fpl.ts` or any command that calls live FPL. Tests use mocks and route interception only.
- Deployment.

## Tests (Vitest and RTL, no network)

- **Round trip:** export then import in replace mode returns the database to the same state. Compare every table record by record.
- **Canonical JSON:** two objects with the same content and different key insertion order produce identical output.
- **Checksum tamper:** change one character inside `data`; import is rejected as bad checksum and nothing is written.
- **Unknown schema:** `schemaVersion: 2` is rejected; a missing `schemaVersion` is rejected.
- **Size limit:** a file one byte over the limit is rejected before the file is read into memory. Test this by spying on the read call.
- **Invalid record:** a team with ID 0 is rejected; the message contains the table and index only, not the record content.
- **Unknown field:** a record with an extra field is rejected.
- **Preview:** counts match hand-counted fixtures. Nothing is written before confirmation (spy on writes).
- **Merge, newest wins:** a local team with `updatedAt` 2026-01-10 and a file team with 2026-01-12 results in the file version.
- **Merge, tie:** equal `updatedAt` keeps the local record and appears in the merge report.
- **Merge, membership:** a membership whose team is absent locally is skipped and reported.
- **Merge, draft identity:** a draft matching the triple is updated; a draft with a different `createdAt` is added as new.
- **Replace, atomic:** inject a failure after the first table is written; local data is unchanged afterwards.
- **Replace, confirmation:** no write occurs without the second confirmation.
- **Demo exclusion:** a demo team (ID 900001) is absent from the exported file.
- **Arabic round trip:** a nickname and a group name in Arabic survive export and import unchanged.
- **Comparison, hand-calculated:** three teams with fixture gameweek points. Expected totals and the tie display are written as comments with the arithmetic. Do not generate expected values by running the code under test.
- **Comparison, unverified metric:** the overall points field, when unverified, shows "Not available yet" and no ranking appears.
- **Comparison, partial:** a team with missing gameweeks shows the partial label.
- **Comparison, live exclusion:** a live gameweek is absent from the comparison.
- **Labels:** the comparison screen contains "Local comparison. Not an FPL league."
- **No network:** during export, import, and comparison, no `fetch` is called. A spy confirms this.
- **Wording (REQ-049):** no new string contains "account", "login", or "password".
- **Key parity:** still passes.

Do not write a test whose only check is that a function exists (contract section 9).

## Stop conditions (in addition to the contract)

- M5 is not DONE in `STATUS.md`.
- Merge identity for any table cannot be defined without a schema change. Stop before merge and report the table.
- Atomic replace cannot be guaranteed by the Dexie transaction in the test environment. Report and do not ship replace mode.
- The 5 MB limit or the canonical JSON definition conflicts with a value in `DECISIONS.md`. Report the conflict; do not choose silently.

## Report

End with the contract section 13 format. Also list:
- The exact byte limit used for 5 MB.
- The canonical JSON implementation summary.
- The merge identity rule used for each table, and the draft identity risk.
- Whether demo records are excluded from export, and the rule applied.
- Which comparison metrics were shown, with their verification source, and which were hidden or "Not available yet".
- The result of the atomic replace test.
- Every UI element that shows a fallback because a field is UNVERIFIED.
- Any REQ ID tagged M6 that is not DONE, with the reason.
