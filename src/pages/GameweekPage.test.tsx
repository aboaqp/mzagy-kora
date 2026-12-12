import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAppQueryClient } from '../data/queryClient';
import type { TeamRecord } from '../db/database';
import type { TeamsRepository } from '../db/teamsRepository';
import { LocaleProvider } from '../i18n/LocaleProvider';
import { ar, en, type Locale } from '../i18n/translations';
import { GameweekPage } from './GameweekPage';

// Routing mock fetch (zero network). Fixture squad is the familiar
// hand-calculated one: starter base points sum 54, captain base 5
// doubled once -> gross 59. Cost 4 -> net 55. History official
// total is 55 (== net, E-26 basis) -> (only for a finished+checked
// round) Final.

const SQUAD = [
  { element: 1, element_type: 1, position: 1 },
  { element: 2, element_type: 2, position: 2 },
  { element: 3, element_type: 2, position: 3 },
  { element: 4, element_type: 2, position: 4 },
  { element: 5, element_type: 2, position: 5 },
  { element: 6, element_type: 3, position: 6 },
  { element: 7, element_type: 3, position: 7 },
  { element: 8, element_type: 3, position: 8 },
  { element: 9, element_type: 3, position: 9 },
  { element: 10, element_type: 4, position: 10 },
  { element: 11, element_type: 4, position: 11 },
  { element: 12, element_type: 1, position: 12 },
  { element: 13, element_type: 2, position: 13 },
  { element: 14, element_type: 3, position: 14 },
  { element: 15, element_type: 4, position: 15 },
];
const POINTS: Record<number, number> = {
  1: 6, 2: 4, 3: 5, 4: 2, 5: 3, 6: 7, 7: 8, 8: 1, 9: 4, 10: 5, 11: 9,
  12: 2, 13: 3, 14: 6, 15: 1,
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

// GW14 finished+checked, GW15 current (live), GW16 next, GW17 released.
const EVENTS = [
  bootstrapEvent({ id: 14, is_previous: true, finished: true, data_checked: true }),
  bootstrapEvent({ id: 15, is_current: true }),
  bootstrapEvent({ id: 16, is_next: true }),
  bootstrapEvent({ id: 17 }),
];

function picksBody(gameweek: number): unknown {
  return {
    active_chip: null,
    automatic_subs: [],
    entry_history: {
      event: gameweek,
      // Hand net for this fixture: gross 59 - cost 4 = 55 (E-26).
      total_points: 55,
      event_transfers_cost: 4,
    },
    picks: SQUAD.map((entry) => ({
      ...entry,
      is_captain: entry.element === 10,
      is_vice_captain: entry.element === 6,
      multiplier: 1,
    })),
  };
}

function liveBody(): unknown {
  return {
    elements: SQUAD.map((entry) => ({
      id: entry.element,
      stats: {
        total_points: POINTS[entry.element] ?? 0,
        played: true,
        minutes: 90,
        yellow_cards: 0,
        red_cards: 0,
      },
    })),
  };
}

function historyBody(gameweeks: number[]): unknown {
  return {
    current: gameweeks.map((event) => ({
      event,
      // Hand net (E-26 basis): gross 59 - cost 4 = 55 == official.
      total_points: 55,
      event_transfers_cost: 4,
      // M4 tightened current[] to require points (recorded number key);
      // the gameweek view does not read it, any finite value validates.
      points: 59,
    })),
    past: [],
    chips: [],
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

interface FetchOptions {
  bootstrapStatus?: number;
  picksBodyOverride?: unknown;
  historyGameweeks?: number[];
}

function gameweekFetch(options: FetchOptions = {}): {
  fetchImpl: typeof fetch;
  calls: string[];
} {
  const calls: string[] = [];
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
      return jsonResponse({
        events: EVENTS,
        elements: SQUAD.map((entry) => ({
          id: entry.element,
          web_name: `Player${entry.element}`,
          element_type: entry.element_type,
        })),
        element_types: [
          { id: 1, singular_name: 'Goalkeeper' },
          { id: 2, singular_name: 'Defender' },
          { id: 3, singular_name: 'Midfielder' },
          { id: 4, singular_name: 'Forward' },
        ],
      });
    }
    const picksMatch = /\/api\/entry\/[0-9]+\/event\/([0-9]+)\/picks\//.exec(url);
    if (picksMatch) {
      return jsonResponse(
        options.picksBodyOverride ?? picksBody(Number(picksMatch[1])),
      );
    }
    if (/\/api\/event\/[0-9]+\/live\//.test(url)) {
      return jsonResponse(liveBody());
    }
    if (/\/api\/entry\/[0-9]+\/history\//.test(url)) {
      return jsonResponse(historyBody(options.historyGameweeks ?? [14, 15]));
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
        <MemoryRouter initialEntries={[options.initialPath ?? '/gameweek']}>
          <GameweekPage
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

const messages = (locale: Locale) => (locale === 'ar' ? ar : en).gameweek;

describe('GameweekPage data path (proxy only, mocks)', () => {
  it('fetches picks+live+history+bootstrap and shows hand figures with Live on the current round', async () => {
    const { fetchImpl, calls } = gameweekFetch();
    renderPage({ locale: 'en', fetchImpl });

    // GW15 is_current -> default selection; gross 59, cost 4, net 55.
    expect(await screen.findByText(en.gameweek.gross)).toBeInTheDocument();
    expect(screen.getAllByText('59').length).toBeGreaterThanOrEqual(1);
    // '55' appears twice: Net figure and Official total (== net, E-26).
    expect(screen.getAllByText('55').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(en.gameweek.live)).toBeInTheDocument();
    expect(screen.queryByText(en.gameweek.final)).toBeNull();
    expect(screen.getByText(en.gameweek.provisional)).toBeInTheDocument();

    expect(calls).toContain('/api/bootstrap-static/');
    expect(calls).toContain('/api/entry/123/event/15/picks/');
    expect(calls).toContain('/api/event/15/live/');
    expect(calls).toContain('/api/entry/123/history/');
  });

  it('selecting the finished GW14 shows Final; upcoming gameweeks stay disabled', async () => {
    const user = userEvent.setup();
    const { fetchImpl, calls } = gameweekFetch();
    renderPage({ locale: 'en', fetchImpl });
    expect(await screen.findByText(en.gameweek.gross)).toBeInTheDocument();

    const gwSelect = screen.getByLabelText(en.gameweek.selectGameweek);
    const optionByValue = (value: string) =>
      [...gwSelect.querySelectorAll('option')].find(
        (option) => option.value === value,
      );
    // Started (finished or current) enabled; next/released disabled.
    expect(optionByValue('14')?.hasAttribute('disabled')).toBe(false);
    expect(optionByValue('15')?.hasAttribute('disabled')).toBe(false);
    expect(optionByValue('16')?.hasAttribute('disabled')).toBe(true);
    expect(optionByValue('17')?.hasAttribute('disabled')).toBe(true);
    expect(optionByValue('38')?.hasAttribute('disabled')).toBe(true);

    await user.selectOptions(gwSelect, '14');
    // GW14 finished+data_checked, official 55 == net 55 (E-26) -> Final.
    expect(await screen.findByText(en.gameweek.final)).toBeInTheDocument();
    expect(screen.queryByText(en.gameweek.live)).toBeNull();
    expect(calls).toContain('/api/entry/123/event/14/picks/');
    expect(calls).toContain('/api/event/14/live/');
  });

  it('honours ?team= and ?gw= deep links from the Teams rows', async () => {
    const { fetchImpl, calls } = gameweekFetch();
    renderPage({
      locale: 'en',
      fetchImpl,
      initialPath: '/gameweek?team=123&gw=14',
    });
    expect(await screen.findByText(en.gameweek.final)).toBeInTheDocument();
    expect(calls).toContain('/api/entry/123/event/14/picks/');
  });
});

describe('GameweekPage fallbacks and bilingual errors', () => {
  it('bootstrap unavailable: Round state unavailable, selector disabled, no badge, no picks fetch', async () => {
    const { fetchImpl, calls } = gameweekFetch({ bootstrapStatus: 502 });
    renderPage({ locale: 'en', fetchImpl });

    expect(
      await screen.findByText(en.gameweek.roundStateUnavailable),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(en.gameweek.selectGameweek)).toBeDisabled();
    expect(screen.queryByText(en.gameweek.live)).toBeNull();
    expect(screen.queryByText(en.gameweek.final)).toBeNull();
    expect(screen.queryByText(en.gameweek.provisional)).toBeNull();
    expect(
      calls.some((url) => url.includes('/picks/')),
    ).toBe(false);
  });

  it.each(['en', 'ar'] as const)(
    'invalid picks body renders unavailable_source (%s)',
    async (locale) => {
      const { fetchImpl } = gameweekFetch({
        picksBodyOverride: { wrong: true },
      });
      renderPage({ locale, fetchImpl });
      const teamsText = locale === 'ar' ? ar.teams : en.teams;
      expect(
        await screen.findByText(teamsText.states.unavailable_source),
      ).toBeInTheDocument();
      expect(screen.queryByText(messages(locale).gross)).toBeNull();
      expect(screen.queryByText(messages(locale).final)).toBeNull();
    },
  );

  it('history without the selected gameweek: transfer cost unavailable and no Net', async () => {
    const { fetchImpl } = gameweekFetch({ historyGameweeks: [1] });
    renderPage({ locale: 'en', fetchImpl });

    // Gross still renders from picks+live (hand value 59)...
    expect(await screen.findByText(en.gameweek.gross)).toBeInTheDocument();
    // ...but cost/official for GW15 are absent in history: labelled
    // fallbacks, no assumed zero cost, no Net figure.
    expect(
      screen.getByText(en.gameweek.transferCostUnavailable),
    ).toBeInTheDocument();
    expect(screen.queryByText(en.gameweek.net)).toBeNull();
    expect(screen.getByText(en.gameweek.officialUnavailable)).toBeInTheDocument();
    expect(screen.queryByText(en.gameweek.final)).toBeNull();
  });

  it('no saved teams: friendly empty state linking to Teams', async () => {
    const { fetchImpl } = gameweekFetch();
    renderPage({
      locale: 'en',
      fetchImpl,
      repository: new MemoryTeamsRepository(),
    });
    expect(
      await screen.findByText(en.gameweek.noTeamsTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(en.gameweek.noTeamsBody)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: en.nav.teams })).toBeInTheDocument();
  });
});
