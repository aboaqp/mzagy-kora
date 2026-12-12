import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { createAppQueryClient } from '../data/queryClient';
import type { TeamRecord } from '../db/database';
import type {
  PreferencesRepository,
  TeamsRepository,
} from '../db/teamsRepository';
import { LocaleProvider } from '../i18n/LocaleProvider';
import { en, ar, type Locale } from '../i18n/translations';
import { TeamsPage } from './TeamsPage';

class MemoryRepository implements TeamsRepository, PreferencesRepository {
  readonly records = new Map<number, TeamRecord>();
  readonly preferences = new Map<string, string>();
  listError: Error | null = null;
  listGate: Promise<TeamRecord[]> | null = null;

  async listTeams(): Promise<TeamRecord[]> {
    if (this.listGate) return this.listGate;
    if (this.listError) throw this.listError;
    return [...this.records.values()].sort((a, b) => a.teamId - b.teamId);
  }

  async getTeam(teamId: number): Promise<TeamRecord | undefined> {
    return this.records.get(teamId);
  }

  async addTeam(record: TeamRecord): Promise<void> {
    if (this.records.has(record.teamId)) throw new Error('ConstraintError');
    this.records.set(record.teamId, record);
  }

  async updateNickname(
    teamId: number,
    nickname: string | null,
  ): Promise<boolean> {
    const existing = this.records.get(teamId);
    if (!existing) return false;
    this.records.set(teamId, { ...existing, nickname });
    return true;
  }

  async removeTeam(teamId: number): Promise<void> {
    this.records.delete(teamId);
  }

  async getPreference(key: string): Promise<string | undefined> {
    return this.preferences.get(key);
  }

  async setPreference(key: string, value: string): Promise<void> {
    this.preferences.set(key, value);
  }
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function renderPage(options: {
  repository: MemoryRepository;
  locale: Locale;
  fetchImpl?: typeof fetch;
}): void {
  window.localStorage.setItem('mzagy-locale', options.locale);
  const ui: ReactElement = (
    <LocaleProvider>
      <QueryClientProvider client={createAppQueryClient()}>
        <MemoryRouter>
          <TeamsPage
            repository={options.repository}
            fetchImpl={options.fetchImpl}
          />
        </MemoryRouter>
      </QueryClientProvider>
    </LocaleProvider>
  );
  render(ui);
}

const messages = (locale: Locale) => (locale === 'ar' ? ar : en).teams;

describe('TeamsPage states in both languages', () => {
  it.each(['ar', 'en'] as const)('renders the empty state (%s)', async (locale) => {
    const repository = new MemoryRepository();
    renderPage({ repository, locale });
    expect(
      await screen.findByText(messages(locale).states.emptyTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(messages(locale).states.emptyBody)).toBeInTheDocument();
  });

  it.each(['ar', 'en'] as const)('renders the loading state (%s)', async (locale) => {
    const repository = new MemoryRepository();
    repository.listGate = new Promise<TeamRecord[]>(() => {});
    renderPage({ repository, locale });
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByText(messages(locale).states.loading)).toBeInTheDocument();
  });

  it.each(['ar', 'en'] as const)('renders the load error with retry (%s)', async (locale) => {
    const user = userEvent.setup();
    const repository = new MemoryRepository();
    repository.listError = new Error('idb down');
    renderPage({ repository, locale });

    expect(
      await screen.findByText(messages(locale).states.error),
    ).toBeInTheDocument();
    repository.listError = null;
    await user.click(screen.getByRole('button', { name: messages(locale).retry }));
    expect(
      await screen.findByText(messages(locale).states.emptyTitle),
    ).toBeInTheDocument();
  });

  it.each([
    ['not_found', 404, false],
    ['private_or_unavailable', 403, true],
    ['rate_limited', 429, true],
    ['unavailable_source', 502, true],
  ] as const)(
    'renders %s in both languages with retry=%s',
    async (code, status, retryable) => {
      for (const locale of ['ar', 'en'] as const) {
        cleanup();
        const user = userEvent.setup();
        const repository = new MemoryRepository();
        const fetchImpl = vi.fn(async () =>
          jsonResponse({ error: code }, status),
        ) as unknown as typeof fetch;
        renderPage({ repository, locale, fetchImpl });

        const idInput = screen.getByLabelText(messages(locale).teamIdLabel);
        await user.type(idInput, '123');
        await user.click(
          screen.getByRole('button', { name: messages(locale).addButton }),
        );

        expect(
          await screen.findByText(messages(locale).states[code]),
          `${locale}:${code}`,
        ).toBeInTheDocument();
        if (retryable) {
          expect(
            screen.getByRole('button', { name: messages(locale).retry }),
          ).toBeInTheDocument();
        } else {
          expect(
            screen.queryByRole('button', { name: messages(locale).retry }),
          ).toBeNull();
        }
        expect(repository.records.size).toBe(0);
      }
    },
  );
});

describe('TeamsPage add flow', () => {
  it('adds a validated team and shows ID with dir=ltr and nickname', async () => {
    const user = userEvent.setup();
    const repository = new MemoryRepository();
    const fetchImpl = vi.fn(async () =>
      jsonResponse({
        id: 123,
        summary_overall_points: 777,
        name: 'Official name must stay hidden',
      }),
    ) as unknown as typeof fetch;
    renderPage({ repository, locale: 'en', fetchImpl });

    await user.type(screen.getByLabelText('Team ID'), '١٢٣');
    await user.type(screen.getByLabelText('Nickname (optional)'), 'Main team');
    await user.click(screen.getByRole('button', { name: 'Add team' }));

    expect(await screen.findByText('Main team')).toBeInTheDocument();
    // Unverified official name is never shown (M1 unverified regime).
    expect(screen.queryByText(/Official name/)).toBeNull();
    const idNode = screen.getByText('123');
    expect(idNode).toHaveAttribute('dir', 'ltr');
    expect(fetchImpl).toHaveBeenCalledWith(
      '/api/entry/123/',
      expect.objectContaining({ method: 'GET' }),
    );
    expect(repository.records.get(123)?.nickname).toBe('Main team');
  });

  it('shows the duplicate error and keeps exactly one record', async () => {
    const user = userEvent.setup();
    const repository = new MemoryRepository();
    repository.records.set(123, {
      teamId: 123,
      nickname: 'Existing',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ id: 123, summary_overall_points: 777 }),
    ) as unknown as typeof fetch;
    renderPage({ repository, locale: 'en', fetchImpl });

    await user.type(screen.getByLabelText('Team ID'), '123');
    await user.click(screen.getByRole('button', { name: 'Add team' }));

    expect(await screen.findByText(en.teams.errors.duplicate)).toBeInTheDocument();
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(repository.records.size).toBe(1);
  });

  it('shows a parse error without calling fetch', async () => {
    const user = userEvent.setup();
    const repository = new MemoryRepository();
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ id: 1, summary_overall_points: 1 }),
    ) as unknown as typeof fetch;
    renderPage({ repository, locale: 'en', fetchImpl });

    await user.type(screen.getByLabelText('Team ID'), '12.5');
    await user.click(screen.getByRole('button', { name: 'Add team' }));

    expect(
      await screen.findByText(en.teams.errors.not_integer),
    ).toBeInTheDocument();
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(repository.records.size).toBe(0);
  });

  it('shows the nickname-too-long error without calling fetch', async () => {
    const user = userEvent.setup();
    const repository = new MemoryRepository();
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ id: 1, summary_overall_points: 1 }),
    ) as unknown as typeof fetch;
    renderPage({ repository, locale: 'en', fetchImpl });

    await user.type(screen.getByLabelText('Team ID'), '5');
    await user.type(
      screen.getByLabelText('Nickname (optional)'),
      'x'.repeat(41),
    );
    await user.click(screen.getByRole('button', { name: 'Add team' }));

    expect(
      await screen.findByText(en.teams.errors.nickname_too_long),
    ).toBeInTheDocument();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('retry after rate_limited resubmits and then saves', async () => {
    const user = userEvent.setup();
    const repository = new MemoryRepository();
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ error: 'rate_limited' }, 429))
      .mockResolvedValueOnce(
        jsonResponse({ id: 42, summary_overall_points: 42 }),
      ) as unknown as typeof fetch;
    renderPage({ repository, locale: 'en', fetchImpl });

    await user.type(screen.getByLabelText('Team ID'), '42');
    await user.click(screen.getByRole('button', { name: 'Add team' }));
    expect(
      await screen.findByText(en.teams.states.rate_limited),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Unnamed team')).toBeInTheDocument();
    expect(repository.records.has(42)).toBe(true);
  });
});

describe('TeamsPage offline saved teams (REQ-012 M1 part)', () => {
  it('renders saved teams from local storage with zero network requests', async () => {
    const repository = new MemoryRepository();
    repository.records.set(64, {
      teamId: 64,
      nickname: 'Saved offline',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
    const fetchImpl = vi.fn(async () => {
      throw new Error('list load must not use the network');
    }) as unknown as typeof fetch;
    renderPage({ repository, locale: 'en', fetchImpl });

    expect(await screen.findByText('Saved offline')).toBeInTheDocument();
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe('TeamsPage rename and remove', () => {
  function seed(repository: MemoryRepository): void {
    repository.records.set(77, {
      teamId: 77,
      nickname: 'Before',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
  }

  it('renames by editing the nickname, with length validation', async () => {
    const user = userEvent.setup();
    const repository = new MemoryRepository();
    seed(repository);
    renderPage({ repository, locale: 'en' });

    await user.click(await screen.findByRole('button', { name: 'Edit nickname' }));
    const input = screen.getByLabelText('New nickname');
    await user.clear(input);
    await user.type(input, 'x'.repeat(41));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(
      await screen.findByText(en.teams.errors.nickname_too_long),
    ).toBeInTheDocument();
    expect(repository.records.get(77)?.nickname).toBe('Before');

    await user.clear(input);
    await user.type(input, 'After');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('After')).toBeInTheDocument();
    expect(repository.records.get(77)?.nickname).toBe('After');
  });

  it('removes locally after confirmation and sends no request', async () => {
    const user = userEvent.setup();
    const repository = new MemoryRepository();
    seed(repository);
    const fetchImpl = vi.fn(async () => {
      throw new Error('remove must never fetch');
    }) as unknown as typeof fetch;
    renderPage({ repository, locale: 'en', fetchImpl });

    await user.click(await screen.findByRole('button', { name: 'Remove' }));
    expect(screen.getByText('Remove this team?')).toBeInTheDocument();
    expect(screen.getByText(en.teams.removeConfirmBody)).toBeInTheDocument();
    expect(repository.records.has(77)).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Remove locally' }));
    expect(await screen.findByText('No teams yet')).toBeInTheDocument();
    expect(repository.records.has(77)).toBe(false);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe('TeamsPage demo mode', () => {
  it('shows the exact demo label, accepts reserved IDs without fetch, and badges demo teams', async () => {
    const user = userEvent.setup();
    const repository = new MemoryRepository();
    const fetchImpl = vi.fn(async () => {
      throw new Error('demo mode must never fetch');
    }) as unknown as typeof fetch;
    renderPage({ repository, locale: 'en', fetchImpl });

    await user.click(screen.getByRole('button', { name: 'Demo mode' }));
    expect(await screen.findByText('Demo data. Not from FPL.')).toBeInTheDocument();
    expect(repository.preferences.get('dataMode')).toBe('demo');

    await user.type(screen.getByLabelText('Team ID'), '2000000001');
    await user.type(screen.getByLabelText('Nickname (optional)'), 'Demo squad');
    await user.click(screen.getByRole('button', { name: 'Add team' }));

    expect(await screen.findByText('Demo squad')).toBeInTheDocument();
    expect(screen.getByText('Demo')).toBeInTheDocument();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('shows no demo badge for a real team in real mode', async () => {
    const user = userEvent.setup();
    const repository = new MemoryRepository();
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ id: 31, summary_overall_points: 31 }),
    ) as unknown as typeof fetch;
    renderPage({ repository, locale: 'en', fetchImpl });

    await user.type(screen.getByLabelText('Team ID'), '31');
    await user.click(screen.getByRole('button', { name: 'Add team' }));
    expect(await screen.findByText('Unnamed team')).toBeInTheDocument();
    expect(screen.queryByText('Demo')).toBeNull();
    expect(screen.queryByText('Demo data. Not from FPL.')).toBeNull();
  });
});

describe('TeamsPage gameweek link (M3)', () => {
  it.each(['en', 'ar'] as const)(
    'each saved team row links to its gameweek view (%s)',
    async (locale) => {
      cleanup();
      const repository = new MemoryRepository();
      repository.records.set(77, {
        teamId: 77,
        nickname: 'Before',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      });
      renderPage({ repository, locale });

      const link = await screen.findByRole('link', {
        name: (locale === 'ar' ? ar : en).gameweek.viewForTeam,
      });
      expect(link).toHaveAttribute('href', '/gameweek?team=77');
    },
  );
});

describe('REQ-049 wording on new Teams strings', () => {
  it('contains no account/login/password wording in any new English string', () => {
    const collect = (value: unknown): string[] =>
      typeof value === 'string'
        ? [value]
        : value !== null && typeof value === 'object'
          ? Object.values(value).flatMap(collect)
          : [];
    for (const text of collect(en.teams)) {
      expect(text).not.toMatch(/\b(account|login|password)\b/i);
    }
    for (const text of collect(ar.teams)) {
      expect(text).not.toMatch(/\b(account|login|password)\b/i);
    }
  });
});
