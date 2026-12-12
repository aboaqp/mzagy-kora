import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAppQueryClient } from '../data/queryClient';
import { MzagyKoraDb, type TeamRecord } from '../db/database';
import {
  createDexieDraftsRepository,
  type DraftsRepository,
} from '../db/draftsRepository';
import type { TeamsRepository } from '../db/teamsRepository';
import { LocaleProvider } from '../i18n/LocaleProvider';
import { ar, en, type Locale } from '../i18n/translations';
import { PlannerPage } from './PlannerPage';

// TEST FIXTURE. Not 2026/27 values. Mocked bootstrap/history/
// transfers/picks only; zero network. Fixture design:
// - Events: GW1-3 finished+data_checked, GW4 is_current, GW5
//   is_next (so the default FPL target gameweek is 5).
// - Players: ids 1..40, element_type cycles 1..4 (GK/DEF/MID/FWD
//   singular names), teams cycle 1..10, now_cost 50+id.
// - FPL baseline flow for GW5: no Free Hit chips in history, so
//   G' = 4; picks GW4 squad is ids 1..15 in positions 1..15 with
//   captain 11 and vice 10; transfers list is empty.
// - Manual flow: pick ids 1..15 from the picker (the first 15
//   rows in position order are ids 1,5,9,... by the strict parser
//   sort — tests pick by accessible name, order does not matter).

const openDbs: MzagyKoraDb[] = [];

function freshDb(name: string): MzagyKoraDb {
  const db = new MzagyKoraDb(name);
  openDbs.push(db);
  return db;
}

afterEach(async () => {
  cleanup();
  while (openDbs.length > 0) {
    const db = openDbs.pop();
    if (db) {
      db.close();
      await db.delete();
    }
  }
});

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

function seededTeamsRepository(): MemoryTeamsRepository {
  const repository = new MemoryTeamsRepository();
  repository.records.set(123, {
    teamId: 123,
    nickname: 'Alpha Team',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  });
  return repository;
}

function bootstrapEvent(overrides: Record<string, unknown>): Record<string, unknown> {
  return {
    is_current: false,
    is_next: false,
    is_previous: false,
    finished: false,
    data_checked: false,
    ...overrides,
  };
}

function fixtureElements(): Record<string, unknown>[] {
  return Array.from({ length: 40 }, (_unused, index) => {
    const id = index + 1;
    return {
      id,
      element_type: (id % 4) + 1,
      team: (id % 10) + 1,
      now_cost: 50 + id,
      web_name: `Player${id}`,
    };
  });
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

interface FetchLog {
  urls: string[];
  methods: string[];
}

function plannerFetch(options: { transfersStatus?: number } = {}): {
  fetchImpl: typeof fetch;
  log: FetchLog;
} {
  const log: FetchLog = { urls: [], methods: [] };
  const fetchImpl = vi.fn(async (input: unknown, init?: RequestInit) => {
    const url = String(input);
    log.urls.push(url);
    log.methods.push(init?.method ?? 'GET');
    if (url.includes('/api/bootstrap-static/')) {
      return jsonResponse({
        events: [
          bootstrapEvent({ id: 1, finished: true, data_checked: true }),
          bootstrapEvent({ id: 2, finished: true, data_checked: true }),
          bootstrapEvent({ id: 3, finished: true, data_checked: true }),
          bootstrapEvent({ id: 4, is_current: true }),
          bootstrapEvent({ id: 5, is_next: true }),
        ],
        elements: fixtureElements(),
        element_types: [
          { id: 1, singular_name: 'Goalkeeper' },
          { id: 2, singular_name: 'Defender' },
          { id: 3, singular_name: 'Midfielder' },
          { id: 4, singular_name: 'Forward' },
        ],
        game_settings: {},
      });
    }
    if (url.includes('/history/')) {
      return jsonResponse({
        current: [1, 2, 3].map((event) => ({
          event,
          points: 10,
          total_points: 10,
          event_transfers_cost: 0,
        })),
        past: [],
        chips: [],
      });
    }
    if (url.includes('/transfers/')) {
      if (options.transfersStatus && options.transfersStatus !== 200) {
        return jsonResponse({ error: 'unavailable_source' }, options.transfersStatus);
      }
      return jsonResponse([]);
    }
    if (url.includes('/picks/')) {
      const gameweek = Number(/event\/([0-9]+)\/picks/.exec(url)?.[1] ?? 4);
      return jsonResponse({
        active_chip: null,
        automatic_subs: [],
        entry_history: {
          event: gameweek,
          total_points: 10,
          event_transfers_cost: 0,
        },
        picks: Array.from({ length: 15 }, (_unused, index) => {
          const id = index + 1;
          return {
            element: id,
            element_type: (id % 4) + 1,
            position: id,
            is_captain: id === 11,
            is_vice_captain: id === 10,
            multiplier: 1,
          };
        }),
      });
    }
    return jsonResponse({ error: 'not_found' }, 404);
  }) as unknown as typeof fetch;
  return { fetchImpl, log };
}

function renderPlanner(options: {
  locale: Locale;
  fetchImpl: typeof fetch;
  draftsRepository: DraftsRepository;
  teamsRepository?: MemoryTeamsRepository;
}): void {
  window.localStorage.setItem('mzagy-locale', options.locale);
  const ui: ReactElement = (
    <LocaleProvider>
      <QueryClientProvider client={createAppQueryClient()}>
        <MemoryRouter initialEntries={['/planner']}>
          <PlannerPage
            teamsRepository={options.teamsRepository ?? seededTeamsRepository()}
            draftsRepository={options.draftsRepository}
            fetchImpl={options.fetchImpl}
          />
        </MemoryRouter>
      </QueryClientProvider>
    </LocaleProvider>
  );
  render(ui);
}

const messages = (locale: Locale) => (locale === 'ar' ? ar : en).planner;

describe('PlannerPage labels and chrome', () => {
  it.each(['en', 'ar'] as const)(
    'shows the exact local-draft label (%s) and no write control',
    async (locale) => {
      const db = freshDb(`mzagy-kora-planner-labels-${locale}`);
      const { fetchImpl, log } = plannerFetch();
      renderPlanner({
        locale,
        fetchImpl,
        draftsRepository: createDexieDraftsRepository(db),
      });

      expect(
        await screen.findByText(messages(locale).localDraftLabel),
      ).toBeInTheDocument();

      const buttons = screen.getAllByRole('button');
      for (const button of buttons) {
        expect(button.textContent ?? '').not.toMatch(
          /submit|confirm transfer|send to/i,
        );
      }
      // Every request the page made went through GET proxy paths.
      expect(log.methods.length).toBeGreaterThan(0);
      expect(log.methods.every((method) => method === 'GET')).toBe(true);
      expect(log.urls.every((url) => url.startsWith('/api/'))).toBe(true);
    },
  );

  it('touch targets are at least 44px on the create controls', async () => {
    const db = freshDb('mzagy-kora-planner-touch');
    const { fetchImpl } = plannerFetch();
    renderPlanner({
      locale: 'en',
      fetchImpl,
      draftsRepository: createDexieDraftsRepository(db),
    });
    const nameInput = await screen.findByLabelText(en.planner.nameLabel);
    expect(nameInput).toHaveClass('min-h-11');
    expect(screen.getByRole('button', { name: en.planner.createButton })).toHaveClass(
      'min-h-11',
    );
  });
});

describe('PlannerPage manual baseline flow', () => {
  it('creates a manual draft, shows exact labels, checks list, no Ready, and delete removes only the draft', async () => {
    const user = userEvent.setup();
    const db = freshDb('mzagy-kora-planner-manual');
    const draftsRepository = createDexieDraftsRepository(db);
    const teamsRepository = seededTeamsRepository();
    const { fetchImpl } = plannerFetch();
    renderPlanner({
      locale: 'en',
      fetchImpl,
      draftsRepository,
      teamsRepository,
    });

    await user.selectOptions(
      await screen.findByLabelText(en.planner.baselineKindLabel),
      'manual',
    );
    expect(screen.getByText(en.planner.manualBaselineLabel)).toBeInTheDocument();
    expect(screen.getByText(en.planner.manualPickHint)).toBeInTheDocument();

    await user.type(screen.getByLabelText(en.planner.nameLabel), 'Manual plan');
    // Pick the first 15 picker rows by accessible name.
    for (let id = 1; id <= 15; id += 1) {
      const button = await screen.findByRole('button', {
        name: `Pick Player${id}`,
      });
      await user.click(button);
    }
    expect(
      screen.getByText(
        en.planner.manualSelectedCount.replace('{count}', '15'),
      ),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: en.planner.createButton }));

    // Editor opens with both exact labels.
    expect(
      await screen.findByRole('heading', { name: 'Manual plan' }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(en.planner.manualBaselineLabel).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText(en.planner.localDraftLabel)).toBeInTheDocument();

    // Stored draft is kind manual.
    const stored = await draftsRepository.listDrafts();
    expect(stored).toHaveLength(1);
    expect(stored[0]?.baseline.kind).toBe('manual');

    // Checks list renders with statuses, provenance and no Ready:
    // the UI supplies no bank/purchase basis, so budget is honestly
    // not_checked and Ready must not appear (not_checked is not pass).
    const checksSection = screen
      .getByText(en.planner.checksTitle)
      .closest('section') as HTMLElement;
    expect(within(checksSection).getByText(/budget\.initial/)).toBeInTheDocument();
    expect(
      within(checksSection).getAllByText(en.planner.notCheckedLabel).length,
    ).toBeGreaterThan(0);
    expect(checksSection.textContent).toContain('SHA-256');
    expect(screen.queryByText(en.planner.readyLabel)).toBeNull();

    // Delete flow: draft only; the seeded team repository is untouched.
    await user.click(screen.getByRole('button', { name: en.planner.deleteButton }));
    expect(screen.getByText(en.planner.deleteConfirmTitle)).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: en.planner.deleteConfirmButton }),
    );
    expect(await screen.findByText(en.planner.noDraftsTitle)).toBeInTheDocument();
    expect(await draftsRepository.listDrafts()).toEqual([]);
    expect(await teamsRepository.listTeams()).toHaveLength(1);
  });
});

describe('PlannerPage FPL baseline flow', () => {
  it('creates an FPL draft from history+transfers+picks with target defaulting to the next gameweek', async () => {
    const user = userEvent.setup();
    const db = freshDb('mzagy-kora-planner-fpl');
    const draftsRepository = createDexieDraftsRepository(db);
    const { fetchImpl, log } = plannerFetch();
    renderPlanner({
      locale: 'en',
      fetchImpl,
      draftsRepository,
    });

    await user.type(
      await screen.findByLabelText(en.planner.nameLabel),
      'FPL plan',
    );
    await user.click(screen.getByRole('button', { name: en.planner.createButton }));

    expect(
      await screen.findByRole('heading', { name: 'FPL plan' }),
    ).toBeInTheDocument();
    // Default target is GW5 (is_next); source is GW4.
    expect(document.body.textContent).toContain(
      en.planner.baselineTarget.replace('{gameweek}', '5'),
    );
    expect(document.body.textContent).toContain(
      en.planner.baselineSource.replace('{gameweek}', '4'),
    );
    expect(log.urls).toContain('/api/entry/123/history/');
    expect(log.urls).toContain('/api/entry/123/transfers/');
    expect(log.urls).toContain('/api/entry/123/event/4/picks/');

    const stored = await draftsRepository.listDrafts();
    expect(stored[0]?.baseline.kind).toBe('fpl');
    // No manual label on an FPL baseline screen.
    expect(screen.queryByText(en.planner.manualBaselineLabel)).toBeNull();
  });

  it('when transfers are unavailable, no FPL draft is created and manual fallback remains', async () => {
    const user = userEvent.setup();
    const db = freshDb('mzagy-kora-planner-fpl-fail');
    const draftsRepository = createDexieDraftsRepository(db);
    const { fetchImpl } = plannerFetch({ transfersStatus: 502 });
    renderPlanner({
      locale: 'en',
      fetchImpl,
      draftsRepository,
    });

    await user.type(
      await screen.findByLabelText(en.planner.nameLabel),
      'FPL plan',
    );
    await user.click(screen.getByRole('button', { name: en.planner.createButton }));

    expect(
      await screen.findByText(en.planner.baselineLoadFailed),
    ).toBeInTheDocument();
    expect(await draftsRepository.listDrafts()).toEqual([]);
    // Manual fallback is still offered.
    await user.selectOptions(
      screen.getByLabelText(en.planner.baselineKindLabel),
      'manual',
    );
    expect(screen.getByText(en.planner.manualBaselineLabel)).toBeInTheDocument();
  });
});
