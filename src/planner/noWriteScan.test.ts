import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ar, en } from '../i18n/translations';

// M5 static no-write scan (REQ-033/REQ-049). Scope, recorded
// honestly: the GET-only rule is checked on every src/ and
// functions/ file that calls the proxy (/api/ paths); the
// FPL-domain and planner-wording rules are checked on the M5
// modules (planner engine, loader, drafts storage, planner page).
// Two pre-M5 surfaces legitimately contain those tokens and are
// not FPL writes: local add-form handlers in earlier pages, and
// the Legal page official-site hyperlink (an anchor, never a
// request). The scan proves the positive: no M5 module can write
// to FPL, because the only network code is the GET-only proxy
// client and the Pages proxy itself.

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...sourceFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry) && !/\.test\.(ts|tsx)$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

const root = process.cwd();
const allSource = [
  ...sourceFiles(join(root, 'src')),
  ...sourceFiles(join(root, 'functions')),
];

const M5_FILES = [
  'src/planner/rulesEngine.ts',
  'src/planner/baseline.ts',
  'src/planner/playerMetadata.ts',
  'src/rules/loader.ts',
  'src/rules/sha256.ts',
  'src/db/draftsRepository.ts',
  'src/db/draftName.ts',
  'src/db/database.ts',
  'src/pages/PlannerPage.tsx',
  'src/data/client.ts',
];

function readRel(rel: string): string {
  return readFileSync(join(root, rel), 'utf8');
}

describe('static no-write scan (M5)', () => {
  it('every /api fetch in src/ and functions/ uses GET only', () => {
    const offenders: string[] = [];
    for (const file of allSource) {
      const text = readFileSync(file, 'utf8');
      if (!text.includes('/api/')) continue;
      for (const match of text.matchAll(/method\s*:\s*['"]([^'"]+)['"]/g)) {
        if (match[1] !== 'GET') {
          offenders.push(`${relative(root, file)}: method ${match[1]}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('the FPL domain appears only in the proxy module request code (plus the Legal page official-site anchor)', () => {
    const withDomain = allSource
      .filter((file) => readFileSync(file, 'utf8').includes('fantasy.premierleague.com'))
      .map((file) => relative(root, file).replaceAll('\\', '/'));
    // functions/api/[[path]].ts builds the upstream URL. LegalPage
    // carries the pre-M5 official-site hyperlink only.
    expect(withDomain.sort()).toEqual([
      'functions/api/[[path]].ts',
      'src/pages/LegalPage.tsx',
    ]);
  });

  it('no M5 module contains a write-control string outside the exact local-draft label', () => {
    for (const rel of M5_FILES) {
      const text = readRel(rel).toLowerCase();
      const withoutLabel = text.split('not submitted to fpl').join('');
      expect(withoutLabel, rel).not.toContain('submit');
      expect(withoutLabel, rel).not.toContain('confirm transfer');
      expect(withoutLabel, rel).not.toContain('send to fpl');
    }
  });

  it('the rules loader is the only src/ module importing the shipped rules file', () => {
    const importers: string[] = [];
    for (const file of sourceFiles(join(root, 'src'))) {
      const text = readFileSync(file, 'utf8');
      if (/from\s+['"][^'"]*2026-27\.json/.test(text)) {
        importers.push(relative(root, file).replaceAll('\\', '/'));
      }
    }
    expect(importers).toEqual(['src/rules/loader.ts']);
  });

  it('REQ-049 wording: no new planner string or M5 module contains the forbidden words', () => {
    const forbidden = /\b(account|login|password)\b/i;
    const enPlanner = en.planner as unknown as Record<string, unknown>;
    const flat: string[] = [];
    const walk = (value: unknown) => {
      if (typeof value === 'string') flat.push(value);
      else if (value !== null && typeof value === 'object') {
        Object.values(value).forEach(walk);
      }
    };
    walk(enPlanner);
    walk(ar.planner);
    for (const value of flat) {
      expect(value).not.toMatch(forbidden);
    }
    for (const rel of M5_FILES) {
      expect(readRel(rel), rel).not.toMatch(forbidden);
    }
  });
});
