// Public FPL leagues (D-34). The leagues-classic standings shape is
// VERIFIED (owner-run probe v2, league 83, pages 1-5, 2026-12-12;
// recorded in DATA_CONTRACT.md), so the section is built. The flag
// exists so the section can be hidden wholesale if that verification
// is ever withdrawn; tests render it off to prove absence.
export const PUBLIC_LEAGUES_VERIFIED = true as const;

export const LEAGUE_STANDINGS_MAX_PAGE = 5;

export function canGoToPreviousStandingsPage(page: number): boolean {
  return page > 1;
}

// total_pages is absent from the verified shape: the next control is
// disabled at the D-34 cap of 5 pages or when has_next is false.
export function canGoToNextStandingsPage(
  page: number,
  hasNext: boolean,
): boolean {
  return page < LEAGUE_STANDINGS_MAX_PAGE && hasNext;
}
