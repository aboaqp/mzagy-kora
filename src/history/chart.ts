// Pure, DOM-free chart geometry for the M4 history chart (D-36: custom
// SVG, no chart library). Every function here is deterministic arithmetic
// with no DOM/browser dependency so tests can assert hand-calculated
// values directly.
//
// Domain rule (fixed in the M4 prompt, as implemented):
//   y-axis top = smallest multiple of 5 that is >= the maximum plotted
//   value, with a minimum top of 5.
//   Hand checks: max 11 -> 15 (11/5=2.2, ceil=3, 3*5=15);
//                max 0  -> 5 (ceil(0)=0, raised to the minimum 5);
//                max 10 -> 10 (10/5=2 exactly, ceil=2, 2*5=10);
//                max 1  -> 5 (ceil(1/5)=1, 1*5=5).
//
// X rule: evenly spaced across the plot width with padding on both
// sides. Hand check (width 300, padding 20, 5 points):
//   usable = 300 - 2*20 = 260; step = 260 / (5-1) = 65;
//   x = 20, 20+65=85, 85+65=150, 150+65=215, 215+65=280.
// A single point sits at the horizontal centre (width/2), which is the
// padding-symmetric midpoint, instead of dividing by (count-1)=0.

export interface HistoryDataPoint {
  readonly gameweek: number;
  readonly points: number;
}

export interface ChartPoint extends HistoryDataPoint {
  readonly x: number;
  readonly y: number;
}

export interface ChartGeometry {
  readonly width: number;
  readonly height: number;
  readonly paddingX: number;
  readonly paddingTop: number;
  readonly paddingBottom: number;
}

export function domainTop(values: readonly number[]): number {
  const finite = values.filter((value) => Number.isFinite(value));
  if (finite.length === 0) return 5;
  const max = Math.max(...finite);
  return Math.max(5, Math.ceil(max / 5) * 5);
}

export function yTicks(top: number): number[] {
  const effectiveTop = top > 0 ? top : 5;
  if (effectiveTop >= 10) return [0, effectiveTop / 2, effectiveTop];
  return [0, effectiveTop];
}

export function xCoordinates(
  count: number,
  width: number,
  padding: number,
): number[] {
  if (count <= 0) return [];
  if (count === 1) return [width / 2];
  const step = (width - 2 * padding) / (count - 1);
  return Array.from({ length: count }, (_unused, index) => padding + index * step);
}

export function yCoordinate(
  value: number,
  top: number,
  paddingTop: number,
  paddingBottom: number,
  height: number,
): number {
  const effectiveTop = top > 0 ? top : 5;
  const clamped = Math.min(Math.max(value, 0), effectiveTop);
  const plotHeight = height - paddingTop - paddingBottom;
  return paddingTop + (1 - clamped / effectiveTop) * plotHeight;
}

export function buildChartPoints(
  points: readonly HistoryDataPoint[],
  geometry: ChartGeometry,
): ChartPoint[] {
  const top = domainTop(points.map((point) => point.points));
  const xs = xCoordinates(points.length, geometry.width, geometry.paddingX);
  return points.map((point, index) => ({
    gameweek: point.gameweek,
    points: point.points,
    x: xs[index] ?? geometry.width / 2,
    y: yCoordinate(
      point.points,
      top,
      geometry.paddingTop,
      geometry.paddingBottom,
      geometry.height,
    ),
  }));
}
