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
  const pattern = /--([a-z-]+):\s*(#[0-9a-fA-F]{6})\b/g;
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
  ['neon-b', 'canvas'],
  ['neon-b', 'surface'],
];

const nonTextPairs: readonly (readonly [string, string])[] = [
  ['line', 'canvas'],
  ['line', 'surface'],
  ['focus', 'canvas'],
  ['focus', 'surface'],
  ['neon-a-deep', 'accent-bg'],
  ['neon-b-deep', 'accent-bg'],
];

describe('Theme contrast (WCAG 2.2 AA)', () => {
  it('keeps the starting palette anchors', () => {
    expect(themes.dark.get('canvas')).toBe('#0b1220');
    expect(themes.dark.get('accent-bg')).toBe('#b8f34a');
    expect(themes.light.get('canvas')).toBe('#f5f7f2');
    expect(themes.light.get('on-accent')).toBe('#0b1220');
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
