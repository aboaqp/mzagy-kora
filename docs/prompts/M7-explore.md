# Phase M7: Explore (FPL Official Data Only)

Gate (all must hold):
1. M3 and M4 are DONE in `docs/STATUS.md` with real pass/fail counts.
2. D-40 is settled in `docs/STATUS.md` (approved or rejected). If it is still pending, stop and report. The fixtures section of Explore cannot be built on an undecided location.
3. D-37 is settled: captain candidates stay disabled by default (this phase does not enable them).

Sub-gates for individual sections. A failing sub-gate removes that section only. It does not stop the phase:
- Dream team section: the `dream-team/{gw}/` response shape is verified with a recorded source. If not, the section is not rendered.
- xG and Clean Sheet section: see item 6. Without a new owner decision approving a second upstream source, it shows "Not configured".

Read `00-global-contract.md` first. Then read `DECISIONS.md`, `FACTS.md`, `STATUS.md`, `REQUIREMENTS.md`, and `docs/DATA_CONTRACT.md`. Implement only this phase.

## Goal

The Explore destination lets the user browse official FPL data: players, fixtures, and the dream team for a completed gameweek. It is read-only, uses FPL official data first (D-11), and shows only verified fields. It contains no news, video, reels, or predictions (REQ-050).

## Scope

1. **Schema.** Dexie stays at v3. No new tables. No new dependency.

2. **Proxy changes.**
   - Add `dream-team/{gw}/` to the allowlist. `gw` is an integer from 1 to 38. Anything else returns 404 `not_found`. TTL 3600 seconds (D-35).
   - Fixtures: follow the D-40 decision recorded in `STATUS.md`. If it was approved, the route already exists from M1, so reuse it. If it was rejected, add it here with TTL 3600 and update `DATA_CONTRACT.md`.
   - Do not add any upstream host other than `fantasy.premierleague.com` in this phase (see item 6).
   - All proxy rules from earlier phases still apply: GET only, exact allowlist, traversal rejection, error mapping, rate limit, concurrency, retries, and the User-Agent.

3. **Players browser.**
   - Source: `bootstrap-static/` elements (players) through the proxy, validated with zod. Use only fields recorded as verified in `DATA_CONTRACT.md`.
   - Filters: position and club, both using verified fields only. Sort: by a verified field chosen from a fixed list. Do not sort by any field not verified.
   - Each player row shows the verified name, position, and club. Any other field is shown only if verified.
   - Search by name is accepted. Matching uses case-insensitive comparison for Latin letters and exact comparison for Arabic. Report the rule.
   - Results are paginated or virtualised. Report which. Do not render all players without limit.

4. **Fixtures section.**
   - Show fixtures per gameweek (1 to 38) with a gameweek selector.
   - Show kickoff time in the user's timezone and state the timezone on screen.
   - Show a fixture as finished only when the verified fixture field says so. Never infer it from the time.
   - Postponed or unknown states are shown only if the field exists and is verified. Otherwise they are not shown.

5. **Dream team section (conditional on its sub-gate).**
   - Gameweek selector limited to completed gameweeks, from the verified round state (D-20). If round state is unverified, the selector is disabled with "Round state unavailable".
   - Show the dream-team players for the chosen gameweek, with position, name, and points, using verified fields only.
   - Label: "Official FPL dream team for this gameweek."
   - If the shape is not verified, the section is not rendered. No placeholder card.

6. **xG and Clean Sheet section (D-12, REQ-043).**
   - The source named by the owner is the official Premier League website. That site is not in the D-13 allowlist, and the contract allows only the FPL base URL. Therefore this section cannot fetch data in this phase without a new decision approving a second upstream host and its route.
   - Default behaviour: the section shows the text "Not configured" in both languages (English: "Not configured"; Arabic: "غير مُعدّ"). No data is fetched. No button is shown that appears to load data.
   - Verification work the agent performs and reports, without fetching data into the app:
     - the exact official page URL that carries the metric;
     - its `robots.txt` at the site root and its terms of use: quote the lines that allow or restrict automated access;
     - the attribution text required by the terms, if any.
   - Record the results in `docs/FACTS.md` only as a proposal in the report. Do not edit `FACTS.md` yourself.
   - If all three checks pass, the agent proposes a decision for a second upstream host. Do not number it. Write it as a proposal in the report. Do not implement the second upstream until the owner approves it.

7. **Captain candidates (D-37).**
   - Disabled by default. Do not render any candidate list, badge, or estimate in M7.
   - Do not add a settings toggle in M7, because the formula is not documented. A visible control that does nothing would violate REQ-048.
   - The only trace allowed in code is a constant `CAPTAIN_CANDIDATES_ENABLED = false` in one module, with a test that checks it is `false` and that no candidate UI renders.
   - If any part of the candidate feature appears on screen, the phase fails.

8. **Labels and wording.**
   - Explore screen label: "Official FPL data. Read-only. Not an FPL product."
   - Each section carries its source label (for example, "Source: FPL official data").
   - No text claims predictions, guarantees, or recommendations. The word "account" and the words "login" and "password" do not appear (REQ-049).

9. **Accessibility.** Filters, selectors, search, and paging are keyboard operable and labelled. Tables have captions and header cells. Status messages use `role="status"` or `aria-live`. Touch targets follow the M0 rule.

10. **Documentation.** Update `docs/DATA_CONTRACT.md` for the `dream-team` route and for every Explore field used: path, parameters, validation, TTL, zod schema name, error codes, and verification status with source.

## Unverified data

- `dream-team/{gw}/` shape: sub-gate. If unverified, no section.
- Fixtures shape: depends on D-40 and must be verified. Until verified, the fixtures section shows "Not verified" and no fixture data.
- Round state (D-20): if unverified, the dream-team selector is disabled and the fixtures finished state is not shown.
- Any player field not verified: not shown and not used for sorting.
- xG and Clean Sheet: "Not configured" until the owner approves a second upstream. No field names are guessed.

For each UNVERIFIED field the UI depends on, show the fallback text and report it.

## Out of scope

- Captain candidates and estimates (D-37). No UI, no formula, no toggle.
- News, video, reels, and any external media (REQ-050).
- Any second upstream host without an owner decision.
- Any write to FPL, any login, any account wording.
- Running `scripts/probe-fpl.ts` or any command that calls live FPL. Tests use mocks and route interception only.
- Deployment.
- Backup and comparison changes (M6 is complete).

## Tests (Vitest and RTL, no network)

- **Gate check:** the phase refuses to render the fixtures section when D-40 is pending (test with the status flag set to pending).
- **Dream-team route:** gameweeks 0, 39, `1.5`, and `../1` return 404. Gameweeks 1 and 38 are accepted. TTL is 3600.
- **Dream-team section hidden:** when its shape flag is unverified, no dream-team heading or card appears in the DOM.
- **Dream-team selector:** when round state is unverified, the selector is disabled and "Round state unavailable" appears.
- **Players filter, hand-calculated:** a fixture list of 6 players across 2 clubs and 3 positions. Expected counts per position and per club are written as comments. Do not generate expected values by running the code under test.
- **Sort only on verified fields:** the sort options list contains only verified fields. A test with an unverified field added to the list fails.
- **Search rule:** Latin search is case-insensitive; Arabic search matches exact text; no match shows the empty state.
- **Pagination or virtualisation:** rendering 500 players never renders more than the page size at once.
- **Fixtures timezone:** kickoff time is shown with the timezone label. A fixed input time produces the expected local string (write the expected string by hand with the timezone assumption stated).
- **Fixtures finished state:** a fixture is shown as finished only when the verified field says so. A past kickoff time alone does not produce "finished".
- **xG and Clean Sheet:** the text "Not configured" appears in `en` and `ar`. No network call is made for this section (spy on fetch). No button for this section exists.
- **Captain candidates:** the constant is `false`. No candidate text, badge, or estimate appears in the DOM. The string "MZAGY KORA estimate. Not a prediction or a guarantee." does not appear in M7 output.
- **No upstream other than FPL:** a static test scans `src/` and `functions/` and fails on any host other than `fantasy.premierleague.com` in fetch targets. This test is the enforcement of item 6.
- **Labels:** the Explore screen contains "Official FPL data. Read-only. Not an FPL product." Each section contains its source label.
- **Wording (REQ-049, REQ-050):** no new string contains "account", "login", "password", "news", "video", "reels", "prediction", or "guarantee".
- **Keyboard:** filters, the gameweek selector, and paging are operable by keyboard.
- **Key parity:** still passes.

Do not write a test whose only check is that a function exists (contract section 9).

## Stop conditions (in addition to the contract)

- The M7 gate fails (M3, M4, D-40, or D-37).
- The xG or Clean Sheet work requires fetching from a host other than FPL. Stop that section, report it, and do not add the host.
- The fixtures section would need a field not verified in `DATA_CONTRACT.md`.
- Any captain candidate code would render on screen. Stop and report.

## Report

End with the contract section 13 format. Also list:
- D-40 status applied, and where the fixtures route lives.
- Whether the dream-team section was built, and the shape verification source.
- The sort fields and filter fields used, each with its verification source.
- The xG and Clean Sheet checks: exact page URL, `robots.txt` lines quoted, terms lines quoted, attribution text. Report the results as proposals for the owner. Do not edit `FACTS.md`.
- The proposed text for a second-upstream decision, if the checks pass. Do not number it.
- The captain candidate constant and where it lives.
- Every UI element that shows a fallback because a field is UNVERIFIED.
- Any REQ ID tagged M7 that is not DONE, with the reason.
