# ACCESSIBILITY — MZAGY KORA (M0)

Recorded in M0 (2026-12-11). Contrast ratios below were computed from the
shipped CSS custom properties in `src/index.css` and are asserted by
`src/theme/contrast.test.ts` on every test run. The final palette values are
proposed here for the owner to record in `docs/FACTS.md` (M0 instructions:
the agent does not edit `docs/FACTS.md`).

Owner decision (2026-12-12): dark-only theme. The light theme is retired;
its tokens stay dormant in `src/index.css` (kept for reversibility, not
deleted), and the dark-theme ratios below remain asserted by
`src/theme/contrast.test.ts` on every run. The owner-approved global
identity remap of the same day (dark tokens only) is recorded in the
palette and measured tables below, with deviations noted inline.

## Proposed palette

Starting anchors were navy `#0B1220`, lime `#B8F34A`, and neutral `#F5F7F2`.
Only the light-theme accent text color was adjusted, because `#B8F34A` on
`#F5F7F2` is 1.22:1. The lime is still used unchanged as a filled accent
background with navy text on top.

The Neon Stadium flair round (2026-12-11) keeps the navy canvas and lime
signature accent and adds exactly two secondary hues: cyan (`neon-a`) and
pink (`neon-b`). Each hue has a bright theme value (darkened in the light
theme so it still meets text AA on canvas/surface) and a deep shade
(`neon-a-deep` / `neon-b-deep`, same in both themes) for duotone icon
strokes on the lime active background, where the bright values would be
only 1.37:1 / 2.01:1.

Global identity remap (owner-approved, 2026-12-12; dark scope only — the
light/dormant blocks below are unchanged): deep-navy night base with
violet/blue/green accents. Dark tokens become canvas `#0B1020`, surface
`#161F3A`, new surface-2 `#1B2547` (upper stop of the `.app-card-gradient`
card ramp), ink `#EEF2FF`, muted `#9AA6C7` (mockup value kept as-is: it
passes everywhere measured, including the surface-2 and tint stops, so no
lightening was needed), accent/accent-bg/focus `#2BD67B` (green),
on-accent `#0B1020`, neon-a `#5B9DFF` (blue), neon-b `#7C5CFF` (violet),
neon-a-deep `#1D4ED8`, neon-b-deep `#5B21B6` (duotone strokes on the green
accent background), and new decorative-only line-soft `#26325A`. The
essential boundary token `--line` stays `#7A8AA0` unchanged (see the
line-on-surface deviation note under the measured tables). Exact values:

| Token | Dark | Light |
|---|---|---|
| canvas (page background) | `#0B1020` | `#F5F7F2` |
| surface | `#161F3A` | `#FFFFFF` |
| surface-2 (card gradient upper stop) | `#1B2547` | — (dark only) |
| ink (primary text) | `#EEF2FF` | `#0B1220` |
| muted (secondary text) | `#9AA6C7` | `#475569` |
| accent (accent text) | `#2BD67B` | `#365E08` |
| accent-bg (filled accent) | `#2BD67B` | `#B8F34A` |
| on-accent (text on accent-bg) | `#0B1020` | `#0B1220` |
| line (essential borders) | `#7A8AA0` (unchanged) | `#52627A` |
| line-soft (decorative borders only) | `#26325A` | — (dark only) |
| focus (focus outline) | `#2BD67B` | `#365E08` |
| neon-a (blue accent) | `#5B9DFF` | `#0E7490` |
| neon-b (violet accent, decorative only) | `#7C5CFF` | `#BE185D` |
| neon-a-deep (blue on green accent-bg) | `#1D4ED8` | `#155E75` |
| neon-b-deep (violet on green accent-bg) | `#5B21B6` | `#9D174D` |

## Measured contrast ratios

Text pairs (WCAG 2.2 AA requires at least 4.5:1 for normal text):

| Pair | Dark (remapped) | Light (unchanged) |
|---|---:|---:|
| ink on canvas | 16.93:1 | 17.36:1 |
| ink on surface | 14.54:1 | 18.72:1 |
| ink on surface-2 | 13.39:1 | — |
| muted on canvas | 7.80:1 | 7.03:1 |
| muted on surface | 6.70:1 | 7.58:1 |
| muted on surface-2 (worst gradient stop) | 6.17:1 | — |
| muted on card tint stop `#213159` | 5.25:1 | — |
| accent on canvas | 9.92:1 | 7.05:1 |
| accent on surface | 8.52:1 | 7.60:1 |
| accent on surface-2 | 7.85:1 | — |
| on-accent on accent-bg | 9.92:1 | 14.23:1 |
| neon-a on canvas | 6.95:1 | 4.97:1 |
| neon-a on surface | 5.97:1 | 5.36:1 |
| neon-a on surface-2 | 5.50:1 | — |

neon-b (violet) is decorative-only in the shipped UI (icon strokes, glows,
gradient bars, and the aria-hidden 404 numeral — never text glyphs), so it
is measured as non-text below: dark 4.36:1 on canvas, 3.74:1 on surface,
3.45:1 on surface-2 (all ≥ 3:1; it would not meet 4.5:1 as text, which is
why no text uses it). All legal cards (features, terms-in-brief,
decision) use `.app-card-gradient`, covered by the surface-2/tint-stop
rows above.

Non-text pairs (WCAG 1.4.11 requires at least 3:1 for UI component boundaries
and focus indicators):

| Pair | Dark (remapped) | Light (unchanged) |
|---|---:|---:|
| line on canvas | 5.38:1 | 5.75:1 |
| line on surface | 4.62:1 | 6.20:1 |
| line on surface-2 | 4.26:1 | — |
| line on card tint stop `#213159` | 3.62:1 | — |
| focus on canvas | 9.92:1 | 7.05:1 |
| focus on surface | 8.52:1 | 7.60:1 |
| focus on surface-2 | 7.85:1 | — |
| focus on card tint stop `#213159` | 6.68:1 | — |
| neon-a-deep on accent-bg | 3.51:1 | 5.52:1 |
| neon-b-deep on accent-bg | 4.71:1 | 5.99:1 |
| neon-b on canvas (decorative) | 4.36:1 | 5.60:1 |
| neon-b on surface (decorative) | 3.74:1 | 6.04:1 |
| neon-b on surface-2 (decorative) | 3.45:1 | — |

Deviation record (global remap, 2026-12-12): `--line` is unchanged at
`#7A8AA0` per owner instruction, but the slightly lighter remapped
surfaces move line-on-surface to 4.62:1 and line-on-surface-2 to 4.26:1 —
below the previous 4.69:1 benchmark yet above the 3:1 non-text floor.
Outer card boundaries (line on canvas, 5.38:1) and every focus indicator
(green `#2BD67B`, ≥ 6.68:1 on all dark surfaces including the tint stop)
keep the ≥ 4.69:1 benchmark. `--line-soft` `#26325A` (1.20–1.52:1) is
decorative-only (non-essential dividers/edges) and is never used for
essential boundaries or focus. No muted adjustment was needed: the
mockup muted `#9AA6C7` passes at every measured stop (minimum 5.25:1 on
the card tint stop).

### Intensified lighting stops (2026-12-12)

The neon intensification round strengthened gradients without changing
token values (body glow mixes neon-b 24% / neon-a 18% / accent 12%;
`.app-card-gradient` dual radials neon-a 18% + neon-b 14%; legal banner
neon-b 28% + accent 18%; legal per-card tints). Worst-case solid-mix
stops behind text, measured from the remapped tokens (asserted in
`src/theme/contrast.test.ts`):

| Stop | muted | ink | accent |
|---|---:|---:|---:|
| accent 18% over surface `#1A4046` (accent-tint cards) | 4.64:1 | 10.07:1 | 5.90:1 |
| neon-b 26% over surface `#312F6D` (violet-tint card) | 4.92:1 | 10.68:1 | 6.26:1 |
| neon-a 22% over surface `#253B65` (cyan-tint card) | 4.57:1 | 9.93:1 | 5.82:1 |
| neon-a 18% over surface `#22365D` (app-card single-tint worst) | 4.93:1 | 10.71:1 | — |
| neon-b 14% over surface `#242856` (app-card other tint) | 5.72:1 | 12.41:1 | — |
| neon-b 28% over surface `#333071` (legal banner stop) | 4.80:1 | 10.42:1 | 6.11:1 |

Notes: (1) The accent tint is capped at 18%, below the nominal 22–28%
band, because 20% already drops muted to 4.41:1 — recorded deviation,
no text was moved onto solid patches. (2) `.app-card-gradient`'s two
radials sit at opposite ends (18% 0% / 88% 0%, ~60% stops), so no point
receives both full strengths; the worst real stops are the single-tint
rows above, and muted text lower on the card sits over the plain
surface→surface-2 ramp (≥ 6.17:1). (3) Body-glow tints over canvas keep
muted ≥ 5.96:1. (4) Primary mailto button adopted the deep gradient
(neon-b-deep → neon-a-deep): white bold text measures 8.98:1 on
neon-b-deep and 6.70:1 on neon-a-deep (worst pair), both ≥ 4.5:1, so the
gradient branch of the gate passed and the solid accent-bg fallback was
not needed. Tinted card rims (inset `box-shadow` at 40% tint) are
decorative; the essential card edge remains solid `border-line`.

### Gameweek pitch chips (M3, 2026-12-12)

The M3 pitch slots use solid position chips (`.gameweek-chip-*` in
`src/index.css`) over the striped `.gameweek-pitch` surface (surface /
surface-2 stripes; decorative only, text never sits directly on the
stripes). Chip text pairs, dark theme, asserted in
`src/theme/contrast.test.ts`:

| Chip | Pair | Ratio |
|---|---|---:|
| GK | on-accent on accent-bg | 9.92:1 |
| DEF | ink on neon-a-deep | 5.99:1 |
| MID | ink on neon-b-deep | 8.03:1 |
| FWD | on-accent on neon-a | 6.95:1 |

All position chips also carry the position as text (never colour
alone), every slot is focusable with an accessible name including
position, name and points, and the list view is the equivalent
screen-reader rendering of the pitch. The pitch container is pinned
`dir="ltr"` (goalkeeper line at the bottom in both locales); only
slot text follows the locale.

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
- `prefers-reduced-motion` disables transitions and animations, including
  the flair micro-motion (hover lift, active press scale, and the 200ms
  page fade/slide, which also only run under `motion-safe`).
- Language switching sets `lang` and `dir` on `<html>` (Arabic RTL default,
  English LTR), and layout uses Tailwind logical utilities only
  (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`, `text-end`,
  `border-e`), so navigation order follows the document direction.

## Icons and polish rounds (2026-12-11)

- Dark-only summary (single min/max, active dark theme, remapped tokens
  2026-12-12): minimum dark text contrast 5.25:1 (muted on the
  `.app-card-gradient` tint stop; 5.50:1 across plain token pairs),
  minimum dark non-text contrast 3.51:1 (neon-a-deep on accent-bg,
  excluding the decorative-only line-soft token); full pair tables are in
  "Measured contrast ratios" above and are asserted by
  `src/theme/contrast.test.ts`. Neon accents are used decoratively (glow
  gradients, card top accents, pitch motif strokes, duotone icon detail)
  plus the decorative aria-hidden 404 numeral; neon-a also passes as text
  (≥ 5.50:1) while neon-b is decorative-only (see deviation record).
- Navigation icons live in `src/components/icons/` as inline SVG
  components on a shared 24x24 grid: `fill="none"`,
  `stroke="currentColor"`, stroke width 1.8, round caps and joins.
  They are decorative (`aria-hidden="true"`, `focusable="false"`) and
  never carry meaning alone — every destination keeps its text label.
  The header has no theme toggle (dark-only per the owner decision
  above; Sun/Moon icons remain in the set unused).
- Active/inactive states come from the enclosing link's theme tokens
  (accent background with on-accent text when active; ink text when
  inactive), so icons inherit a foreground/background pair already
  measured above. Active icons are duotone: secondary strokes switch
  to the deep neon shades (3.51:1 / 4.71:1 on the remapped green
  accent background; previously 5.52:1 / 5.99:1 on lime).
  No icon package, emoji, or brand/FPL/club artwork.
- All five glyphs are direction-neutral (grid, people, calendar,
  vertical arrows, compass), so none are mirrored in RTL; only
  semantically directional icons would flip, and this set has none.
  The pitch circle/line motif in placeholder empty states is likewise
  decorative (`aria-hidden`) and is not the M3 pitch UI.
