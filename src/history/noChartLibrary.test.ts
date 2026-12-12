import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// D-36 dependency check: package.json must carry no chart library and
// no source file under src/ may import one. The chart is custom SVG.

const CHART_PACKAGES = [
  'recharts',
  'chart.js',
  'react-chartjs-2',
  'd3',
  '@nivo',
  'victory',
  'apexcharts',
  'react-apexcharts',
  'echarts',
  'highcharts',
  'plotly',
  'visx',
  '@visx',
  'canvas',
] as const;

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

describe('no chart library (D-36)', () => {
  it('package.json gained no chart library dependency', () => {
    const pkg = JSON.parse(
      readFileSync(join(process.cwd(), 'package.json'), 'utf8'),
    ) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
    const declared = {
      ...(pkg.dependencies ?? {}),
      ...(pkg.devDependencies ?? {}),
    };
    for (const name of CHART_PACKAGES) {
      expect(
        Object.keys(declared).some(
          (key) => key === name || key.startsWith(`${name}/`),
        ),
        `package.json must not declare ${name}`,
      ).toBe(false);
    }
  });

  it('no src/ file imports a chart package', () => {
    const files = sourceFiles(join(process.cwd(), 'src'));
    expect(files.length).toBeGreaterThan(0);
    const importPattern =
      /(?:from\s+|import\s+|require\()['"]([^'"]+)['"]/g;
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      for (const match of text.matchAll(importPattern)) {
        const specifier = match[1] ?? '';
        for (const name of CHART_PACKAGES) {
          expect(
            specifier === name || specifier.startsWith(`${name}/`),
            `${file} must not import ${name} (got "${specifier}")`,
          ).toBe(false);
        }
      }
    }
  });
});
