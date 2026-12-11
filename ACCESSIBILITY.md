# ACCESSIBILITY — MZAGY KORA (M0)

Recorded in M0 (2026-12-11). Contrast ratios below were computed from the
shipped CSS custom properties in `src/index.css` and are asserted by
`src/theme/contrast.test.ts` on every test run. The final palette values are
proposed here for the owner to record in `docs/FACTS.md` (M0 instructions:
the agent does not edit `docs/FACTS.md`).

## Proposed palette

Starting anchors were navy `#0B1220`, lime `#B8F34A`, and neutral `#F5F7F2`.
Only the light-theme accent text color was adjusted, because `#B8F34A` on
`#F5F7F2` is 1.22:1. The lime is still used unchanged as a filled accent
background with navy text on top.

| Token | Dark | Light |
|---|---|---|
| canvas (page background) | `#0B1220` | `#F5F7F2` |
| surface | `#141F33` | `#FFFFFF` |
| ink (primary text) | `#F5F7F2` | `#0B1220` |
| muted (secondary text) | `#BAC7D6` | `#475569` |
| accent (accent text) | `#B8F34A` | `#365E08` |
| accent-bg (filled accent) | `#B8F34A` | `#B8F34A` |
| on-accent (text on accent-bg) | `#0B1220` | `#0B1220` |
| line (borders) | `#7A8AA0` | `#52627A` |
| focus (focus outline) | `#B8F34A` | `#365E08` |

## Measured contrast ratios

Text pairs (WCAG 2.2 AA requires at least 4.5:1 for normal text):

| Pair | Dark | Light |
|---|---:|---:|
| ink on canvas | 17.36:1 | 17.36:1 |
| ink on surface | 15.29:1 | 18.72:1 |
| muted on canvas | 10.90:1 | 7.03:1 |
| muted on surface | 9.60:1 | 7.58:1 |
| accent on canvas | 14.23:1 | 7.05:1 |
| accent on surface | 12.53:1 | 7.60:1 |
| on-accent on accent-bg | 14.23:1 | 14.23:1 |

Non-text pairs (WCAG 1.4.11 requires at least 3:1 for UI component boundaries
and focus indicators):

| Pair | Dark | Light |
|---|---:|---:|
| line on canvas | 5.32:1 | 5.75:1 |
| line on surface | 4.69:1 | 6.20:1 |
| focus on canvas | 14.23:1 | 7.05:1 |
| focus on surface | 12.53:1 | 7.60:1 |

## Other M0 accessibility properties

- Default theme follows `prefers-color-scheme`; an explicit toggle is stored
  in `localStorage` and then wins over the system preference.
- Focus is always visible: a 3px solid outline with a 2px offset in the
  theme focus color, applied via `:focus-visible`.
- Primary navigation targets are at least 44px high; no interactive target
  in the shell is smaller than 24x24 CSS pixels.
- All controls are operable by keyboard, including the primary navigation
  (tested with Tab and Enter) and the service-worker update prompt buttons.
- The current page is exposed with `aria-current="page"`.
- A skip link targets the main content and becomes visible on focus.
- `prefers-reduced-motion` disables transitions and animations.
- Language switching sets `lang` and `dir` on `<html>` (Arabic RTL default,
  English LTR), and layout uses Tailwind logical utilities only
  (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`, `text-end`,
  `border-e`), so navigation order follows the document direction.

## Icons and polish round (2026-12-11)

- Palette unchanged in the polish round: the ratios above still apply.
  Summary (single min/max): minimum text contrast 7.03:1, minimum
  non-text contrast 4.69:1; full pair tables are in
  "Measured contrast ratios" above and are asserted by
  `src/theme/contrast.test.ts`.
- Navigation icons live in `src/components/icons/` as inline SVG
  components on a shared 24x24 grid: `fill="none"`,
  `stroke="currentColor"`, stroke width 1.8, round caps and joins.
  They are decorative (`aria-hidden="true"`, `focusable="false"`) and
  never carry meaning alone — every destination keeps its text label.
- Active/inactive states come from the enclosing link's theme tokens
  (accent background with on-accent text when active; ink text when
  inactive), so icons inherit a foreground/background pair already
  measured above. No icon package, emoji, or brand/FPL/club artwork.
- All five glyphs are direction-neutral (grid, people, calendar,
  vertical arrows, compass), so none are mirrored in RTL; only
  semantically directional icons would flip, and this set has none.
