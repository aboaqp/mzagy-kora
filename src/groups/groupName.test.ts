import { describe, expect, it } from 'vitest';
import { groupNameKey, normalizeGroupName } from './groupName';

describe('group name validation', () => {
  it('trims surrounding whitespace and keeps the trimmed spelling', () => {
    expect(normalizeGroupName('  Friends  ')).toEqual({ ok: true, value: 'Friends' });
  });

  it('rejects an empty or whitespace-only name', () => {
    expect(normalizeGroupName('')).toEqual({ ok: false, error: 'empty' });
    expect(normalizeGroupName('   ')).toEqual({ ok: false, error: 'empty' });
  });

  it('accepts exactly 40 Arabic letters and rejects 41', () => {
    const fortyArabic = 'ا'.repeat(40);
    expect([...fortyArabic]).toHaveLength(40);
    expect(normalizeGroupName(fortyArabic)).toEqual({
      ok: true,
      value: fortyArabic,
    });
    expect(normalizeGroupName('ا'.repeat(41))).toEqual({
      ok: false,
      error: 'too_long',
    });
  });

  it('counts astral characters as one code point each', () => {
    const fortyEmoji = '😀'.repeat(40);
    expect(normalizeGroupName(fortyEmoji)).toEqual({ ok: true, value: fortyEmoji });
    expect(normalizeGroupName('😀'.repeat(41))).toEqual({
      ok: false,
      error: 'too_long',
    });
  });

  it('compares duplicates case-insensitively for Latin letters after trim', () => {
    // Exact rule: key = trimmed name with toLowerCase() applied. Latin
    // case variants therefore collide; Arabic (no case) compares exactly.
    expect(groupNameKey('Friends')).toBe('friends');
    expect(groupNameKey(' friends ')).toBe('friends');
    expect(groupNameKey('FRIENDS')).toBe('friends');
    expect(groupNameKey('Équipe')).toBe(groupNameKey('équipe'));
    expect(groupNameKey('الأصدقاء')).toBe('الأصدقاء');
    expect(groupNameKey('الأصدقاء')).not.toBe(groupNameKey('العائلة'));
  });
});
