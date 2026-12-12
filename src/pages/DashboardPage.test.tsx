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
          <DashboardPage repository={repo} fetchImpl={options.fetchImpl} />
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

function neverFetch(): typeof fetch {
  return vi.fn(async () => {
    throw new Error('dashboard local views must not fetch');
  }) as unknown as typeof fetch;
}

describe('Dashboard unverified fallbacks (overall points + round state)', () => {
  it.each(['en', 'ar'] as const)(
    'shows "Not available yet" with no sum in the DOM and round state unavailable (%s)',
    async (locale) => {
      const db = freshDb(`mzagy-dash-fallback-${locale}`);
      await seedTeam(db, 101, 'Alpha');
      await seedTeam(db, 102, 'Bravo');
      await seedTeam(db, 103, 'Charlie');
      const fetchImpl = neverFetch();
      const { container } = render(
        (() => {
          window.localStorage.setItem('mzagy-locale', locale);
          const repo = mergedRepo(db);
          const ui: ReactElement = (
            <LocaleProvider>
              <QueryClientProvider client={createAppQueryClient()}>
                <MemoryRouter initialEntries={['/']}>
                  <DashboardPage repository={repo} fetchImpl={fetchImpl} />
                </MemoryRouter>
              </QueryClientProvider>
            </LocaleProvider>
          );
          return ui;
        })(),
      );

      const messages = dashboardMessages(locale);
      expect(await screen.findByText(messages.aggregateLabel)).toBeInTheDocument();
      expect(screen.getByText(messages.notAvailableYet)).toBeInTheDocument();
      expect(screen.getByText(messages.roundStateUnavailable)).toBeInTheDocument();
      expect(
        await screen.findByRole('heading', { name: 'Alpha' }),
      ).toBeInTheDocument();
      // No aggregate sum is computed or rendered while the overall
      // points field is unverified: the hand-calculated fixture total
      // for three teams never appears, and per-team rows make no fetch.
      expect(container.textContent).not.toContain('3400');
      expect(fetchImpl).not.toHaveBeenCalled();
      if (locale === 'en') {
        expect(container.textContent).not.toMatch(/\blive\b/i);
      }
    },
  );

  it('contains the exact required English labels', async () => {
    const db = freshDb('mzagy-dash-exact-en');
    await renderDashboard({ db, locale: 'en', fetchImpl: neverFetch() });
    expect(
      await screen.findByText('Aggregate of your local selection. Not an FPL league.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Not available yet')).toBeInTheDocument();
    expect(screen.getByText('Round state unavailable')).toBeInTheDocument();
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
      fetchImpl: neverFetch(),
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
    renderDashboard({ db, locale: 'en', fetchImpl: neverFetch() });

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
      fetchImpl: neverFetch(),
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
    renderDashboard({ db, locale: 'en', fetchImpl: neverFetch() });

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
    const repo = renderDashboard({ db, locale: 'en', fetchImpl: neverFetch() });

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
    renderDashboard({ db, locale: 'en', fetchImpl: neverFetch() });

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

    renderDashboard({ db, locale: 'ar', fetchImpl: neverFetch(), repository: repo });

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
      fetchImpl: neverFetch(),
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
