import { useRef, useState } from 'react';
import { useLocale } from '../i18n/LocaleProvider';
import {
  buildChartPoints,
  domainTop,
  yCoordinate,
  yTicks,
  type ChartGeometry,
  type HistoryDataPoint,
} from './chart';
import { summarizeHistory, type RangeSelection } from './historyModel';

// History chart/table view (M4, D-36 custom SVG, no chart library).
// Both views render the SAME points array from the same data object;
// the toggle is display-only and never recalculates anything.
//
// RTL choice (recorded per the M4 prompt): the chart container is
// pinned dir="ltr" in BOTH locales, exactly like the M3 pitch, so the
// x-axis keeps chronological order left-to-right (earliest gameweek on
// the left) in Arabic as well as English. ArrowRight therefore moves
// to the next (later) gameweek in both locales. Only text labels
// follow the locale; every numeric value is rendered with Western
// digits (0-9, D-26) — table cells wrap numbers in dir="ltr" spans
// and SVG text sits inside the dir="ltr" chart container.

export type HistoryViewMode = 'chart' | 'table';

const GEOMETRY: ChartGeometry = {
  width: 320,
  height: 220,
  paddingX: 40,
  paddingTop: 18,
  paddingBottom: 36,
};

function format(
  template: string,
  values: Record<string, string | number>,
): string {
  let result = template;
  for (const [key, value] of Object.entries(values)) {
    result = result.split(`{${key}}`).join(String(value));
  }
  return result;
}

const toggleButtonClass = (active: boolean): string =>
  active
    ? 'inline-flex min-h-11 items-center justify-center rounded-xl bg-accent-bg px-4 py-2 text-sm font-bold text-on-accent shadow-sm'
    : 'inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink transition motion-safe:hover:border-accent motion-safe:active:scale-95 disabled:opacity-60';

export function HistoryChartTable({
  points,
  view,
  onViewChange,
  partial,
}: {
  points: readonly HistoryDataPoint[];
  view: HistoryViewMode;
  onViewChange: (view: HistoryViewMode) => void;
  partial: RangeSelection['partial'];
}) {
  const { t } = useLocale();
  const pointRefs = useRef<Array<SVGCircleElement | null>>([]);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [dismissedIndex, setDismissedIndex] = useState<number | null>(null);

  const pointLabel = (point: HistoryDataPoint): string =>
    format(t('history.pointLabel'), {
      gameweek: point.gameweek,
      points: point.points,
    });

  const summary = summarizeHistory(points);
  const summaryLabel = summary
    ? format(t('history.summary'), {
        from: summary.fromGameweek,
        to: summary.toGameweek,
        count: summary.count,
        highestPoints: summary.highest.points,
        highestGameweek: summary.highest.gameweek,
        lowestPoints: summary.lowest.points,
        lowestGameweek: summary.lowest.gameweek,
      }) +
      (partial
        ? ` ${format(t('history.partialLabel'), {
            count: partial.count,
            total: partial.total,
          })}`
        : '')
    : t('history.seriesLabel');

  const partialText = partial
    ? format(t('history.partialLabel'), {
        count: partial.count,
        total: partial.total,
      })
    : null;

  const chartPoints = buildChartPoints(points, GEOMETRY);
  const top = domainTop(points.map((point) => point.points));
  const ticks = yTicks(top);
  const plotBottom = GEOMETRY.height - GEOMETRY.paddingBottom;
  const activePoint =
    activeIndex !== null && dismissedIndex !== activeIndex
      ? (chartPoints[activeIndex] ?? null)
      : null;

  function focusPoint(index: number) {
    pointRefs.current[index]?.focus();
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <p className="inline-flex min-h-11 items-center gap-2 text-sm font-bold">
          <span
            aria-hidden="true"
            className="inline-block h-1 w-6 rounded-full bg-accent-bg"
          />
          {t('history.seriesLabel')}
        </p>
        {partialText && (
          <p className="text-sm font-semibold text-muted">{partialText}</p>
        )}
      </div>

      <div
        role="group"
        aria-label={t('history.viewModeLabel')}
        className="flex flex-wrap gap-2"
      >
        <button
          type="button"
          aria-pressed={view === 'chart'}
          onClick={() => onViewChange('chart')}
          className={toggleButtonClass(view === 'chart')}
        >
          {t('history.chartView')}
        </button>
        <button
          type="button"
          aria-pressed={view === 'table'}
          onClick={() => onViewChange('table')}
          className={toggleButtonClass(view === 'table')}
        >
          {t('history.tableView')}
        </button>
      </div>

      {view === 'table' ? (
        <div className="overflow-x-auto rounded-2xl border border-line bg-canvas">
          <table className="w-full border-collapse text-base">
            <caption className="px-4 py-3 text-start text-sm font-bold">
              {t('history.tableCaption')}
            </caption>
            <thead>
              <tr>
                <th scope="col" className="border-t border-line px-4 py-2 text-start">
                  {t('history.gameweek')}
                </th>
                <th scope="col" className="border-t border-line px-4 py-2 text-start">
                  {t('history.points')}
                </th>
              </tr>
            </thead>
            <tbody>
              {points.map((point) => (
                <tr key={point.gameweek}>
                  <td className="border-t border-line px-4 py-2">
                    <span dir="ltr" className="[unicode-bidi:isolate]">
                      {point.gameweek}
                    </span>
                  </td>
                  <td className="border-t border-line px-4 py-2">
                    <span dir="ltr" className="[unicode-bidi:isolate]">
                      {point.points}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div
          dir="ltr"
          data-testid="history-chart-container"
          className="relative rounded-2xl border border-line bg-canvas p-3"
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node)) {
              setActiveIndex(null);
            }
          }}
        >
          {/* No draw-in animation is ever applied (reduced motion or not):
              the final state is the first render, so there is no
              animation class and no transition style to disable. */}
          <svg
            role="img"
            aria-label={summaryLabel}
            data-testid="history-chart"
            viewBox={`0 0 ${GEOMETRY.width} ${GEOMETRY.height}`}
            className="h-auto w-full"
          >
            {ticks.map((tick) => {
              const tickY = yCoordinate(
                tick,
                top,
                GEOMETRY.paddingTop,
                GEOMETRY.paddingBottom,
                GEOMETRY.height,
              );
              return (
                <g key={tick}>
                  <line
                    x1={GEOMETRY.paddingX}
                    x2={GEOMETRY.width - GEOMETRY.paddingX}
                    y1={tickY}
                    y2={tickY}
                    stroke="var(--line-soft)"
                    strokeWidth="1"
                  />
                  <text
                    x={GEOMETRY.paddingX - 8}
                    y={tickY + 3}
                    textAnchor="end"
                    fontSize="10"
                    fill="var(--muted)"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}
            <line
              x1={GEOMETRY.paddingX}
              x2={GEOMETRY.width - GEOMETRY.paddingX}
              y1={plotBottom}
              y2={plotBottom}
              stroke="var(--line)"
              strokeWidth="1.5"
            />
            {chartPoints.length > 1 && (
              <polyline
                data-testid="history-polyline"
                points={chartPoints
                  .map((point) => `${point.x},${point.y}`)
                  .join(' ')}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}
            {chartPoints.map((point, index) => {
              const label = pointLabel(point);
              return (
                <g key={point.gameweek}>
                  {/* One focus stop per point; the transparent hit circle
                      (r=14) is the focusable/keyboard element and carries
                      the accessible name that IS the tooltip text. The
                      visible marker is drawn on top, pointer-events none. */}
                  <circle
                    ref={(element) => {
                      pointRefs.current[index] = element;
                    }}
                    className="history-point"
                    tabIndex={0}
                    aria-label={label}
                    data-gameweek={point.gameweek}
                    data-points={point.points}
                    cx={point.x}
                    cy={point.y}
                    r="14"
                    fill="transparent"
                    stroke="transparent"
                    onFocus={() => {
                      setActiveIndex(index);
                      setDismissedIndex(null);
                    }}
                    onMouseEnter={() => {
                      setActiveIndex(index);
                      setDismissedIndex(null);
                    }}
                    onMouseLeave={() => {
                      setActiveIndex((current) =>
                        current === index ? null : current,
                      );
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Escape') {
                        event.preventDefault();
                        setDismissedIndex(index);
                        setActiveIndex(null);
                      } else if (event.key === 'ArrowRight') {
                        event.preventDefault();
                        focusPoint(Math.min(index + 1, chartPoints.length - 1));
                      } else if (event.key === 'ArrowLeft') {
                        event.preventDefault();
                        focusPoint(Math.max(index - 1, 0));
                      } else if (event.key === 'Home') {
                        event.preventDefault();
                        focusPoint(0);
                      } else if (event.key === 'End') {
                        event.preventDefault();
                        focusPoint(chartPoints.length - 1);
                      }
                    }}
                  />
                  <circle
                    aria-hidden="true"
                    cx={point.x}
                    cy={point.y}
                    r="6"
                    fill="var(--accent-bg)"
                    stroke="var(--canvas)"
                    strokeWidth="2"
                    pointerEvents="none"
                  />
                  <text
                    aria-hidden="true"
                    x={point.x}
                    y={point.y - 11}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="700"
                    fill="var(--ink)"
                    pointerEvents="none"
                  >
                    {point.points}
                  </text>
                  <text
                    aria-hidden="true"
                    x={point.x}
                    y={GEOMETRY.height - 10}
                    textAnchor="middle"
                    fontSize="9"
                    fill="var(--muted)"
                    pointerEvents="none"
                  >
                    {point.gameweek}
                  </text>
                </g>
              );
            })}
          </svg>
          {activePoint && (
            <div
              role="tooltip"
              dir="auto"
              data-testid="history-tooltip"
              className="pointer-events-none absolute z-10 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm font-bold text-ink shadow-md"
              style={{
                left: `${(activePoint.x / GEOMETRY.width) * 100}%`,
                top: `${(activePoint.y / GEOMETRY.height) * 100}%`,
                transform: 'translate(-50%, -160%)',
              }}
            >
              {pointLabel(activePoint)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
