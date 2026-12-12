import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

// Generates PWA PNG icons from the same geometry as public/logo.svg
// (navy tile, green Formation M polyline and dots) using only Node.js built-ins.
// No rasteriser dependency is approved in DECISIONS.md, so none is added.

const NAVY: readonly [number, number, number] = [11, 18, 32];
const GREEN: readonly [number, number, number] = [43, 214, 123];

const CRC_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc = (CRC_TABLE[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const typeBuffer = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function blend(
  base: readonly [number, number, number],
  over: readonly [number, number, number],
  coverageValue: number,
): [number, number, number] {
  return [
    Math.round(base[0] + (over[0] - base[0]) * coverageValue),
    Math.round(base[1] + (over[1] - base[1]) * coverageValue),
    Math.round(base[2] + (over[2] - base[2]) * coverageValue),
  ];
}

function coverage(distance: number, edge: number, feather: number): number {
  return Math.min(1, Math.max(0, (edge - distance) / feather + 0.5));
}

interface Point {
  x: number;
  y: number;
}

function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSquared));
  const closestX = a.x + t * dx;
  const closestY = a.y + t * dy;
  return Math.hypot(p.x - closestX, p.y - closestY);
}

// Formation M polyline from public/logo.svg (A3): points (18,42) (25,25)
// (32,36) (39,25) (46,42) on the 64 grid, stroke width 7.
const STROKES: readonly (readonly [Point, Point])[] = [
  [{ x: 0.28125, y: 0.65625 }, { x: 0.390625, y: 0.390625 }],
  [{ x: 0.390625, y: 0.390625 }, { x: 0.5, y: 0.5625 }],
  [{ x: 0.5, y: 0.5625 }, { x: 0.609375, y: 0.390625 }],
  [{ x: 0.609375, y: 0.390625 }, { x: 0.71875, y: 0.65625 }],
];

// Formation dots at the same five points, radius 5.5 on the 64 grid.
const DOTS: readonly Point[] = [
  { x: 0.28125, y: 0.65625 },
  { x: 0.390625, y: 0.390625 },
  { x: 0.5, y: 0.5625 },
  { x: 0.609375, y: 0.390625 },
  { x: 0.71875, y: 0.65625 },
];

function encodePng(size: number): Buffer {
  const strokeHalfWidth = 7 / 128;
  const dotRadius = 5.5 / 64;
  const feather = 1.5 / size;
  const raw = Buffer.alloc(size * (1 + size * 4));
  let offset = 0;

  for (let y = 0; y < size; y += 1) {
    raw[offset] = 0;
    offset += 1;
    for (let x = 0; x < size; x += 1) {
      const point: Point = { x: x / (size - 1), y: y / (size - 1) };
      let pixel: [number, number, number] = [...NAVY];
      for (const dot of DOTS) {
        const dotDistance = Math.hypot(point.x - dot.x, point.y - dot.y);
        pixel = blend(pixel, GREEN, coverage(dotDistance, dotRadius, feather));
      }

      const strokeDistance = Math.min(
        ...STROKES.map(([a, b]) => distanceToSegment(point, a, b)),
      );
      const strokeCoverage = coverage(strokeDistance, strokeHalfWidth, feather);
      pixel = blend(pixel, GREEN, strokeCoverage);

      raw[offset] = pixel[0];
      raw[offset + 1] = pixel[1];
      raw[offset + 2] = pixel[2];
      raw[offset + 3] = 255;
      offset += 4;
    }
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 6;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

interface IconSpec {
  fileName: string;
  size: number;
}

const ICONS: readonly IconSpec[] = [
  { fileName: 'icon-192.png', size: 192 },
  { fileName: 'icon-512.png', size: 512 },
  { fileName: 'maskable-512.png', size: 512 },
  { fileName: 'apple-touch-icon.png', size: 180 },
];

function main(): void {
  const scriptDir = dirname(fileURLToPath(import.meta.url));
  const iconsDir = join(scriptDir, '..', 'public', 'icons');
  mkdirSync(iconsDir, { recursive: true });
  for (const icon of ICONS) {
    writeFileSync(join(iconsDir, icon.fileName), encodePng(icon.size));
    console.log(`${icon.fileName} ${icon.size}x${icon.size}`);
  }
}

main();
