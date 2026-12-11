# Phase M3: Gameweek View

Gate: M2 is DONE in `docs/STATUS.md` with real pass/fail counts, AND the `entry/{id}/event/{gw}/picks/` and `event/{gw}/live/` response shapes are verified with recorded sources. The auto-substitution rule must also be verified from phase R (`autoSubs.rule` and `captain.multiplier` in `rules/2026-27.json` with status `verified`). If any of these is missing, stop and report. Do not build a partial M3 around a missing gate.

Read `00-global-contract.md` first. Then read `DECISIONS.md`, `FACTS.md`, `STATUS.md`, `REQUIREMENTS.md`, and `docs/DATA_CONTRACT.md`. Implement only this phase.

## Goal

For one selected team and one selected gameweek, show the squad's points: a list view and a pitch view, with captain, vice-captain, substitutions, gross points, transfer cost, and net points. Every figure is labelled. The app never shows a gameweek as final unless the official data confirms it.

## Scope

1. **No schema change.** Dexie stays at v2. This phase adds no tables. If you believe a table is needed, stop and report.

2. **Gameweek selection.** The user picks a team (from M1 teams) and a gameweek from 1 to 38. Only gameweeks that have started are selectable. Whether a gameweek has started comes from the verified round state fields (D-20). If those fields are unverified, show "Round state unavailable" and do not infer the state from dates.

3. **Data path.** Use the proxy only. Routes and TTLs:
   - `entry/{id}/event/{gw}/picks/`: TTL 900 seconds.
   - `event/{gw}/live/`: TTL 60 seconds.
   - `entry/{id}/history/`: TTL 900 seconds, for the official gameweek total.
   Validate every response with zod before use (contract section 4.6). If validation fails, show `unavailable_source` and report the route and status only.

4. **Lineup and points.**
   - Starting XI and bench come from the picks response. Use the fields the probe verified only.
   - Each player's points come from the live response for that gameweek.
   - The captain multiplier comes from `captain.multiplier` in the rules file. Apply it exactly once per player (contract section 6). Do not hard-code it.
   - If the captain does not play, the vice-captain takes the armband, following the rule from `captain.viceCaptainRule`. If that rule is `not_found` or `conflict`, stop this part and report it. Do not guess.

5. **Automatic substitutions.**
   - Implement the substitution algorithm exactly as stated in `autoSubs.rule`, read from `rules/2026-27.json`. Do not use a rule from any previous season.
   - A player who did not play is replaced by the first eligible bench player in bench order, subject to the formation and position-quota constraints in the rules file.
   - Each substitution is shown on screen with the player it replaces.

6. **Gross, transfer cost, net (D-22).**
   - Gross = sum of the lineup points after the captain multiplier and after substitutions.
   - Transfer cost comes from the verified picks or history field. If that field is UNVERIFIED, show "Transfer cost unavailable" and do not compute net. Do not assume zero.
   - Net = gross minus transfer cost.
   - Every figure carries its label: "Gross", "Transfer cost", "Net". Never show a bare number.

7. **Official-total check.**
   - Compare the calculated gameweek total with the official gameweek total from the history response.
   - If they differ, show the warning "Calculated total differs from the official total. Official: X. Calculated: Y." in both languages, and show both numbers.
   - Show "Final" only when the round state is verified as finished AND the official total is present AND the calculated total equals it. Otherwise show "Provisional".

8. **Live state (D-21).** Show "Live" only when the live response or round state confirms that the gameweek is in progress. Never infer it from the time of day.

9. **Two views.**
   - **List view:** lineup in order (goalkeeper first, then defenders, midfielders, forwards), bench below, with substitution markers.
   - **Pitch view:** formation drawn from the starting XI. The goalkeeper is at the bottom in both LTR and RTL. The pitch is not mirrored in RTL: only text direction changes, and the position of each line stays the same.
   - Both views show the same figures. A switch between them does not recalculate anything.
   - The pitch view has a list-view equivalent for screen readers and keyboard users.

10. **Accessibility.** Every player row or pitch slot is focusable and has an accessible name including position, name, and points. The view works by keyboard. Respect reduced motion for any transition. Contrast follows M0 (AA).

11. **Documentation.** Update `docs/DATA_CONTRACT.md` for the picks and live routes: parameters, validation, TTL, zod schema names, error codes, verification status with source.

## Unverified data

- Picks response shape and privacy: gate. Must be verified before this phase starts.
- Live response field names: gate.
- Round state fields (D-20): if unverified, the view shows "Round state unavailable" and never shows "Final" or "Live".
- Transfer cost field: if unverified, net is not computed. The view shows "Transfer cost unavailable".
- Official gameweek total field in history: if unverified, "Final" is never shown and the total check is marked "Not verified".

For each UNVERIFIED field the UI depends on, show the fallback text and report it. Do not guess field names.

## Out of scope

- Captain candidates and estimates (M7, D-37). Do not build them here.
- History chart (M4).
- Drafts and the rules engine beyond reading the verified auto-sub rule (M5).
- Free Hit baseline (M5, D-23).
- Backup and comparison (M6).
- Any write to FPL, any login, any account wording.
- Running `scripts/probe-fpl.ts` or any command that calls live FPL. Tests use mocks and route interception only.
- Deployment.

## Tests (Vitest and RTL, no network)

- **Auto-substitution, hand-calculated:** write each scenario as a test. Derive the expected values by hand from the rule text in `rules/2026-27.json`, and write the reasoning as comments above each expected value. Never generate expected values by running the code under test. Cover at least:
  - no player fails to play: no substitution;
  - one starter does not play, one eligible bench player replaces them;
  - a substitution would break a position quota: the next bench player is used, or no change if none is eligible, as the rule states;
  - a bench player does not play: they are not used;
  - the captain does not play: vice-captain takes the armband, per the verified rule;
  - neither captain nor vice-captain plays: no multiplier applied, as the rule states.
- **Captain multiplier once:** a captain scoring 5 base points contributes exactly `5 × captain.multiplier`. A test fails if the multiplier is applied twice.
- **Gross, cost, net:** given gross 60 and transfer cost 4 (test fixture values), net is 56 and the three labels are present. Write the expected values by hand.
- **Transfer cost unverified:** net is absent from the DOM and the text "Transfer cost unavailable" is present.
- **Mismatch warning:** calculated 58, official 60. The warning appears with both numbers. "Final" is absent.
- **Final:** shown only when round state is verified finished, the official total is present, and the totals match.
- **Live:** "Live" is absent unless the test feeds a verified in-progress flag.
- **Pitch orientation:** the goalkeeper slot is at the bottom in an LTR render and in an RTL render. The pitch container has no `scaleX(-1)` or equivalent mirror transform in RTL.
- **List and pitch parity:** both views show the same gross, cost, and net figures for the same fixture.
- **Keyboard and names:** each player slot is focusable and its accessible name contains position, name, and points.
- **Unverified rounds:** when round state is unverified, "Round state unavailable" appears and no state badge is shown.
- **Proxy routes:** the picks and live routes return 404 for disallowed paths and traversal variants; each uses its TTL from contract section 4.2.
- **Error states:** each state renders text in `ar` and `en`.
- **Wording (REQ-049):** no new string contains "account", "login", or "password".
- **Key parity:** still passes.

Do not write a test whose only check is that a function exists (contract section 9).

## Stop conditions (in addition to the contract)

- M2 is not DONE in `STATUS.md`.
- Picks or live shape is not verified.
- `autoSubs.rule` or `captain.multiplier` is missing, `not_found`, or `conflict` in `rules/2026-27.json`. Stop before the auto-substitution and captain sections. Report the field name only.
- `captain.viceCaptainRule` is `not_found` or `conflict`. Stop that part and report.
- The algorithm needs a rule not stated in the verified rules file.

## Report

End with the contract section 13 format. Also list:
- The gameweek selection rule used (how "started" was determined, or "Round state unavailable").
- The auto-substitution scenarios covered and their hand-calculated expected values, with the rule clause each one relies on.
- The multiplier value read from the rules file and its source URL.
- Every UI element that shows a fallback because a field is UNVERIFIED.
- Whether "Final" was ever shown, and under which conditions.
- Any REQ ID tagged M3 that is not DONE, with the reason.
