import { describe, expect, it } from 'vitest';
import { ar, en, locales } from './translations';

function flatten(value: unknown, prefix = ''): Map<string, string> {
  const entries = new Map<string, string>();
  if (typeof value === 'string') {
    entries.set(prefix, value);
    return entries;
  }
  if (value !== null && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      const path = prefix ? `${prefix}.${key}` : key;
      for (const [childPath, leaf] of flatten(child, path)) {
        entries.set(childPath, leaf);
      }
    }
  }
  return entries;
}

describe('i18n key parity', () => {
  it('has exactly the same keys in ar and en', () => {
    const arKeys = [...flatten(ar).keys()].sort();
    const enKeys = [...flatten(en).keys()].sort();
    expect(enKeys).toEqual(arKeys);
  });

  it('has a non-empty string for every key in both languages', () => {
    for (const locale of locales) {
      const messages = locale === 'ar' ? ar : en;
      for (const [key, value] of flatten(messages)) {
        expect(typeof value, `${locale}:${key}`).toBe('string');
        expect(value.trim().length, `${locale}:${key}`).toBeGreaterThan(0);
      }
    }
  });
});
