import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAppQueryClient } from '../data/queryClient';
import type { TeamRecord } from '../db/database';
import type { TeamsRepository } from '../db/teamsRepository';
import { LocaleProvider } from '../i18n/LocaleProvider';
import { ar, en, type Locale } from '../i18n/translations';
import { HistoryPage } from './HistoryPage';

// Routing mock fetch (zero network). Hand fixture design:
// - Bootstrap events GW1..GW10 finished+data_checked, GW11 is_current
//   (live), GW12 is_next. History current[] carries points for GW1..11,
//   where GW11 has partial live points 99 that must never be plotted.
// - Points by gameweek (hand values): 1:12, 2:24, 3:8, 4:31, 5:19,
//   6:27, 7:15, 8:20, 9:42 (highest), 10:10 (lowest), 11:99 (live, out).
// Completed set is therefore GW1..GW10 (10 gameweeks).
const POINTS_BY_GW: Record<number, number> = {
  1: 12, 2: 24, 3: 8, 4: 31, 5: 19, 6: 27, 7: 15, 8: 20, 9: 42, 10: 10, 11: 99,
};

function bootstrapEvent(
  overrides: {
    id: number;
    is_current?: boolean;
    is_next?: boolean;
    is_previous?: boolean;
    finished?: boolean;
    data_checked?: boolean;
  },
): Record<string, unknown> {
  return {
    is_current: false,
    is_next: false,
    is_previous: false,
    finished: false,
    data_checked: false,
    ...overrides,
  };
}

function defaultEvents(): Record<string, unknown>[] {
  return [
    ...Array.from({ length: 10 }, (_unused, index) =>
      bootstrapEvent({ id: index + 1, finished: true, data_checked: true }),
    ),
    bootstrapEvent({ id: 11, is_current: true }),
    bootstrapEvent({ id: 12, is_next: true }),
  ];
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

interface FetchOptions {
  bootstrapStatus?: number;
  historyStatus?: number;
  events?: Record<string, unknown>[];
  pointsByGw?: Record<number, number>;
}

function historyFetch(options: FetchOptions = {}): {
  fetchImpl: typeof fetch;
  calls: string[];
} {
  const calls: string[] = [];
  const pointsByGw = options.pointsByGw ?? POINTS_BY_GW;
  const fetchImpl = vi.fn(async (input: unknown) => {
    const url = String(input);
    calls.push(url);
    if (url.includes('/api/bootstrap-static/')) {
      if (options.bootstrapStatus && options.bootstrapStatus !== 200) {
        return jsonResponse(
          { error: 'unavailable_source' },
          options.bootstrapStatus,
        );
      }
      return jsonResponse({ events: options.events ?? defaultEvents() });
    }
    if (/\/api\/entry\/[0-9]+\/history\//.test(url)) {
      if (options.historyStatus && options.historyStatus !== 200) {
        return jsonResponse(
          { error: 'unavailable_source' },
          options.historyStatus,
        );
      }
      return jsonResponse({
        current: Object.entries(pointsByGw).map(([event, points]) => ({
          event: Number(event),
          points,
          total_points: points,
          event_transfers_cost: 0,
        })),
        past: [],
        chips: [],
      });
    }
    return jsonResponse({ error: 'not_found' }, 404);
  }) as unknown as typeof fetch;
  return { fetchImpl, calls };
}

class MemoryTeamsRepository implements TeamsRepository {
  readonly records = new Map<number, TeamRecord>();
  async listTeams(): Promise<TeamRecord[]> {
    return [...this.records.values()];
  }
  async getTeam(teamId: number): Promise<TeamRecord | undefined> {
    return this.records.get(teamId);
  }
  async addTeam(record: TeamRecord): Promise<void> {
    this.records.set(record.teamId, record);
  }
  async updateNickname(): Promise<boolean> {
    return false;
  }
  async removeTeam(): Promise<void> {}
}

function seededRepository(): MemoryTeamsRepository {
  const repository = new MemoryTeamsRepository();
  repository.records.set(123, {
    teamId: 123,
    nickname: 'Alpha Team',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  });
  return repository;
}

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location-probe">{`${location.pathname}${location.search}`}</output>;
}

function renderPage(options: {
  locale: Locale;
  fetchImpl: typeof fetch;
  repository?: MemoryTeamsRepository;
  initialPath?: string;
}): void {
  window.localStorage.setItem('mzagy-locale', options.locale);
  const ui: ReactElement = (
    <LocaleProvider>
      <QueryClientProvider client={createAppQueryClient()}>
        <MemoryRouter initialEntries={[options.initialPath ?? '/history']}>
          <LocationProbe />
          <HistoryPage
            repository={options.repository ?? seededRepository()}
            fetchImpl={options.fetchImpl}
          />
        </MemoryRouter>
      </QueryClientProvider>
    </LocaleProvider>
  );
  render(ui);
}

afterEach(() => cleanup());

const messages = (locale: Locale) => (locale === 'ar' ? ar : en).history;

describe('HistoryPage data path (proxy only, mocks)', () => {
  it('fetches bootstrap+history and plots the last 5 completed by default', async () => {
    const { fetchImpl, calls } = historyFetch();
    renderPage({ locale: 'en', fetchImpl });

    // Hand expectation: completed GW1..10, default last 5 = GW6..GW10
    // (drop 1-5). Highest in that window is GW9=42, lowest GW10=10.
    expect(await screen.findByTestId('history-polyline')).toBeInTheDocument();
    const chart = screen.getByTestId('history-chart');
    const name = chart.getAttribute('aria-label') ?? '';
    expect(name).toContain('42');
    expect(name).toContain('10');
    expect(calls).toContain('/api/bootstrap-static/');
    expect(calls).toContain('/api/entry/123/history/');
    // Series label with name + unit.
    expect(screen.getByText(en.history.seriesLabel)).toBeInTheDocument();
  });

  it('live exclusion: GW11 partial points are absent from SVG and table', async () => {
    const user = userEvent.setup();
    const { fetchImpl } = historyFetch();
    renderPage({ locale: 'en', fetchImpl, initialPath: '/history?view=table' });

    // Full season table would show GW1..GW10; switch range to full.
    const range = await screen.findByLabelText(en.history.selectRange);
    await user.selectOptions(range, 'full');
    const table = await screen.findByRole('table');
    const tableText = table.textContent ?? '';
    expect(tableText).toContain('10');
    // GW11 (live, 99 points) absent from the table...
    expect(table.querySelector('tbody')?.textContent).not.toContain('99');
    const rows = table.querySelectorAll('tbody tr');
    expect(rows).toHaveLength(10);
    expect(rows[9]?.querySelectorAll('td')[0]?.textContent).toBe('10');

    // ...and absent from the SVG when switching back to the chart.
    await user.click(screen.getByRole('button', { name: en.history.chartView }));
    const chart = await screen.findByTestId('history-chart');
    expect(chart.querySelector('[data-gameweek="11"]')).toBeNull();
    expect(chart.textContent).not.toContain('99');
  });

  it('range options show the hand-calculated sets for 10 completed', async () => {
    const user = userEvent.setup();
    const { fetchImpl } = historyFetch();
    renderPage({ locale: 'en', fetchImpl });

    const getSummary = () =>
      screen.getByTestId('history-chart').getAttribute('aria-label') ?? '';

    // Default last 5 of GW1..10 = GW6..10 (hand: drop 1-5).
    expect(await screen.findByTestId('history-polyline')).toBeInTheDocument();
    expect(getSummary()).toContain('Gameweeks 6 to 10');

    // Last 10 of GW1..10 = GW1..10 (hand: all 10 completed).
    const range = screen.getByLabelText(en.history.selectRange);
    await user.selectOptions(range, 'last10');
    expect(getSummary()).toContain('Gameweeks 1 to 10');

    // Full season = GW1..10.
    await user.selectOptions(range, 'full');
    expect(getSummary()).toContain('Gameweeks 1 to 10');
    expect(screen.queryByText(/Partial:/)).toBeNull();
  });

  it('honours ?team= and ?view= deep links from the Teams rows', async () => {
    const { fetchImpl, calls } = historyFetch();
    renderPage({
      locale: 'en',
      fetchImpl,
      initialPath: '/history?team=123&view=table',
    });
    // view=table in the URL opens the table directly (10 rows: GW1..10
    // completed under the default last-5? No: default range is last 5,
    // so the table shows GW6..GW10 = 5 rows. Hand check.)
    const table = await screen.findByRole('table');
    expect(table.querySelectorAll('tbody tr')).toHaveLength(5);
    expect(calls).toContain('/api/entry/123/history/');
  });

  it('toggling to table persists ?view=table in the URL (survives navigation)', async () => {
    const user = userEvent.setup();
    const { fetchImpl } = historyFetch();
    renderPage({ locale: 'en', fetchImpl });
    expect(await screen.findByTestId('history-polyline')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: en.history.tableView }));
    const table = await screen.findByRole('table');
    expect(table).toBeInTheDocument();
    // The toggle state is persisted in the URL search param (probe
    // renders the live MemoryRouter location), so it survives
    // in-session navigation; the deep-link test above proves a
    // mounted page with ?view=table opens in table view.
    expect(screen.getByTestId('location-probe')).toHaveTextContent(
      '/history?view=table',
    );
    expect(
      screen.getByRole('button', { name: en.history.tableView }),
    ).toHaveAttribute('aria-pressed', 'true');

    // Switching the team preserves the view param in the URL.
    await user.click(screen.getByRole('button', { name: en.history.chartView }));
    expect(screen.getByTestId('location-probe')).toHaveTextContent(
      '/history?view=chart',
    );
  });
});

describe('HistoryPage partial, empty and unavailable states', () => {
  it('partial label: 3 completed with default range shows Partial: 3 of 5 gameweeks', async () => {
    // Hand: only GW1..3 finished+checked (GW4 is_current live), so the
    // default last-5 request plots 3 points labelled Partial: 3 of 5.
    const events = [
      ...Array.from({ length: 3 }, (_unused, index) =>
        bootstrapEvent({ id: index + 1, finished: true, data_checked: true }),
      ),
      bootstrapEvent({ id: 4, is_current: true }),
    ];
    const { fetchImpl } = historyFetch({
      events,
      pointsByGw: { 1: 12, 2: 24, 3: 8, 4: 40 },
    });
    renderPage({ locale: 'en', fetchImpl });
    expect(
      await screen.findByText('Partial: 3 of 5 gameweeks'),
    ).toBeInTheDocument();
    const chart = screen.getByTestId('history-chart');
    expect(chart.querySelectorAll('[data-gameweek]')).toHaveLength(3);
    expect(chart.querySelector('[data-gameweek="4"]')).toBeNull();
  });

  it('zero completed: friendly empty state and no polyline or path', async () => {
    const events = [bootstrapEvent({ id: 1, is_current: true })];
    const { fetchImpl } = historyFetch({
      events,
      pointsByGw: { 1: 15 },
    });
    renderPage({ locale: 'en', fetchImpl });
    expect(
      await screen.findByText(en.history.emptyTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(en.history.emptyBody)).toBeInTheDocument();
    expect(screen.queryByTestId('history-chart')).toBeNull();
    expect(document.querySelector('polyline')).toBeNull();
    expect(document.querySelector('svg path')).toBeNull();
  });

  it.each(['en', 'ar'] as const)(
    'bootstrap unavailable: Round state unavailable and nothing plotted (%s)',
    async (locale) => {
      const { fetchImpl, calls } = historyFetch({ bootstrapStatus: 502 });
      renderPage({ locale, fetchImpl });
      expect(
        await screen.findByText(messages(locale).roundStateUnavailable),
      ).toBeInTheDocument();
      expect(screen.queryByTestId('history-chart')).toBeNull();
      expect(screen.queryByTestId('history-polyline')).toBeNull();
      // Nothing is fetched/plotted on unverified round state.
      expect(calls.some((url) => url.includes('/history/'))).toBe(false);
    },
  );

  it.each(['en', 'ar'] as const)(
    'history failure renders the bilingual unavailable_source state (%s)',
    async (locale) => {
      const { fetchImpl } = historyFetch({ historyStatus: 502 });
      renderPage({ locale, fetchImpl });
      const teamsText = locale === 'ar' ? ar.teams : en.teams;
      expect(
        await screen.findByText(teamsText.states.unavailable_source),
      ).toBeInTheDocument();
      expect(screen.queryByTestId('history-chart')).toBeNull();
      expect(
        screen.getByRole('button', { name: teamsText.retry }),
      ).toBeInTheDocument();
    },
  );

  it('finished but not data_checked (pending) is excluded with the live gameweek', async () => {
    // GW1..3 finished+checked, GW4 finished pending, GW5 live.
    const events = [
      ...Array.from({ length: 3 }, (_unused, index) =>
        bootstrapEvent({ id: index + 1, finished: true, data_checked: true }),
      ),
      bootstrapEvent({ id: 4, finished: true, data_checked: false }),
      bootstrapEvent({ id: 5, is_current: true }),
    ];
    const { fetchImpl } = historyFetch({
      events,
      pointsByGw: { 1: 5, 2: 6, 3: 7, 4: 90, 5: 91 },
    });
    renderPage({ locale: 'en', fetchImpl, initialPath: '/history?view=table' });
    // Default last 5 over only 3 completed -> table rows GW1..3 only.
    const table = await screen.findByRole('table');
    expect(table.querySelectorAll('tbody tr')).toHaveLength(3);
    expect(table.textContent).not.toContain('90');
    expect(table.textContent).not.toContain('91');
  });

  it('no saved teams: friendly empty state linking to Teams', async () => {
    const { fetchImpl } = historyFetch();
    renderPage({
      locale: 'en',
      fetchImpl,
      repository: new MemoryTeamsRepository(),
    });
    expect(
      await screen.findByText(en.history.noTeamsTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(en.history.noTeamsBody)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: en.nav.teams })).toBeInTheDocument();
  });

  it('selectors are native labelled controls with at least 44px targets', async () => {
    const { fetchImpl } = historyFetch();
    renderPage({ locale: 'en', fetchImpl });
    expect(await screen.findByTestId('history-polyline')).toBeInTheDocument();
    const teamSelect = screen.getByLabelText(en.history.selectTeam);
    const rangeSelect = screen.getByLabelText(en.history.selectRange);
    expect(teamSelect.tagName).toBe('SELECT');
    expect(rangeSelect.tagName).toBe('SELECT');
    expect(teamSelect).toHaveClass('min-h-11');
    expect(rangeSelect).toHaveClass('min-h-11');
    expect(screen.getByRole('button', { name: en.history.chartView })).toHaveClass('min-h-11');
  });
});
