import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import { LocaleProvider } from '../i18n/LocaleProvider';
import { ar, en, type Locale } from '../i18n/translations';
import {
  computeGameweek,
  type ComputeGameweekInput,
  type GameweekModel,
} from './computeGameweek';
import { GameweekView } from './GameweekView';

// UI fixtures reuse the hand-calculated default squad from
// computeGameweek.test.ts: starters base points sum to 54, captain
// (element 10, base 5) doubles once, so gross = 59 with no subs.
// With transfer cost 4: net = 59 - 4 = 55 (hand-written below).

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

function makeModel(
  overrides: Record<number, { minutes?: number; points?: number }> = {},
  options: {
    transferCost?: number | null;
    officialTotal?: number | null;
    roundState?: string | null;
  } = {},
): GameweekModel {
  const input: ComputeGameweekInput = {
    picks: SQUAD.map((entry) => ({
      ...entry,
      is_captain: entry.element === 10,
      is_vice_captain: entry.element === 6,
      multiplier: 1,
    })),
    liveElements: SQUAD.map((entry) => {
      const override = overrides[entry.element] ?? {};
      const minutes = override.minutes ?? 90;
      return {
        id: entry.element,
        stats: {
          total_points:
            override.points ?? (minutes === 0 ? 0 : POINTS[entry.element] ?? 0),
          played: minutes > 0,
          minutes,
          yellow_cards: 0,
          red_cards: 0,
        },
      };
    }),
    bootstrapElements: SQUAD.map((entry) => ({
      id: entry.element,
      web_name: `Player${entry.element}`,
      element_type: entry.element_type,
    })),
    bootstrapElementTypes: [
      { id: 1, singular_name: 'Goalkeeper' },
      { id: 2, singular_name: 'Defender' },
      { id: 3, singular_name: 'Midfielder' },
      { id: 4, singular_name: 'Forward' },
    ],
    transferCost:
      options.transferCost !== undefined ? options.transferCost : 4,
    // E-26 net basis: default squad gross 59 - cost 4 = net 55, so
    // the default official total is 55 (== net -> Final when the
    // round is finished+checked).
    officialTotal:
      options.officialTotal !== undefined ? options.officialTotal : 55,
    roundState:
      options.roundState !== undefined ? options.roundState : 'finished',
  };
  return computeGameweek(input);
}

function renderView(model: GameweekModel, locale: Locale): HTMLElement {
  window.localStorage.setItem('mzagy-locale', locale);
  const ui: ReactElement = (
    <LocaleProvider>
      <GameweekView model={model} />
    </LocaleProvider>
  );
  const { container } = render(ui);
  return container;
}

describe('GameweekView figures (hand-calculated 59 / 4 / 55)', () => {
  it('shows labelled Gross, Transfer cost and Net with Final on a finished match', async () => {
    renderView(makeModel(), 'en');
    expect(await screen.findByText(en.gameweek.gross)).toBeInTheDocument();
    // Gross figure is the hand value 59 (official total is 55, the net).
    expect(screen.getByText('59')).toBeInTheDocument();
    expect(screen.getByText(en.gameweek.transferCost)).toBeInTheDocument();
    expect(screen.getByText(en.gameweek.net)).toBeInTheDocument();
    // Hand: gross 59 - cost 4 = net 55. '55' appears twice: the Net
    // figure and the Official total (55 == net, E-26).
    expect(screen.getAllByText('55').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(en.gameweek.final)).toBeInTheDocument();
    expect(screen.queryByText(en.gameweek.provisional)).toBeNull();
    expect(screen.queryByText(en.gameweek.live)).toBeNull();
  });

  it('transfer cost unavailable: net is absent from the DOM', async () => {
    // E-26 net-null case: gross 59, cost unavailable -> net null.
    // No mismatch warning may fabricate a calculated number, and
    // Final must not appear even though official (55) is present
    // and the round is finished: status stays Provisional.
    renderView(makeModel({}, { transferCost: null }), 'en');
    expect(await screen.findByText(en.gameweek.gross)).toBeInTheDocument();
    expect(
      screen.getByText(en.gameweek.transferCostUnavailable),
    ).toBeInTheDocument();
    expect(screen.queryByText(en.gameweek.net)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(en.gameweek.final)).toBeNull();
    expect(screen.getByText(en.gameweek.provisional)).toBeInTheDocument();
  });

  it('mismatch warning shows both numbers (calculated net 54 vs official 60) and Final is absent', async () => {
    // Defender 2 DNP: hand gross 58 (see compute tests); cost 4
    // (default) -> net 54. E-26: warning "calculated" is the NET
    // (54), official is 60. Final absent despite finished round.
    const model = makeModel(
      { 2: { minutes: 0 } },
      { officialTotal: 60, roundState: 'finished' },
    );
    renderView(model, 'en');
    const warning = en.gameweek.mismatchWarning
      .replace('{official}', '60')
      .replace('{calculated}', '54');
    expect(await screen.findByText(warning)).toBeInTheDocument();
    expect(screen.getByText('54')).toBeInTheDocument();
    expect(screen.queryByText(en.gameweek.final)).toBeNull();
    expect(screen.getByText(en.gameweek.provisional)).toBeInTheDocument();
  });

  it('Live appears only with a verified live round state', async () => {
    renderView(makeModel({}, { roundState: 'live' }), 'en');
    expect(await screen.findByText(en.gameweek.live)).toBeInTheDocument();
    expect(screen.queryByText(en.gameweek.final)).toBeNull();
    cleanup();

    renderView(makeModel({}, { roundState: 'finished' }), 'en');
    expect(screen.queryByText(en.gameweek.live)).toBeNull();
  });

  it('round state unavailable: message shown and no state badge', async () => {
    renderView(makeModel({}, { roundState: null }), 'en');
    expect(
      await screen.findByText(en.gameweek.roundStateUnavailable),
    ).toBeInTheDocument();
    expect(screen.queryByText(en.gameweek.final)).toBeNull();
    expect(screen.queryByText(en.gameweek.provisional)).toBeNull();
    expect(screen.queryByText(en.gameweek.live)).toBeNull();
  });

  it('shows the same figures in Arabic with the mismatch wording', async () => {
    const model = makeModel(
      { 2: { minutes: 0 } },
      { officialTotal: 60, roundState: 'finished' },
    );
    renderView(model, 'ar');
    // Same hand fixture as the English mismatch test: gross 58,
    // cost 4 -> calculated net 54 vs official 60 (E-26).
    const warning = ar.gameweek.mismatchWarning
      .replace('{official}', '60')
      .replace('{calculated}', '54');
    expect(await screen.findByText(warning)).toBeInTheDocument();
    expect(screen.getByText(ar.gameweek.gross)).toBeInTheDocument();
  });
});

describe('GameweekView list/pitch parity and orientation', () => {
  it('list and pitch show identical gross/cost/net figures', async () => {
    const user = userEvent.setup();
    renderView(makeModel(), 'en');

    const figures = () => [
      screen.getByText(en.gameweek.gross).parentElement?.textContent,
      screen.getByText(en.gameweek.transferCost).parentElement?.textContent,
      screen.getByText(en.gameweek.net).parentElement?.textContent,
    ];
    expect(await screen.findByText('Player1')).toBeInTheDocument();
    const inList = figures();

    await user.click(screen.getByRole('button', { name: en.gameweek.pitchView }));
    expect(screen.getByTestId('gameweek-pitch')).toBeInTheDocument();
    expect(figures()).toEqual(inList);

    await user.click(screen.getByRole('button', { name: en.gameweek.listView }));
    expect(screen.queryByTestId('gameweek-pitch')).toBeNull();
    expect(figures()).toEqual(inList);
  });

  it.each(['en', 'ar'] as const)(
    'pitch GK is at the bottom in LTR and RTL with no mirror transform (%s)',
    async (locale) => {
      const user = userEvent.setup();
      renderView(makeModel(), locale);
      await user.click(
        screen.getByRole('button', {
          name: (locale === 'ar' ? ar : en).gameweek.pitchView,
        }),
      );
      const pitch = screen.getByTestId('gameweek-pitch');
      // Graphics container is pinned LTR in both locales.
      expect(pitch).toHaveAttribute('dir', 'ltr');
      // Lines render FWD -> ... -> GK in column order: GK last = bottom.
      const slots = [...pitch.querySelectorAll('[data-position]')];
      expect(slots.length).toBeGreaterThan(0);
      expect(slots[slots.length - 1]?.getAttribute('data-position')).toBe('GK');
      expect(slots[0]?.getAttribute('data-position')).toBe('FWD');
      // No mirror transform anywhere on the pitch.
      expect(pitch.getAttribute('style') ?? '').not.toContain('scaleX(-1)');
      expect(pitch.className).not.toContain('scaleX');
      expect(pitch.innerHTML).not.toContain('scaleX(-1)');
    },
  );

  it('list order is GK, DEF, MID, FWD with bench below', async () => {
    const { container } = (() => {
      const element = renderView(makeModel(), 'en');
      return { container: element };
    })();
    await screen.findByText('Player1');
    const labels = [...container.querySelectorAll('li[aria-label]')].map(
      (row) => row.getAttribute('aria-label') ?? '',
    );
    const gkIndex = labels.findIndex((label) => label.includes('Player1'));
    const defIndex = labels.findIndex((label) => label.includes('Player2'));
    const midIndex = labels.findIndex((label) => label.includes('Player6'));
    const fwdIndex = labels.findIndex((label) => label.includes('Player10'));
    const benchIndex = labels.findIndex((label) => label.includes('Player13'));
    expect(gkIndex).toBeGreaterThanOrEqual(0);
    expect(gkIndex).toBeLessThan(defIndex);
    expect(defIndex).toBeLessThan(midIndex);
    expect(midIndex).toBeLessThan(fwdIndex);
    expect(benchIndex).toBeGreaterThan(fwdIndex);
  });
});

describe('GameweekView keyboard, names and markers', () => {
  it('every slot is focusable and its accessible name has position, name and points', async () => {
    renderView(makeModel(), 'en');
    const gkSlot = await screen.findByLabelText(/Goalkeeper: Player1 —/);
    expect(gkSlot).toHaveAttribute('tabindex', '0');
    expect(gkSlot.getAttribute('aria-label')).toContain('6 Points');
    gkSlot.focus();
    expect(document.activeElement).toBe(gkSlot);

    const captainSlot = screen.getByLabelText(/Forward: Player10/);
    // Captain base 5 doubled exactly once: accessible points are 10.
    expect(captainSlot.getAttribute('aria-label')).toContain('10 Points');
    expect(captainSlot.getAttribute('aria-label')).toContain('Captain');
    captainSlot.focus();
    expect(document.activeElement).toBe(captainSlot);
  });

  it('view toggle buttons are keyboard operable', async () => {
    const user = userEvent.setup();
    renderView(makeModel(), 'en');
    const pitchButton = await screen.findByRole('button', {
      name: en.gameweek.pitchView,
    });
    pitchButton.focus();
    await user.keyboard('{Enter}');
    expect(screen.getByTestId('gameweek-pitch')).toBeInTheDocument();
  });

  it('substitution is shown as text with the replaced player', async () => {
    // Defender 2 DNP -> bench DEF 13 (hand scenario in compute tests).
    renderView(makeModel({ 2: { minutes: 0 } }), 'en');
    const line = en.gameweek.substitutionLine
      .replace('{inName}', 'Player13')
      .replace('{outName}', 'Player2');
    expect(await screen.findByText(line)).toBeInTheDocument();
    // Player13 appears twice in list view (effective lineup + bench
    // section); both rows must carry the textual sub marker.
    const slots = screen.getAllByLabelText(/Player13/);
    expect(slots.length).toBeGreaterThanOrEqual(1);
    for (const slot of slots) {
      expect(slot.getAttribute('aria-label')).toContain(
        en.gameweek.substitutedInFor.replace('{name}', 'Player2'),
      );
    }
  });

  it('pitch slots carry the same accessible names', async () => {
    const user = userEvent.setup();
    renderView(makeModel(), 'en');
    await user.click(screen.getByRole('button', { name: en.gameweek.pitchView }));
    const slot = await screen.findByLabelText(/Midfielder: Player6/);
    expect(slot).toHaveAttribute('tabindex', '0');
    expect(slot.getAttribute('aria-label')).toContain('7 Points');
  });
});

describe('REQ-049 wording on gameweek strings', () => {
  it('contains no account/login/password wording in either language', () => {
    const collect = (value: unknown): string[] =>
      typeof value === 'string'
        ? [value]
        : value !== null && typeof value === 'object'
          ? Object.values(value).flatMap(collect)
          : [];
    for (const locale of ['en', 'ar'] as const) {
      const messages = locale === 'en' ? en.gameweek : ar.gameweek;
      for (const text of collect(messages)) {
        expect(text, `${locale}:${text}`).not.toMatch(
          /\b(account|login|password)\b/i,
        );
      }
    }
    expect(en.gameweek.title).toBe('Gameweek view');
  });
});
