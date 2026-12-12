import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAppQueryClient } from '../data/queryClient';
import type { MzagyKoraDb, TeamRecord } from '../db/database';
import { MzagyKoraDb as DbClass } from '../db/database';
import type { DashboardRepository } from '../db/dashboardRepository';
import { createDexieGroupsRepository } from '../db/groupsRepository';
import { createDexieTeamsRepository } from '../db/teamsRepository';
import { LocaleProvider } from '../i18n/LocaleProvider';
import { ar, en, type Locale } from '../i18n/translations';
import { DashboardPage, DashboardTeamRows } from './DashboardPage';

const openDbs: MzagyKoraDb[] = [];

function freshDb(name: string): MzagyKoraDb {
  const db = new DbClass(name);
  openDbs.push(db);
  return db;
}

afterEach(async () => {
  while (openDbs.length > 0) {
    const db = openDbs.pop();
    if (db) {
      db.close();
      await db.delete();
    }
  }
});

function mergedRepo(db: MzagyKoraDb): DashboardRepository {
  return { ...createDexieTeamsRepository(db), ...createDexieGroupsRepository(db) };
}

async function seedTeam(
  db: MzagyKoraDb,
  teamId: number,
  nickname: string | null,
): Promise<void> {
  await db.teams.add({
    teamId,
    nickname,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  });
}

function renderDashboard(options: {
  db: MzagyKoraDb;
  locale: Locale;
  initialEntry?: string;
  fetchImpl?: typeof fetch;
  repository?: DashboardRepository;
}): DashboardRepository {
  window.localStorage.setItem('mzagy-locale', options.locale);
  const repo = options.repository ?? mergedRepo(options.db);
  const ui: ReactElement = (
    <LocaleProvider>
      <QueryClientProvider client={createAppQueryClient()}>
        <MemoryRouter initialEntries={[options.initialEntry ?? '/']}>
          <DashboardPage
            repository={repo}
            fetchImpl={options.fetchImpl ?? dashboardFetch().fetchImpl}
          />
        </MemoryRouter>
      </QueryClientProvider>
    </LocaleProvider>
  );
  render(ui);
  return repo;
}

const dashboardMessages = (locale: Locale) =>
  locale === 'ar' ? ar.dashboard : en.dashboard;
const teamsMessages = (locale: Locale) => (locale === 'ar' ? ar : en).teams;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

interface BootstrapEventFixture {
  id: number;
  is_current: boolean;
  is_next: boolean;
  is_previous: boolean;
  finished: boolean;
  data_checked: boolean;
}

function bootstrapEvent(
  overrides: Partial<BootstrapEventFixture> & { id: number },
): BootstrapEventFixture {
  return {
    is_current: false,
    is_next: false,
    is_previous: false,
    finished: false,
    data_checked: false,
    ...overrides,
  };
}

// Mirrors the owner probe-shapes pattern observed 2026-12-12:
// GW1-14 finished+checked (GW14 also previous), GW15 current,
// GW16 next, GW17 released-only.
const OBSERVED_EVENTS: BootstrapEventFixture[] = [
  bootstrapEvent({ id: 1, finished: true, data_checked: true }),
  bootstrapEvent({
    id: 14,
    is_previous: true,
    finished: true,
    data_checked: true,
  }),
  bootstrapEvent({ id: 15, is_current: true }),
  bootstrapEvent({ id: 16, is_next: true }),
  bootstrapEvent({ id: 17 }),
];

type EntryFixture =
  | { kind: 'points'; points: number }
  | { kind: 'missing' }
  | { kind: 'error'; status: number; code: string };

// Routing mock fetch (zero network): entry fetches return the VERIFIED
// summary_overall_points field (plus an official name that must never
// render), bootstrap returns the observed event pattern by default.
function dashboardFetch(
  options: {
    entries?: Record<number, EntryFixture>;
    bootstrapBody?: unknown;
    bootstrapError?: { status: number; code: string };
  } = {},
): { fetchImpl: typeof fetch; calls: string[] } {
  const calls: string[] = [];
  const fetchImpl = vi.fn(async (input: unknown) => {
    const url = String(input);
    calls.push(url);
    const entryMatch = /\/api\/entry\/([0-9]+)\//.exec(url);
    if (entryMatch) {
      const id = Number(entryMatch[1]);
      const fixture = options.entries?.[id];
      if (fixture?.kind === 'error') {
        return jsonResponse({ error: fixture.code }, fixture.status);
      }
      if (fixture?.kind === 'missing') {
        // Body without the verified field: schema must reject it.
        return jsonResponse({ id, name: 'Official Name Must Stay Hidden' });
      }
      return jsonResponse({
        id,
        summary_overall_points: fixture?.points ?? 500,
        summary_overall_rank: 7,
        name: 'Official Name Must Stay Hidden',
      });
    }
    if (url.includes('/api/bootstrap-static/')) {
      if (options.bootstrapError) {
        return jsonResponse(
          { error: options.bootstrapError.code },
          options.bootstrapError.status,
        );
      }
      return jsonResponse(
        options.bootstrapBody ?? { events: OBSERVED_EVENTS },
      );
    }
    return jsonResponse({ error: 'not_found' }, 404);
  }) as unknown as typeof fetch;
  return { fetchImpl, calls };
}

describe('Dashboard verified aggregate (summary_overall_points)', () => {
  it.each(['en', 'ar'] as const)(
    'is partial: 2 of 3 counted, sum shown and labelled partial (%s)',
    async (locale) => {
      const db = freshDb(`mzagy-dash-agg-partial-${locale}`);
      await seedTeam(db, 101, 'Alpha');
      await seedTeam(db, 102, 'Bravo');
      await seedTeam(db, 103, 'Charlie');
      const { fetchImpl, calls } = dashboardFetch({
        entries: {
          101: { kind: 'points', points: 1000 },
          102: { kind: 'points', points: 1200 },
          // Charlie's body lacks summary_overall_points: the schema
          // rejects it, the row shows unavailable_source, and the team
          // counts as missing (not as zero).
          103: { kind: 'missing' },
        },
        bootstrapBody: { events: [bootstrapEvent({ id: 15, is_current: true })] },
      });
      const { container } = render(
        (() => {
          window.localStorage.setItem('mzagy-locale', locale);
          const ui: ReactElement = (
            <LocaleProvider>
              <QueryClientProvider client={createAppQueryClient()}>
                <MemoryRouter initialEntries={['/']}>
                  <DashboardPage
                    repository={mergedRepo(db)}
                    fetchImpl={fetchImpl}
                  />
                </MemoryRouter>
              </QueryClientProvider>
            </LocaleProvider>
          );
          return ui;
        })(),
      );

      const messages = dashboardMessages(locale);
      // Hand calculation: 1000 + 1200 = 2200 over the two present
      // values; counted 2 of 3 -> the sum carries the Partial label.
      expect(await screen.findByText('2200')).toBeInTheDocument();
      const partialText = messages.partialLabel
        .replace('{count}', '2')
        .replace('{total}', '3');
      expect(screen.getByText(partialText)).toBeInTheDocument();
      expect(screen.getByText(messages.aggregateLabel)).toBeInTheDocument();
      // One failing team never hides the others.
      expect(screen.getByRole('heading', { name: 'Alpha' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Bravo' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Charlie' })).toBeInTheDocument();
      expect(
        screen.getByText(teamsMessages(locale).states.unavailable_source),
      ).toBeInTheDocument();
      // Official entry name is still never rendered (M1 regime).
      expect(container.textContent).not.toContain('Official Name');
      expect(calls).toContain('/api/entry/101/');
      expect(calls).toContain('/api/entry/102/');
      expect(calls).toContain('/api/entry/103/');
    },
  );

  it('shows the complete sum with no partial label when all teams count', async () => {
    const db = freshDb('mzagy-dash-agg-complete');
    await seedTeam(db, 101, 'Alpha');
    await seedTeam(db, 102, 'Bravo');
    await seedTeam(db, 103, 'Charlie');
    const { fetchImpl } = dashboardFetch({
      entries: {
        101: { kind: 'points', points: 1000 },
        102: { kind: 'points', points: 1200 },
        103: { kind: 'points', points: 300 },
      },
    });
    renderDashboard({ db, locale: 'en', fetchImpl });

    // Hand calculation: 1000 + 1200 + 300 = 2500 over 3 of 3 counted.
    expect(
      await screen.findByText(
        'Aggregate of your local selection. Not an FPL league.',
      ),
    ).toBeInTheDocument();
    expect(await screen.findByText('2500')).toBeInTheDocument();
    expect(screen.queryByText(/Partial:/)).toBeNull();
    expect(screen.queryByText('Not available yet')).toBeNull();
    // Per-team verified points are shown beside the local nickname.
    expect(screen.getByText('1000')).toBeInTheDocument();
    expect(screen.getByText('1200')).toBeInTheDocument();
    expect(screen.getByText('300')).toBeInTheDocument();
  });

  it.each(['en', 'ar'] as const)(
    'shows "Not available yet" with no sum when counted is zero (%s)',
    async (locale) => {
      const db = freshDb(`mzagy-dash-agg-zero-${locale}`);
      await seedTeam(db, 101, 'Alpha');
      await seedTeam(db, 102, 'Bravo');
      const { fetchImpl } = dashboardFetch({
        entries: {
          101: { kind: 'error', status: 404, code: 'not_found' },
          102: { kind: 'error', status: 404, code: 'not_found' },
        },
        bootstrapBody: { events: OBSERVED_EVENTS },
      });
      const { container } = render(
        (() => {
          window.localStorage.setItem('mzagy-locale', locale);
          const ui: ReactElement = (
            <LocaleProvider>
              <QueryClientProvider client={createAppQueryClient()}>
                <MemoryRouter initialEntries={['/']}>
                  <DashboardPage
                    repository={mergedRepo(db)}
                    fetchImpl={fetchImpl}
                  />
                </MemoryRouter>
              </QueryClientProvider>
            </LocaleProvider>
          );
          return ui;
        })(),
      );

      const messages = dashboardMessages(locale);
      expect(await screen.findByText(messages.notAvailableYet)).toBeInTheDocument();
      expect(
        await screen.findByRole('heading', { name: 'Alpha' }),
      ).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Bravo' })).toBeInTheDocument();
      // Both rows carry the M1 not_found state; no sum exists in the DOM.
      expect(
        screen.getAllByText(teamsMessages(locale).states.not_found),
      ).toHaveLength(2);
      expect(container.textContent).not.toContain('2200');
      expect(container.textContent).not.toContain('1000');
    },
  );

  it('retries only the failing team and then completes the aggregate', async () => {
    const db = freshDb('mzagy-dash-agg-retry');
    await seedTeam(db, 101, 'Alpha');
    await seedTeam(db, 102, 'Bravo');
    let bravoAttempts = 0;
    const fetchImpl = vi.fn(async (input: unknown) => {
      const url = String(input);
      if (url.includes('/api/bootstrap-static/')) {
        return jsonResponse({ events: OBSERVED_EVENTS });
      }
      if (url.includes('/api/entry/102/')) {
        bravoAttempts += 1;
        return bravoAttempts === 1
          ? jsonResponse({ error: 'rate_limited' }, 429)
          : jsonResponse({ id: 102, summary_overall_points: 1200 });
      }
      if (url.includes('/api/entry/101/')) {
        return jsonResponse({ id: 101, summary_overall_points: 1000 });
      }
      return jsonResponse({ error: 'not_found' }, 404);
    }) as unknown as typeof fetch;
    const user = userEvent.setup();
    renderDashboard({ db, locale: 'en', fetchImpl });

    // Hand calculation while Bravo is missing: 1000 over 1 of 2 (partial).
    // ('1000' appears twice in this state: Alpha's row points and the
    // partial aggregate sum, so key the wait on the unique label.)
    expect(await screen.findByText('Partial: 1 of 2 teams')).toBeInTheDocument();
    expect(screen.getAllByText('1000').length).toBeGreaterThanOrEqual(2);
    expect(
      await screen.findByText(en.teams.states.rate_limited),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: en.teams.retry }));

    // After retry: 1000 + 1200 = 2200 over 2 of 2 (complete).
    expect(await screen.findByText('2200')).toBeInTheDocument();
    await vi.waitFor(() => {
      expect(screen.queryByText(/Partial:/)).toBeNull();
    });
    expect(bravoAttempts).toBe(2);
  });
});

describe('Dashboard round state from verified bootstrap events', () => {
  it('shows Live for the observed pattern (GW15 is_current)', async () => {
    const db = freshDb('mzagy-dash-round-live');
    const { fetchImpl } = dashboardFetch({
      bootstrapBody: { events: OBSERVED_EVENTS },
    });
    renderDashboard({ db, locale: 'en', fetchImpl });

    expect(await screen.findByText(en.dashboard.roundStates.live)).toBeInTheDocument();
    expect(screen.queryByText(en.dashboard.roundStateUnavailable)).toBeNull();
  });

  it.each([
    [
      'upcoming',
      [
        bootstrapEvent({ id: 14, finished: true, data_checked: true }),
        bootstrapEvent({ id: 15, is_next: true }),
      ],
    ],
    [
      'finished',
      [bootstrapEvent({ id: 15, is_current: true, finished: true, data_checked: true })],
    ],
    [
      'finished_points_pending',
      [bootstrapEvent({ id: 15, is_current: true, finished: true })],
    ],
  ] as const)('shows %s from its fixture flags', async (state, events) => {
    const db = freshDb(`mzagy-dash-round-${state}`);
    const { fetchImpl } = dashboardFetch({ bootstrapBody: { events } });
    renderDashboard({ db, locale: 'en', fetchImpl });

    expect(
      await screen.findByText(en.dashboard.roundStates[state]),
    ).toBeInTheDocument();
  });

  it('shows unavailable and never "live" when bootstrap fails', async () => {
    const db = freshDb('mzagy-dash-round-error');
    await seedTeam(db, 101, 'Alpha');
    const { fetchImpl } = dashboardFetch({
      bootstrapError: { status: 502, code: 'unavailable_source' },
    });
    const { container } = render(
      (() => {
        window.localStorage.setItem('mzagy-locale', 'en');
        const ui: ReactElement = (
          <LocaleProvider>
            <QueryClientProvider client={createAppQueryClient()}>
              <MemoryRouter initialEntries={['/']}>
                <DashboardPage repository={mergedRepo(db)} fetchImpl={fetchImpl} />
              </MemoryRouter>
            </QueryClientProvider>
          </LocaleProvider>
        );
        return ui;
      })(),
    );

    expect(
      await screen.findByText(en.dashboard.roundStateUnavailable),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'Alpha' }),
    ).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/\blive\b/i);
  });

  it('shows unavailable when bootstrap events lack verified flags', async () => {
    const db = freshDb('mzagy-dash-round-missing-flags');
    const { fetchImpl } = dashboardFetch({
      // is_current present but the other verified booleans absent: the
      // schema rejects the body, so no live label may be derived.
      bootstrapBody: { events: [{ id: 15, is_current: true }] },
    });
    const { container } = render(
      (() => {
        window.localStorage.setItem('mzagy-locale', 'en');
        const ui: ReactElement = (
          <LocaleProvider>
            <QueryClientProvider client={createAppQueryClient()}>
              <MemoryRouter initialEntries={['/']}>
                <DashboardPage repository={mergedRepo(db)} fetchImpl={fetchImpl} />
              </MemoryRouter>
            </QueryClientProvider>
          </LocaleProvider>
        );
        return ui;
      })(),
    );

    expect(
      await screen.findByText(en.dashboard.roundStateUnavailable),
    ).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/\blive\b/i);
  });
});

describe('Dashboard filter via URL search params', () => {
  it('filters by one group from ?group=<id> and updates rows when changed', async () => {
    const db = freshDb('mzagy-dash-filter');
    await seedTeam(db, 101, 'Alpha');
    await seedTeam(db, 102, 'Bravo');
    const repo = mergedRepo(db);
    const group = await repo.createGroup('Friends');
    await repo.assignTeamToGroup(group.id as number, 101);

    renderDashboard({
      db,
      locale: 'en',
      initialEntry: `/?group=${group.id as number}`,
      
      repository: repo,
    });

    expect(
      await screen.findByRole('heading', { name: 'Alpha' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Bravo' })).toBeNull();

    const select = screen.getByLabelText('Show teams');
    expect(select).toHaveValue(String(group.id as number));

    const user = userEvent.setup();
    await user.selectOptions(select, 'all');
    expect(
      await screen.findByRole('heading', { name: 'Bravo' }),
    ).toBeInTheDocument();
    expect(select).toHaveValue('all');

    await user.selectOptions(select, String(group.id as number));
    expect(
      await screen.findByRole('heading', { name: 'Alpha' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Bravo' })).toBeNull();
  });

  it('shows friendly empty states with no teams and no groups', async () => {
    const db = freshDb('mzagy-dash-empty');
    renderDashboard({ db, locale: 'en',  });

    expect(
      await screen.findByText(en.dashboard.emptySelectionTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(en.dashboard.groups.noGroupsTitle)).toBeInTheDocument();
    expect(screen.getByText(en.dashboard.groups.noGroupsBody)).toBeInTheDocument();
  });

  it('shows the group empty state when the selected group has no teams', async () => {
    const db = freshDb('mzagy-dash-group-empty');
    await seedTeam(db, 101, 'Alpha');
    const repo = mergedRepo(db);
    const group = await repo.createGroup('Empty Group');

    renderDashboard({
      db,
      locale: 'en',
      initialEntry: `/?group=${group.id as number}`,
      
      repository: repo,
    });

    expect(
      await screen.findByText(en.dashboard.emptySelectionTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(en.dashboard.groups.emptyGroupBody)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Alpha' })).toBeNull();
  });
});

describe('Dashboard keyboard operation', () => {
  it('tabs to the filter select and submits the group form from the keyboard', async () => {
    const db = freshDb('mzagy-dash-keyboard');
    const user = userEvent.setup();
    renderDashboard({ db, locale: 'en',  });

    const select = await screen.findByLabelText('Show teams');
    await user.tab();
    expect(document.activeElement).toBe(select);

    const nameInput = screen.getByLabelText('Group name');
    await user.tab();
    expect(document.activeElement).toBe(nameInput);

    await user.type(nameInput, 'Keyboard Group');
    await user.keyboard('{Enter}');

    expect(
      await screen.findByRole('heading', { name: 'Keyboard Group' }),
    ).toBeInTheDocument();
  });
});

describe('Groups UI on the dashboard', () => {
  it('creates, duplicates, renames, assigns and deletes groups with local-only effects', async () => {
    const db = freshDb('mzagy-dash-groups-crud');
    await seedTeam(db, 101, 'Alpha');
    const user = userEvent.setup();
    const repo = renderDashboard({ db, locale: 'en',  });

    const nameInput = await screen.findByLabelText('Group name');
    await user.type(nameInput, '  Friends  ');
    await user.click(screen.getByRole('button', { name: 'Create group' }));

    const heading = await screen.findByRole('heading', { name: 'Friends' });
    expect(heading).toBeInTheDocument();
    // Every group card carries the exact local-group label.
    const card = heading.closest('li');
    expect(card?.textContent).toContain('Local group. Not an FPL league.');
    expect(screen.getAllByText('Local group. Not an FPL league.').length).toBeGreaterThanOrEqual(1);

    // Duplicate after trim/case is an announced error, not a silent merge.
    await user.type(nameInput, 'friends');
    await user.click(screen.getByRole('button', { name: 'Create group' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(en.dashboard.groups.errors.duplicate);
    expect(await repo.listGroups()).toHaveLength(1);

    // Rename with the same validation.
    const groupId = (await repo.listGroups())[0]?.id as number;
    await user.click(screen.getByRole('button', { name: 'Rename' }));
    const renameInput = screen.getByLabelText('New group name');
    await user.clear(renameInput);
    await user.type(renameInput, 'Best Friends');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(
      await screen.findByRole('heading', { name: 'Best Friends' }),
    ).toBeInTheDocument();

    // Assign the team locally via its checkbox.
    await user.click(screen.getByLabelText(/Alpha/));
    expect(
      await screen.findByText(en.dashboard.groups.teamsCountLabel.replace('{count}', '1')),
    ).toBeInTheDocument();
    expect(await repo.listTeamIdsInGroup(groupId)).toEqual([101]);

    // Unassign again.
    await user.click(screen.getByLabelText(/Alpha/));
    expect(
      await screen.findByText(en.dashboard.groups.teamsCountLabel.replace('{count}', '0')),
    ).toBeInTheDocument();

    // Delete: confirmation says the teams stay in the app.
    await user.click(screen.getByRole('button', { name: 'Delete group' }));
    expect(
      screen.getByText(/teams stay in the app/),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Delete group' }));

    await vi.waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Best Friends' })).toBeNull();
    });
    expect(await repo.listGroups()).toEqual([]);
    // The team itself was never deleted.
    expect((await repo.listTeams()).map((team) => team.teamId)).toEqual([101]);
    expect(await screen.findByText('Alpha')).toBeInTheDocument();
  });

  it('rejects a 41-character group name in the UI with an announced error', async () => {
    const db = freshDb('mzagy-dash-groups-long');
    const user = userEvent.setup();
    renderDashboard({ db, locale: 'en',  });

    const nameInput = await screen.findByLabelText('Group name');
    await user.type(nameInput, 'x'.repeat(41));
    await user.click(screen.getByRole('button', { name: 'Create group' }));

    expect(
      await screen.findByText(en.dashboard.groups.errors.too_long),
    ).toBeInTheDocument();
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('labels every group card in Arabic too', async () => {
    const db = freshDb('mzagy-dash-groups-ar');
    const repo = mergedRepo(db);
    await repo.createGroup('أصدقاء');
    await repo.createGroup('عائلة');

    renderDashboard({ db, locale: 'ar',  repository: repo });

    expect(
      await screen.findByRole('heading', { name: 'أصدقاء' }),
    ).toBeInTheDocument();
    const labels = screen.getAllByText(ar.dashboard.groups.localLabel);
    // At least one per group card (plus the section note).
    expect(labels.length).toBeGreaterThanOrEqual(2);
    expect(
      screen.getByText(ar.dashboard.aggregateLabel),
    ).toBeInTheDocument();
  });
});

describe('Dashboard per-team row states (M1 states reused)', () => {
  const makeTeam = (teamId: number, nickname: string): TeamRecord => ({
    teamId,
    nickname,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  });

  it.each(['ar', 'en'] as const)(
    'one failing team never hides the others (%s)',
    async (locale) => {
      for (const code of [
        'not_found',
        'private_or_unavailable',
        'rate_limited',
        'unavailable_source',
      ] as const) {
        cleanup();
        window.localStorage.setItem('mzagy-locale', locale);
        render(
          <LocaleProvider>
            <DashboardTeamRows
              rows={[
                { kind: 'ready', team: makeTeam(101, 'Alpha') },
                { kind: 'proxy_error', team: makeTeam(102, 'Bravo'), code },
                { kind: 'ready', team: makeTeam(103, 'Charlie') },
              ]}
            />
          </LocaleProvider>,
        );

        expect(screen.getByText('Alpha'), `${locale}:${code}`).toBeInTheDocument();
        expect(screen.getByText('Charlie'), `${locale}:${code}`).toBeInTheDocument();
        expect(
          screen.getByText(teamsMessages(locale).states[code]),
          `${locale}:${code}`,
        ).toBeInTheDocument();
        const alerts = screen.getAllByRole('alert');
        expect(alerts).toHaveLength(1);
        expect(within(alerts[0] as HTMLElement).getByText(
          teamsMessages(locale).states[code],
        )).toBeInTheDocument();
      }
    },
  );

  it.each(['ar', 'en'] as const)('renders loading and local error rows (%s)', async (locale) => {
    cleanup();
    window.localStorage.setItem('mzagy-locale', locale);
    render(
      <LocaleProvider>
        <DashboardTeamRows
          rows={[
            { kind: 'loading', team: makeTeam(101, 'Alpha') },
            { kind: 'error', team: makeTeam(102, 'Bravo') },
          ]}
        />
      </LocaleProvider>,
    );

    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByText(teamsMessages(locale).states.loading)).toBeInTheDocument();
    expect(screen.getByText(teamsMessages(locale).states.error)).toBeInTheDocument();
    expect(screen.getByText('Alpha')).toBeInTheDocument();
    expect(screen.getByText('Bravo')).toBeInTheDocument();
  });
});

describe('Dashboard local load error', () => {
  it('shows the error state with retry and recovers', async () => {
    const db = freshDb('mzagy-dash-load-error');
    const realRepo = mergedRepo(db);
    let failTeams = true;
    const repository: DashboardRepository = {
      ...realRepo,
      listTeams: async () => {
        if (failTeams) throw new Error('idb down');
        return realRepo.listTeams();
      },
    };
    const user = userEvent.setup();
    renderDashboard({
      db,
      locale: 'en',
      
      repository,
    });

    expect(
      await screen.findByText(en.teams.states.error),
    ).toBeInTheDocument();
    failTeams = false;
    await user.click(screen.getByRole('button', { name: en.teams.retry }));
    expect(
      await screen.findByText(en.dashboard.emptySelectionTitle),
    ).toBeInTheDocument();
  });
});

describe('REQ-049 wording on new dashboard strings', () => {
  it('contains no account/login/password wording in any new English string', () => {
    const collect = (value: unknown): string[] =>
      typeof value === 'string'
        ? [value]
        : value !== null && typeof value === 'object'
          ? Object.values(value).flatMap(collect)
          : [];
    for (const locale of ['en', 'ar'] as const) {
      const messages = locale === 'en' ? en.dashboard : ar.dashboard;
      for (const text of collect(messages)) {
        expect(text, `${locale}:${text}`).not.toMatch(/\b(account|login|password)\b/i);
      }
    }
  });
});
