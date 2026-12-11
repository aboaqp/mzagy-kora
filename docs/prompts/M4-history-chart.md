# Phase M4: History Chart

Gate: M3 is DONE in `docs/STATUS.md` with real pass/fail counts. The history route (`entry/{id}/history/`) must already be verified in `docs/DATA_CONTRACT.md` from M1 or M3. The round state fields (D-20) must be verified. If either is missing, stop and report. Do not build a partial M4 around a missing gate.

Read `00-global-contract.md` first. Then read `DECISIONS.md`, `FACTS.md`, `STATUS.md`, `REQUIREMENTS.md`, and `docs/DATA_CONTRACT.md`. Implement only this phase.

## Goal

For one selected team, show a history chart of points per completed gameweek. The chart is a custom SVG with no chart library (D-36). Every chart has a table alternative with the same values. The live gameweek is never plotted.

## Scope

1. **No schema change.** Dexie stays at v2. No new tables. No new dependency. If a dependency seems necessary, stop and report (D-36 forbids a chart library).

2. **Team selection.** One team from the M1 teams list. Multi-team comparison is not in this phase (it belongs to M6).

3. **Data path.** Proxy only. Route `entry/{id}/history/` with TTL 900 seconds. Validate the response with zod before use (contract section 4.6). If validation fails, show `unavailable_source` and report the route and status only. Use only fields recorded as verified in `docs/DATA_CONTRACT.md`. Any other field is not plotted.

4. **Completed gameweeks.**
   - A gameweek is completed only when the verified round state (D-20) says it is finished.
   - The live gameweek (in progress) is excluded from the chart and the table, even if its partial points exist in the response (D-21).
   - If the round state is unverified, show "Round state unavailable" and plot nothing. Do not infer completion from dates.

5. **Ranges (D-35).**
   - Default: the last 5 completed gameweeks.
   - Options: last 10 completed gameweeks, and full season (all completed gameweeks, maximum 38).
   - If fewer completed gameweeks exist than the range asks for, plot what exists and label the chart "Partial: N of M gameweeks". Do not pad with empty points.
   - If zero gameweeks are completed, show the empty state, not a flat line.

6. **Metric.** Gameweek points per gameweek, from the verified history field. A cumulative total line is optional and only if the total field is verified. Label every series with its name and unit ("Points per gameweek").

7. **Custom SVG (D-36).**
   - Pure functions for: domain (y-axis top), x and y coordinates, tick values, and point list. These functions have no DOM dependency so they can be tested directly.
   - Y-axis top rule: the smallest multiple of 5 that is greater than or equal to the maximum plotted value, with a minimum top of 5. The rule is fixed here so the tests can compute expected values by hand.
   - X positions are evenly spaced across the plot width, with padding on both sides.
   - Y-axis ticks: 0 and the top value, plus one intermediate tick where the top is at least 10.
   - Digits are Western (0 to 9) in all labels (D-26).
   - The chart works in RTL: the gameweek order stays chronological left to right in LTR. In RTL, the x-axis keeps the same chronological direction (earliest gameweek on the left) unless the report records a different choice. Report what you chose.

8. **Tooltips with keyboard (accessibility).**
   - Each data point is focusable (roving focus with arrow keys, or one focus stop per point).
   - Focus or hover shows a tooltip with: gameweek number, points, and the label "Points".
   - Escape dismisses the tooltip. The tooltip is also readable by screen readers through the focused element's accessible name.

9. **Table alternative.**
   - A toggle switches between chart and table. Both show the same values from the same data object.
   - The table has a caption, column headers "Gameweek" and "Points", and one row per plotted gameweek.
   - The toggle state persists within the session.

10. **Screen reader summary.** The SVG has `role="img"` with an accessible name that states the range, the number of gameweeks, the highest and lowest points with their gameweeks. Those values are computed from the same data object, not written by hand.

11. **Reduced motion.** Any draw-in or transition animation is disabled when `prefers-reduced-motion: reduce` is set. With reduced motion, the chart renders its final state immediately.

12. **Contrast and states.** Chart colours meet AA against both themes (D-24). The chart uses more than colour alone to distinguish series, if there are several, via pattern, marker shape, or direct labels. Loading, empty, error, and state messages follow M1.

13. **Documentation.** Update `docs/DATA_CONTRACT.md` for the history route: which fields are used, their verification status with source, and the TTL.

## Unverified data

- Round state fields (D-20): gate. If unverified, the chart shows "Round state unavailable".
- History points field: gate. It must be verified before this phase starts.
- Cumulative total field: optional. If unverified, the total line is not built and the report says so.

For each UNVERIFIED field the UI depends on, show the fallback text and report it. Do not guess field names.

## Out of scope

- Gameweek view and auto-substitutions (M3, done before this phase).
- Multi-team comparison (M6).
- Explore and dream-team (M7).
- Any chart library, charting package, or canvas-only rendering that makes the table alternative impossible.
- Any write to FPL, any login, any account wording.
- Running `scripts/probe-fpl.ts` or any command that calls live FPL. Tests use mocks and route interception only.
- Deployment.

## Tests (Vitest and RTL, no network)

- **Domain, hand-calculated:** maximum value 11 gives top 15. Maximum value 0 gives top 5. Maximum value 10 gives top 10. Maximum value 1 gives top 5. Write the reasoning as comments. Do not generate expected values by running the code under test.
- **X coordinates, hand-calculated:** width 300, padding 20, 5 points. Expected x values: 20, 85, 150, 215, 280. Write the arithmetic as comments.
- **Range selection:** with 12 completed gameweeks, the default shows gameweeks 8 to 12. The 10 option shows gameweeks 3 to 12. The full season option shows all 12. Write the expected sets by hand.
- **Partial range:** with 3 completed gameweeks and the default range, the chart shows 3 points and the label "Partial: 3 of 5 gameweeks".
- **Live exclusion:** with gameweeks 1 to 10 completed and gameweek 11 in progress with partial points, gameweek 11 is absent from the SVG and from the table.
- **Unverified round state:** "Round state unavailable" appears and no point is plotted.
- **Zero completed:** the empty state appears and no polyline or path is drawn.
- **Table parity:** for the same data, the table rows and the SVG points carry identical values.
- **Screen reader summary:** the accessible name contains the range, the count, and the highest and lowest values with their gameweeks, matching the data.
- **Keyboard:** arrow keys move focus between points; Escape dismisses the tooltip; the tooltip shows the gameweek and points.
- **Reduced motion:** with the media query set to reduce, no animation class or transition style is applied, and the final state is present on first render.
- **Western digits:** no Arabic-Indic digits appear in chart labels when the locale is `ar`.
- **Dependency check:** `package.json` gained no chart library. A test or script confirms that no import from a chart package exists in `src/`.
- **Proxy route:** the history route returns 404 for disallowed paths and traversal variants, and uses TTL 900.
- **Error states:** each state renders text in `ar` and `en`.
- **Wording (REQ-049):** no new string contains "account", "login", or "password".
- **Key parity:** still passes.

Do not write a test whose only check is that a function exists (contract section 9).

## Stop conditions (in addition to the contract)

- M3 is not DONE in `STATUS.md`.
- Round state (D-20) is unverified and the owner has not accepted "Round state unavailable" as the only output for this view.
- The history points field is not verified.
- The chart would require a dependency not approved in `DECISIONS.md`.

## Report

End with the contract section 13 format. Also list:
- The RTL x-axis direction you chose.
- The y-axis rule as implemented, and any change to the rule from this file (report, do not silently change).
- Ranges covered by tests, with their hand-calculated sets.
- Whether the cumulative total line was built, and why or why not.
- Every UI element that shows a fallback because a field is UNVERIFIED.
- Any REQ ID tagged M4 that is not DONE, with the reason.
