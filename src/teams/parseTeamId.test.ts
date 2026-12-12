import { describe, expect, it } from 'vitest';
import { normalizeNickname } from './nickname';
import { parseTeamId } from './parseTeamId';

describe('parseTeamId', () => {
  it.each<{ label: string; input: string; expected: number }>([
    { label: 'one', input: '1', expected: 1 },
    { label: 'max valid', input: '2147483647', expected: 2147483647 },
    { label: 'surrounding whitespace', input: '  42  ', expected: 42 },
    { label: 'tab and newline whitespace', input: '\t7\n', expected: 7 },
    {
      label: 'Arabic-Indic digits',
      input: '١٢٣',
      expected: 123,
    },
    {
      label: 'Extended Arabic-Indic digits',
      input: '۱۲۳',
      expected: 123,
    },
    {
      label: 'mixed Western and Arabic-Indic digits',
      input: '1٢3',
      expected: 123,
    },
    {
      label: 'mixed Western and Extended Arabic-Indic digits',
      input: '4۵6',
      expected: 456,
    },
    {
      label: 'leading zeros are normalised',
      input: '000123',
      expected: 123,
    },
    {
      label: 'leading zeros with Arabic-Indic digits',
      input: '٠٠٧',
      expected: 7,
    },
  ])('accepts $label', ({ input, expected }) => {
    expect(parseTeamId(input)).toEqual({ ok: true, value: expected });
  });

  it.each<{ label: string; input: string; error: string }>([
    { label: 'empty string', input: '', error: 'empty' },
    { label: 'whitespace only', input: '   ', error: 'empty' },
    { label: 'zero', input: '0', error: 'out_of_range' },
    { label: 'all zeros', input: '000', error: 'out_of_range' },
    { label: 'above max', input: '2147483648', error: 'out_of_range' },
    { label: 'far above max', input: '99999999999999999999', error: 'out_of_range' },
    { label: 'decimal', input: '12.5', error: 'not_integer' },
    { label: 'trailing decimal point', input: '12.', error: 'not_integer' },
    { label: 'negative sign', input: '-5', error: 'not_integer' },
    { label: 'plus sign', input: '+5', error: 'not_integer' },
    { label: 'letters', input: '12a', error: 'not_integer' },
    { label: 'letters only', input: 'abc', error: 'not_integer' },
    { label: 'inner space', input: '1 2', error: 'not_integer' },
    { label: 'exponent', input: '1e3', error: 'not_integer' },
    { label: 'comma separator', input: '1,000', error: 'not_integer' },
  ])('rejects $label as $error', ({ input, error }) => {
    expect(parseTeamId(input)).toEqual({ ok: false, error });
  });
});

describe('normalizeNickname', () => {
  it('trims and accepts 40 Western code points', () => {
    const nickname = 'a'.repeat(40);
    expect(normalizeNickname(`  ${nickname}  `)).toEqual({
      ok: true,
      value: nickname,
    });
  });

  it('rejects 41 code points', () => {
    expect(normalizeNickname('a'.repeat(41))).toEqual({
      ok: false,
      error: 'too_long',
    });
  });

  it('accepts an Arabic string of 40 letters', () => {
    const nickname = 'فريق'.repeat(10);
    expect([...nickname]).toHaveLength(40);
    expect(normalizeNickname(nickname)).toEqual({ ok: true, value: nickname });
  });

  it('rejects an Arabic string of 41 letters', () => {
    expect(normalizeNickname('فريق'.repeat(10) + 'ف')).toEqual({
      ok: false,
      error: 'too_long',
    });
  });

  it('counts astral characters as one code point each', () => {
    const nickname = '😀'.repeat(40);
    expect(normalizeNickname(nickname)).toEqual({ ok: true, value: nickname });
    expect(normalizeNickname('😀'.repeat(41))).toEqual({
      ok: false,
      error: 'too_long',
    });
  });

  it('maps a blank nickname to null', () => {
    expect(normalizeNickname('   ')).toEqual({ ok: true, value: null });
    expect(normalizeNickname('')).toEqual({ ok: true, value: null });
  });
});
