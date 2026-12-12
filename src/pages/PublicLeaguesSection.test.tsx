import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAppQueryClient } from '../data/queryClient';
import type { MzagyKoraDb } from '../db/database';
import { MzagyKoraDb as DbClass } from '../db/database';
import {
  createDexieGroupsRepository,
  type GroupsAndPublicLeaguesRepository,
} from '../db/groupsRepository';
import { LocaleProvider } from '../i18n/LocaleProvider';
import { ar, en, type Locale } from '../i18n/translations';
import { PublicLeaguesSection } from './PublicLeaguesSection';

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

function standingsBody(page: number, hasNext: boolean, teamName?: string) {
  return {
    last_updated_data: '2026-12-12T00:00:00Z',
    league: {
      admin_entry: null,
      closed: false,
      code_privacy: 'p',
      created: '2026-01-01T00:00:00Z',
      cup_league: null,
      has_cup: false,
      id: 83,
      league_type: 'x',
      max_entries: null,
      name: 'Test League',
      rank: null,
      scoring: 'classic',
      start_event: 1,
    },
    new_entries: { has_next: false, page: 1, results: [] },
    standings: {
      has_next: hasNext,
      page,
      results: [
        {
          club_badge_src: 'https://example.invalid/badge.png',
          entry: 11,
          entry_name: teamName ?? 'Team Eleven',
          event_total: 55,
          last_rank: 2,
          player_name: 'Manager Eleven',
          rank: 1,
          rank_sort: 1,
          total: 550,
        },
        {
          club_badge_src: null,
          entry: 12,
          entry_name: 'Team Twelve',
          event_total: 44,
          last_rank: 1,
          player_name: 'Manager Twelve',
          rank: 2,
          rank_sort: 2,
          total: 540,
        },
      ],
    },
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function pagingFetch(
  hasNextForPage: (page: number) => boolean,
): typeof fetch {
  return vi.fn(async (input: unknown) => {
    const url = String(input);
    const match = /page_standings=([0-9]+)/.exec(url);
    const page = match ? Number(match[1]) : 1;
    return jsonResponse(standingsBody(page, hasNextForPage(page), `Page ${page} Team`));
  }) as unknown as typeof fetch;
}

function renderSection(options: {
  db: MzagyKoraDb;
  locale: Locale;
  fetchImpl?: typeof fetch;
  enabled?: boolean;
  repository?: GroupsAndPublicLeaguesRepository;
}) {
  window.localStorage.setItem('mzagy-locale', options.locale);
  const repository = options.repository ?? createDexieGroupsRepository(options.db);
  const ui: ReactElement = (
    <LocaleProvider>
      <QueryClientProvider client={createAppQueryClient()}>
        <PublicLeaguesSection
          repository={repository}
          fetchImpl={options.fetchImpl}
          enabled={options.enabled}
        />
      </QueryClientProvider>
    </LocaleProvider>
  );
  const result = render(ui);
  return { repository, ...result };
}

describe('PublicLeaguesSection verified flag', () => {
  it('renders nothing at all when the verified flag is off', async () => {
    const db = freshDb('mzagy-leagues-off');
    const { container } = renderSection({ db, locale: 'en', enabled: false });

    expect(screen.queryByText('Public FPL league (official)')).toBeNull();
    expect(screen.queryByLabelText('League ID')).toBeNull();
    expect(container.textContent?.trim()).toBe('');
  });
});

describe('PublicLeaguesSection add and standings', () => {
  it('adds a league by ID, caches its name, shows standings and renders no badge images', async () => {
    const db = freshDb('mzagy-leagues-add');
    const fetchImpl = vi.fn(async () =>
      jsonResponse(standingsBody(1, true)),
    ) as unknown as typeof fetch;
    const user = userEvent.setup();
    const { container, repository } = renderSection({ db, locale: 'en', fetchImpl });

    expect(
      await screen.findByText('Public FPL league (official)'),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText('League ID'), '83');
    await user.click(screen.getByRole('button', { name: 'Add league' }));

    expect(await screen.findByText('Team Eleven')).toBeInTheDocument();
    expect(screen.getByText('Team Twelve')).toBeInTheDocument();
    expect(screen.getByText('Manager Eleven')).toBeInTheDocument();
    expect(fetchImpl).toHaveBeenCalledWith(
      '/api/leagues-classic/83/standings/?page_standings=1',
      expect.objectContaining({ method: 'GET' }),
    );
    // club_badge_src is tolerated by the schema but never rendered.
    expect(container.querySelectorAll('img')).toHaveLength(0);

    await vi.waitFor(async () => {
      expect((await repository.getPublicLeague(83))?.name).toBe('Test League');
    });

    // Page 1: previous disabled, next enabled (has_next true, below cap).
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next page' })).toBeEnabled();
    expect(screen.getByText(/Page/)).toBeInTheDocument();
  });

  it('rejects duplicate league IDs locally without another fetch', async () => {
    const db = freshDb('mzagy-leagues-duplicate');
    const fetchImpl = vi.fn(async () =>
      jsonResponse(standingsBody(1, false)),
    ) as unknown as typeof fetch;
    const user = userEvent.setup();
    const { repository } = renderSection({ db, locale: 'en', fetchImpl });
    await repository.savePublicLeague(83, 'Test League');

    await user.type(screen.getByLabelText('League ID'), '83');
    await user.click(screen.getByRole('button', { name: 'Add league' }));

    expect(
      await screen.findByText(en.dashboard.leagues.errors.duplicate),
    ).toBeInTheDocument();
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it.each(['en', 'ar'] as const)(
    'shows parse and proxy errors in both languages (%s)',
    async (locale) => {
      const db = freshDb(`mzagy-leagues-errors-${locale}`);
      const messages = locale === 'ar' ? ar : en;
      const fetchImpl = vi.fn(async () =>
        jsonResponse({ error: 'not_found' }, 404),
      ) as unknown as typeof fetch;
      const user = userEvent.setup();
      renderSection({ db, locale, fetchImpl });

      const input = await screen.findByLabelText(
        messages.dashboard.leagues.leagueIdLabel,
      );
      await user.type(input, '8.3');
      await user.click(
        screen.getByRole('button', {
          name: messages.dashboard.leagues.addButton,
        }),
      );
      expect(
        await screen.findByText(messages.dashboard.leagues.errors.not_integer),
      ).toBeInTheDocument();
      expect(fetchImpl).not.toHaveBeenCalled();

      await user.clear(input);
      await user.type(input, '83');
      await user.click(
        screen.getByRole('button', {
          name: messages.dashboard.leagues.addButton,
        }),
      );
      expect(
        await screen.findByText(messages.teams.states.not_found),
      ).toBeInTheDocument();
    },
  );
});

describe('PublicLeaguesSection paging', () => {
  it('pages by has_next with keyboard-operable controls and stops at has_next=false', async () => {
    const db = freshDb('mzagy-leagues-paging');
    const fetchImpl = pagingFetch((page) => page < 3);
    const user = userEvent.setup();
    const repository = createDexieGroupsRepository(db);
    await repository.savePublicLeague(83, 'Test League');
    renderSection({ db, locale: 'en', fetchImpl, repository });

    await user.click(
      await screen.findByRole('button', { name: 'View league 83' }),
    );
    expect(await screen.findByText('Page 1 Team')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled();

    // Keyboard: focus the Next button and activate with Enter.
    const nextButton = screen.getByRole('button', { name: 'Next page' });
    nextButton.focus();
    expect(document.activeElement).toBe(nextButton);
    await user.keyboard('{Enter}');
    expect(await screen.findByText('Page 2 Team')).toBeInTheDocument();
    expect(screen.queryByText('Page 1 Team')).toBeNull();
    expect(fetchImpl).toHaveBeenCalledWith(
      '/api/leagues-classic/83/standings/?page_standings=2',
      expect.objectContaining({ method: 'GET' }),
    );
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: 'Next page' }));
    expect(await screen.findByText('Page 3 Team')).toBeInTheDocument();
    // has_next=false on page 3 disables Next (never total_pages).
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Previous page' }));
    expect(await screen.findByText('Page 2 Team')).toBeInTheDocument();
  });

  it('disables Next at the D-34 cap of page 5 even when has_next is true', async () => {
    const db = freshDb('mzagy-leagues-cap5');
    const fetchImpl = pagingFetch(() => true);
    const user = userEvent.setup();
    const repository = createDexieGroupsRepository(db);
    await repository.savePublicLeague(83, 'Test League');
    renderSection({ db, locale: 'en', fetchImpl, repository });

    await user.click(
      await screen.findByRole('button', { name: 'View league 83' }),
    );
    expect(await screen.findByText('Page 1 Team')).toBeInTheDocument();

    for (const page of [2, 3, 4, 5]) {
      await user.click(screen.getByRole('button', { name: 'Next page' }));
      expect(await screen.findByText(`Page ${page} Team`)).toBeInTheDocument();
    }

    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
    expect(fetchImpl).toHaveBeenCalledWith(
      '/api/leagues-classic/83/standings/?page_standings=5',
      expect.objectContaining({ method: 'GET' }),
    );
    expect(fetchImpl).not.toHaveBeenCalledWith(
      '/api/leagues-classic/83/standings/?page_standings=6',
      expect.anything(),
    );
  });

  it('shows a standings error with retry and recovers', async () => {
    const db = freshDb('mzagy-leagues-retry');
    let attempts = 0;
    const fetchImpl = vi.fn(async () => {
      attempts += 1;
      return attempts === 1
        ? jsonResponse({ error: 'rate_limited' }, 429)
        : jsonResponse(standingsBody(1, false));
    }) as unknown as typeof fetch;
    const user = userEvent.setup();
    const repository = createDexieGroupsRepository(db);
    await repository.savePublicLeague(83, 'Test League');
    renderSection({ db, locale: 'en', fetchImpl, repository });

    await user.click(
      await screen.findByRole('button', { name: 'View league 83' }),
    );
    expect(
      await screen.findByText(en.teams.states.rate_limited),
    ).toBeInTheDocument();
    expect(screen.getByRole('alert')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Team Eleven')).toBeInTheDocument();
  });
});
