import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

type TokenMap = Map<string, string>;

function blockFor(css: string, selector: string): string {
  const start = css.indexOf(selector);
  if (start < 0) {
    throw new Error(`Selector not found: ${selector}`);
  }
  const open = css.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < css.length; i += 1) {
    const char = css[i];
    if (char === '{') {
      depth += 1;
    } else if (char === '}') {
      depth -= 1;
      if (depth === 0) {
        return css.slice(open + 1, i);
      }
    }
  }
  throw new Error(`Unclosed block for: ${selector}`);
}

function tokensIn(block: string): TokenMap {
  const tokens: TokenMap = new Map();
  const pattern = /--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\b/g;
  for (const match of block.matchAll(pattern)) {
    const name = match[1];
    const value = match[2];
    if (name && value) {
      tokens.set(name, value.toLowerCase());
    }
  }
  return tokens;
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((index) => {
    const srgb = Number.parseInt(hex.slice(index, index + 2), 16) / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (channels[0] ?? 0) + 0.7152 * (channels[1] ?? 0) + 0.0722 * (channels[2] ?? 0);
}

function contrast(first: string, second: string): number {
  const a = luminance(first);
  const b = luminance(second);
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
}

const css = readFileSync(join(process.cwd(), 'src', 'index.css'), 'utf8');
const themes = {
  dark: tokensIn(blockFor(css, ':root[data-theme="dark"]')),
  light: tokensIn(blockFor(css, ':root[data-theme="light"]')),
} as const;

// Text pairs asserted in both themes. neon-b is NOT a text colour in the
// shipped UI (decorative icon strokes/glows only; the aria-hidden 404
// numeral), so with the remapped violet it is asserted as non-text below.
const textPairs: readonly (readonly [string, string])[] = [
  ['ink', 'canvas'],
  ['ink', 'surface'],
  ['muted', 'canvas'],
  ['muted', 'surface'],
  ['accent', 'canvas'],
  ['accent', 'surface'],
  ['on-accent', 'accent-bg'],
  ['neon-a', 'canvas'],
  ['neon-a', 'surface'],
];

// Dark-only surface-2 (worst stop of the .app-card-gradient linear ramp).
const darkTextPairs: readonly (readonly [string, string])[] = [
  ['ink', 'surface-2'],
  ['muted', 'surface-2'],
  ['accent', 'surface-2'],
  ['neon-a', 'surface-2'],
  // M3 gameweek pitch position chips (.gameweek-chip-* in index.css):
  // GK on-accent/accent-bg is already in textPairs above; these are
  // the DEF/MID/FWD chip pairs (measured in ACCESSIBILITY.md).
  ['ink', 'neon-a-deep'],
  ['ink', 'neon-b-deep'],
  ['on-accent', 'neon-a'],
];

const nonTextPairs: readonly (readonly [string, string])[] = [
  ['line', 'canvas'],
  ['line', 'surface'],
  ['focus', 'canvas'],
  ['focus', 'surface'],
  ['neon-a-deep', 'accent-bg'],
  ['neon-b-deep', 'accent-bg'],
  ['neon-b', 'canvas'],
  ['neon-b', 'surface'],
];

const darkNonTextPairs: readonly (readonly [string, string])[] = [
  ['line', 'surface-2'],
  ['focus', 'surface-2'],
  ['neon-b', 'surface-2'],
];

// Worst (lightest) stop of .app-card-gradient: surface-2 mixed with 10%
// neon-a from its radial tint, computed from the remapped tokens.
const APP_CARD_TINT_STOP = '#213159';

describe('Theme contrast (WCAG 2.2 AA)', () => {
  it('keeps the starting palette anchors', () => {
    expect(themes.dark.get('canvas')).toBe('#0b1020');
    expect(themes.dark.get('accent-bg')).toBe('#2bd67b');
    expect(themes.dark.get('surface-2')).toBe('#1b2547');
    expect(themes.dark.get('line-soft')).toBe('#26325a');
    // Essential-boundary token intentionally unchanged by the remap.
    expect(themes.dark.get('line')).toBe('#7a8aa0');
    expect(themes.light.get('canvas')).toBe('#f5f7f2');
    expect(themes.light.get('on-accent')).toBe('#0b1220');
  });

  it('dark surface-2 text pairs reach at least 4.5:1', () => {
    const tokens = themes.dark;
    for (const [foreground, background] of darkTextPairs) {
      const fg = tokens.get(foreground);
      const bg = tokens.get(background);
      if (!fg || !bg) {
        throw new Error(`Missing dark tokens ${foreground}/${background}`);
      }
      expect(contrast(fg, bg), `dark ${foreground} on ${background}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('dark surface-2 border/focus/decorative pairs reach at least 3:1', () => {
    const tokens = themes.dark;
    for (const [foreground, background] of darkNonTextPairs) {
      const fg = tokens.get(foreground);
      const bg = tokens.get(background);
      if (!fg || !bg) {
        throw new Error(`Missing dark tokens ${foreground}/${background}`);
      }
      expect(contrast(fg, bg), `dark ${foreground} on ${background}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('keeps text readable on the .app-card-gradient tint stop (worst stop)', () => {
    const tokens = themes.dark;
    for (const foreground of ['ink', 'muted', 'accent'] as const) {
      const fg = tokens.get(foreground);
      if (!fg) throw new Error(`Missing dark token ${foreground}`);
      expect(contrast(fg, APP_CARD_TINT_STOP), `dark ${foreground} on tint stop`).toBeGreaterThanOrEqual(4.5);
    }
    for (const foreground of ['line', 'focus'] as const) {
      const fg = tokens.get(foreground);
      if (!fg) throw new Error(`Missing dark token ${foreground}`);
      expect(contrast(fg, APP_CARD_TINT_STOP), `dark ${foreground} on tint stop`).toBeGreaterThanOrEqual(3);
    }
  });

  it('keeps muted/ink text readable on the intensified tint stops (worst solid mixes)', () => {
    const tokens = themes.dark;
    const muted = tokens.get('muted');
    const ink = tokens.get('ink');
    const accent = tokens.get('accent');
    if (!muted || !ink || !accent) {
      throw new Error('Missing dark ink/muted/accent tokens');
    }
    // Solid mixes of each tint over surface at full strength — the
    // worst-case stops behind card/banner text (see ACCESSIBILITY.md).
    const stops: readonly string[] = [
      '#1a4046', // accent 18% over surface (legal accent-tint cards)
      '#312f6d', // neon-b 26% over surface (legal violet-tint card + banner family)
      '#253b65', // neon-a 22% over surface (legal cyan-tint card)
      '#22365d', // neon-a 18% over surface (.app-card-gradient single-tint worst)
      '#242856', // neon-b 14% over surface (.app-card-gradient other tint)
      '#333071', // neon-b 28% over surface (legal banner top-start stop)
    ];
    for (const stop of stops) {
      expect(contrast(muted, stop), `muted on ${stop}`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(ink, stop), `ink on ${stop}`).toBeGreaterThanOrEqual(4.5);
    }
    // Accent tagline text on the banner's neon-b stop.
    expect(contrast(accent, '#333071'), 'accent on banner neon-b stop').toBeGreaterThanOrEqual(4.5);
    // Primary mailto deep gradient: white bold text at both stops.
    for (const deep of ['neon-a-deep', 'neon-b-deep'] as const) {
      const bg = tokens.get(deep);
      if (!bg) throw new Error(`Missing dark token ${deep}`);
      expect(contrast('#ffffff', bg), `white on ${deep}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps focus at the stricter benchmark on every dark surface', () => {
    const tokens = themes.dark;
    // Focus stays at the stricter benchmark on every dark surface.
    for (const background of ['canvas', 'surface', 'surface-2'] as const) {
      const bg = tokens.get(background);
      const fg = tokens.get('focus');
      if (!fg || !bg) throw new Error(`Missing dark focus/${background}`);
      expect(contrast(fg, bg), `dark focus on ${background}`).toBeGreaterThanOrEqual(4.69);
    }
  });

  for (const themeName of ['dark', 'light'] as const) {
    it(`${themeName} text pairs reach at least 4.5:1`, () => {
      const tokens = themes[themeName];
      for (const [foreground, background] of textPairs) {
        const fg = tokens.get(foreground);
        const bg = tokens.get(background);
        if (!fg || !bg) {
          throw new Error(`Missing ${themeName} tokens ${foreground}/${background}`);
        }
        expect(contrast(fg, bg), `${themeName} ${foreground} on ${background}`).toBeGreaterThanOrEqual(4.5);
      }
    });

    it(`${themeName} border and focus pairs reach at least 3:1`, () => {
      const tokens = themes[themeName];
      for (const [foreground, background] of nonTextPairs) {
        const fg = tokens.get(foreground);
        const bg = tokens.get(background);
        if (!fg || !bg) {
          throw new Error(`Missing ${themeName} tokens ${foreground}/${background}`);
        }
        expect(contrast(fg, bg), `${themeName} ${foreground} on ${background}`).toBeGreaterThanOrEqual(3);
      }
    });
  }
});
