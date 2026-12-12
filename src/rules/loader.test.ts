import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { makeRulesFixtureJson } from '../test/rulesFixture';
import {
  RULES_SHA256,
  createRulesLoader,
  loadedRules,
  requireVerified,
} from './loader';
import { sha256Hex } from './sha256';

describe('sha256Hex (rules provenance hash)', () => {
  it('matches node:crypto on known inputs', () => {
    // Standard SHA-256 test vectors, recomputed with node:crypto so
    // the expected digests are not hand-typed constants.
    for (const text of ['', 'abc', 'TEST FIXTURE. Not 2026/27 values.']) {
      const expected = createHash('sha256').update(text, 'utf8').digest('hex');
      expect(sha256Hex(text)).toBe(expected);
    }
  });
});

describe('rules loader accessors (TEST FIXTURE values)', () => {
  it('a verified field returns its value with field name and source URL', () => {
    const rules = createRulesLoader(makeRulesFixtureJson());
    expect(rules.squadSize).toEqual({
      status: 'verified',
      field: 'squad.size',
      value: 12,
      sourceUrl: 'https://fixture.invalid/rules',
    });
    expect(rules.rulesVersion).toBe('2099/00');
    expect(rules.rulesSha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it('a not_found field returns the typed unavailable result with the field name', () => {
    const rules = createRulesLoader(
      makeRulesFixtureJson({ squadSize: { status: 'not_found' } }),
    );
    expect(rules.squadSize).toEqual({
      status: 'not_found',
      field: 'squad.size',
      value: null,
      sourceUrl: null,
    });
  });

  it('a conflict field returns the typed unavailable result with the field name', () => {
    const rules = createRulesLoader(
      makeRulesFixtureJson({ hitPoints: { status: 'conflict' } }),
    );
    expect(rules.hitPoints).toEqual({
      status: 'conflict',
      field: 'transfers.hitPoints',
      value: null,
      sourceUrl: null,
    });
    // The fixture firstHalfDeadline is conflict by construction.
    expect(rules.chipsFirstHalfDeadline.status).toBe('conflict');
    expect(rules.chipsFirstHalfDeadline.field).toBe(
      'chips.firstHalfDeadline',
    );
  });

  it('requireVerified throws naming the field only when a caller truly needs the value', () => {
    const rules = createRulesLoader(
      makeRulesFixtureJson({ squadSize: { status: 'not_found' } }),
    );
    expect(() => requireVerified(rules.squadSize)).toThrow(/squad\.size/);
    const ok = createRulesLoader(makeRulesFixtureJson());
    expect(requireVerified(ok.squadSize)).toBe(12);
  });
});

describe('real shipped rules file (the only real-values test)', () => {
  it('loader validates the file and every field status is one of the three allowed', () => {
    const accessors = [
      loadedRules.season,
      loadedRules.squadSize,
      loadedRules.maxPlayersPerClub,
      loadedRules.positionQuotas,
      loadedRules.startingXIFormationRules,
      loadedRules.budgetInitial,
      loadedRules.sellingPriceRule,
      loadedRules.freePerGameweek,
      loadedRules.rollover,
      loadedRules.hitPoints,
      loadedRules.maxPerGameweekWithoutChip,
      loadedRules.chipsList,
      loadedRules.chipsFirstHalfDeadline,
      loadedRules.captainMultiplier,
      loadedRules.viceCaptainRule,
      loadedRules.autoSubsRule,
      loadedRules.deadlinesRule,
    ];
    for (const accessor of accessors) {
      expect(['verified', 'not_found', 'conflict']).toContain(
        accessor.status,
      );
    }
    // Season identity, used as drafts.rulesVersion.
    expect(loadedRules.rulesVersion).toBe('2026/27');
    // Gate leg 5: Free Hit is verified inside chips.list.
    expect(loadedRules.chipsList.status).toBe('verified');
    if (loadedRules.chipsList.status === 'verified') {
      expect(
        loadedRules.chipsList.value.chips.map((chip) => chip.name),
      ).toContain('Free Hit');
    }
  });

  it('rulesSha256 verifiably matches the shipped file bytes (node:crypto recompute)', () => {
    const fileBytes = readFileSync(
      join(process.cwd(), 'rules', '2026-27.json'),
    );
    const expected = createHash('sha256').update(fileBytes).digest('hex');
    expect(RULES_SHA256).toBe(expected);
    expect(loadedRules.rulesSha256).toBe(expected);
  });
});
