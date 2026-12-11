import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

interface ManifestIcon {
  src: string;
  sizes: string;
  type: string;
  purpose: string;
}

interface Manifest {
  name: string;
  short_name: string;
  lang: string;
  dir: string;
  icons: ManifestIcon[];
}

function readManifest(locale: 'ar' | 'en'): Manifest {
  const path = join(process.cwd(), 'public', `manifest.${locale}.webmanifest`);
  return JSON.parse(readFileSync(path, 'utf8')) as Manifest;
}

function pngDimensions(path: string): { width: number; height: number } {
  const buffer = readFileSync(path);
  expect(buffer.subarray(0, 8)).toEqual(
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  );
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

describe('Web app manifests', () => {
  it.each([
    { locale: 'ar' as const, lang: 'ar', dir: 'rtl' },
    { locale: 'en' as const, lang: 'en', dir: 'ltr' },
  ])('manifest.$locale has name MZAGY KORA, correct lang/dir, and real icon files', ({ locale, lang, dir }) => {
    const manifest = readManifest(locale);

    expect(manifest.name).toBe('MZAGY KORA');
    expect(manifest.short_name.trim().length).toBeGreaterThan(0);
    expect(manifest.lang).toBe(lang);
    expect(manifest.dir).toBe(dir);

    const purposes = manifest.icons.map((icon) => icon.purpose);
    expect(purposes).toContain('any');
    expect(purposes).toContain('maskable');

    for (const icon of manifest.icons) {
      const iconPath = join(process.cwd(), 'public', icon.src.replace(/^\//, ''));
      expect(existsSync(iconPath), icon.src).toBe(true);
      const [expectedWidth, expectedHeight] = icon.sizes.split('x').map(Number);
      const dimensions = pngDimensions(iconPath);
      expect(dimensions.width, icon.src).toBe(expectedWidth);
      expect(dimensions.height, icon.src).toBe(expectedHeight);
    }
  });

  it('index.html references the Arabic manifest and the apple touch icon', () => {
    const html = readFileSync(join(process.cwd(), 'index.html'), 'utf8');
    expect(html).toContain('href="/manifest.ar.webmanifest"');
    expect(html).toContain('href="/icons/apple-touch-icon.png"');
    expect(html).toContain('lang="ar"');
    expect(html).toContain('dir="rtl"');
  });
});

describe('Self-hosted fonts and logo', () => {
  it('declare both font families with files and licences present', () => {
    const css = readFileSync(join(process.cwd(), 'src', 'index.css'), 'utf8');
    expect(css).toContain('"IBM Plex Sans Arabic"');
    expect(css).toContain('"Tajawal"');
    expect(css).not.toContain('fonts.googleapis.com');
    expect(css).not.toContain('fonts.gstatic.com');

    for (const file of [
      'IBMPlexSansArabic-Regular.ttf',
      'IBMPlexSansArabic-Bold.ttf',
      'Tajawal-Regular.ttf',
      'Tajawal-Bold.ttf',
    ]) {
      const path = join(process.cwd(), 'public', 'fonts', file);
      expect(existsSync(path), file).toBe(true);
      expect(readFileSync(path).length, file).toBeGreaterThan(10_000);
    }

    for (const licence of ['IBMPlexSansArabic-OFL.txt', 'Tajawal-OFL.txt']) {
      const text = readFileSync(join(process.cwd(), 'public', 'fonts', licence), 'utf8');
      expect(text, licence).toContain('SIL OPEN FONT LICENSE');
    }
  });

  it('ships an original SVG logo with no raster image references', () => {
    const svg = readFileSync(join(process.cwd(), 'public', 'logo.svg'), 'utf8');
    expect(svg).toContain('<svg');
    expect(svg).not.toContain('<image');
  });
});
