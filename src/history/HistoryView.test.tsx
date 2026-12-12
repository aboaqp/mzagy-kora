import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LocaleProvider } from '../i18n/LocaleProvider';
import { ar, en, type Locale } from '../i18n/translations';
import type { HistoryDataPoint } from './chart';
import { HistoryChartTable } from './HistoryView';

// Hand fixture (reasoning inline): GW8=20, GW9=42 (highest), GW10=35,
// GW11=10 (lowest), GW12=28. Count 5, range GW8..GW12.
const POINTS: HistoryDataPoint[] = [
  { gameweek: 8, points: 20 },
  { gameweek: 9, points: 42 },
  { gameweek: 10, points: 35 },
  { gameweek: 11, points: 10 },
  { gameweek: 12, points: 28 },
];

function renderView(options: {
  locale: Locale;
  view?: 'chart' | 'table';
  points?: HistoryDataPoint[];
  partial?: { count: number; total: number } | null;
  onViewChange?: (view: 'chart' | 'table') => void;
}): void {
  window.localStorage.setItem('mzagy-locale', options.locale);
  render(
    <LocaleProvider>
      <HistoryChartTable
        points={options.points ?? POINTS}
        view={options.view ?? 'chart'}
        onViewChange={options.onViewChange ?? (() => {})}
        partial={options.partial ?? null}
      />
    </LocaleProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const pointName = (locale: Locale, point: HistoryDataPoint): string =>
  (locale === 'ar' ? ar : en).history.pointLabel
    .replace('{gameweek}', String(point.gameweek))
    .replace('{points}', String(point.points));

describe('HistoryChartTable chart rendering', () => {
  it('draws one polyline through the 5 hand points with direct labels', () => {
    renderView({ locale: 'en' });
    const polyline = screen.getByTestId('history-polyline');
    // 5 points -> 5 "x,y" pairs in the polyline points attribute.
    expect(polyline.getAttribute('points')?.trim().split(/\s+/)).toHaveLength(5);
    // Direct numeric labels (never colour alone): each points value is
    // visible as SVG text next to its marker.
    for (const point of POINTS) {
      expect(screen.getAllByText(String(point.points)).length).toBeGreaterThanOrEqual(1);
    }
    // Series label with name + unit.
    expect(screen.getByText(en.history.seriesLabel)).toBeInTheDocument();
  });

  it('SVG role=img accessible name states range, count, highest and lowest with gameweeks', () => {
    renderView({ locale: 'en' });
    const chart = screen.getByTestId('history-chart');
    expect(chart).toHaveAttribute('role', 'img');
    const name = chart.getAttribute('aria-label') ?? '';
    // Hand expectations from POINTS above: range 8..12, count 5,
    // highest 42 in GW9, lowest 10 in GW11, series name present.
    expect(name).toContain(en.history.seriesLabel);
    expect(name).toContain('8');
    expect(name).toContain('12');
    expect(name).toContain('5');
    expect(name).toContain('42');
    expect(name).toContain('9');
    expect(name).toContain('10');
    expect(name).toContain('11');
    expect(name).toContain(en.history.points);
  });

  it('is pinned physical LTR in Arabic (earliest gameweek on the left)', () => {
    renderView({ locale: 'ar' });
    const container = screen.getByTestId('history-chart-container');
    expect(container).toHaveAttribute('dir', 'ltr');
    // First plotted x is smaller than the last plotted x (chronological
    // left-to-right), read from the focussable hit circles.
    const first = screen.getByLabelText(pointName('ar', POINTS[0] as HistoryDataPoint));
    const last = screen.getByLabelText(pointName('ar', POINTS[4] as HistoryDataPoint));
    expect(Number(first.getAttribute('cx'))).toBeLessThan(
      Number(last.getAttribute('cx')),
    );
  });

  it('renders Western digits only in Arabic chart labels', () => {
    renderView({ locale: 'ar' });
    const chartText = screen.getByTestId('history-chart').textContent ?? '';
    // No Arabic-Indic digits (U+0660-0669, U+06F0-06F9) anywhere.
    expect(chartText).not.toMatch(/[٠-٩۰-۹]/);
    // Western digits are present: tick 0, tick top (45: max 42 ->
    // ceil(42/5)*5 = 45 by hand) and point value 42.
    expect(chartText).toContain('0');
    expect(chartText).toContain('45');
    expect(chartText).toContain('42');
    // Arabic series/point words still render.
    expect(screen.getByText(ar.history.seriesLabel)).toBeInTheDocument();
  });
});

describe('HistoryChartTable keyboard and tooltip', () => {
  it('points are focusable; arrows move focus; tooltip matches accessible name; Escape dismisses', async () => {
    const user = userEvent.setup();
    renderView({ locale: 'en' });

    const first = screen.getByLabelText(pointName('en', POINTS[0] as HistoryDataPoint));
    const second = screen.getByLabelText(pointName('en', POINTS[1] as HistoryDataPoint));
    expect(first).toHaveAttribute('tabindex', '0');

    await user.tab();
    // Tabbing through the toggle buttons reaches the first point; focus
    // it directly to keep the assertion about arrows, not tab order.
    first.focus();
    expect(first).toHaveFocus();
    // Tooltip content IS the focused element's accessible name.
    const tooltip = await screen.findByTestId('history-tooltip');
    expect(tooltip.textContent).toBe(first.getAttribute('aria-label'));
    expect(tooltip.textContent).toContain('8');
    expect(tooltip.textContent).toContain('20');
    expect(tooltip.textContent).toContain(en.history.points);

    // ArrowRight moves to the next (later) point; its tooltip follows.
    await user.keyboard('{ArrowRight}');
    expect(second).toHaveFocus();
    expect(screen.getByTestId('history-tooltip').textContent).toBe(
      second.getAttribute('aria-label'),
    );

    // ArrowLeft returns to the first point.
    await user.keyboard('{ArrowLeft}');
    expect(first).toHaveFocus();

    // Escape dismisses the tooltip while focus stays on the point.
    await user.keyboard('{Escape}');
    expect(screen.queryByTestId('history-tooltip')).toBeNull();
    expect(first).toHaveFocus();
  });

  it('hover shows the same tooltip text as the accessible name', async () => {
    const user = userEvent.setup();
    renderView({ locale: 'en' });
    const third = screen.getByLabelText(pointName('en', POINTS[2] as HistoryDataPoint));
    await user.hover(third);
    const tooltip = await screen.findByTestId('history-tooltip');
    expect(tooltip.textContent).toBe(third.getAttribute('aria-label'));
    expect(tooltip.textContent).toContain('35');
  });
});

describe('HistoryChartTable table parity and toggle', () => {
  it('table rows carry identical values to the SVG points (same data object)', () => {
    renderView({ locale: 'en', view: 'table' });
    const table = screen.getByRole('table');
    expect(table.querySelector('caption')?.textContent).toBe(
      en.history.tableCaption,
    );
    expect(screen.getByRole('columnheader', { name: en.history.gameweek })).toBeInTheDocument();
    expect(screen.getAllByRole('columnheader')[1]).toHaveTextContent(en.history.points);
    const bodyRows = table.querySelectorAll('tbody tr');
    expect(bodyRows).toHaveLength(POINTS.length);
    POINTS.forEach((point, index) => {
      const cells = bodyRows[index]?.querySelectorAll('td');
      expect(cells?.[0]?.textContent).toBe(String(point.gameweek));
      expect(cells?.[1]?.textContent).toBe(String(point.points));
    });
    // No SVG chart in table view.
    expect(screen.queryByTestId('history-polyline')).toBeNull();
  });

  it('toggle buttons report the requested view (URL persistence is the page)', async () => {
    const user = userEvent.setup();
    const onViewChange = vi.fn();
    renderView({ locale: 'en', onViewChange });
    const tableButton = screen.getByRole('button', { name: en.history.tableView });
    expect(tableButton).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: en.history.chartView })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.click(tableButton);
    expect(onViewChange).toHaveBeenCalledWith('table');
  });

  it('partial label uses the exact English wording', () => {
    renderView({ locale: 'en', partial: { count: 3, total: 5 } });
    expect(screen.getByText('Partial: 3 of 5 gameweeks')).toBeInTheDocument();
  });
});

describe('HistoryChartTable reduced motion and empty points', () => {
  it('with prefers-reduced-motion the final state is present with no animation/transition', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({
        matches: true,
        media: '(prefers-reduced-motion: reduce)',
        addEventListener: () => {},
        removeEventListener: () => {},
      })),
    );
    renderView({ locale: 'en' });
    const polyline = screen.getByTestId('history-polyline');
    // Final state on first render: polyline and all 5 points exist now.
    expect(polyline.getAttribute('points')).toBeTruthy();
    expect(screen.getAllByLabelText(/Points$/)).toHaveLength(POINTS.length);
    // No animation class and no transition style anywhere in the chart.
    const container = screen.getByTestId('history-chart-container');
    expect(container.querySelector('[class*="animate-"]')).toBeNull();
    expect(polyline.getAttribute('style') ?? '').not.toContain('transition');
    expect(polyline.getAttribute('class') ?? '').not.toContain('history-draw');
  });

  it('zero points draw no polyline or path', () => {
    renderView({ locale: 'en', points: [] });
    expect(screen.queryByTestId('history-polyline')).toBeNull();
    expect(screen.getByTestId('history-chart').querySelector('path')).toBeNull();
    expect(screen.getByTestId('history-chart').querySelector('polyline')).toBeNull();
  });
});

describe('REQ-049 wording on history strings', () => {
  it('contains no account/login/password wording in either language', () => {
    const collect = (value: unknown): string[] =>
      typeof value === 'string'
        ? [value]
        : value !== null && typeof value === 'object'
          ? Object.values(value).flatMap(collect)
          : [];
    for (const locale of ['en', 'ar'] as const) {
      const messages = locale === 'en' ? en.history : ar.history;
      for (const text of collect(messages)) {
        expect(text, `${locale}:${text}`).not.toMatch(
          /\b(account|login|password)\b/i,
        );
      }
    }
    expect(en.history.seriesLabel).toBe('Points per gameweek');
  });
});
