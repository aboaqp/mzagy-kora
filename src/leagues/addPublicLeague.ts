import { fetchLeagueStandings, ProxyRequestError, type ProxyErrorCode } from '../data/client';
import type { PublicLeagueRecord } from '../db/database';
import type { PublicLeaguesRepository } from '../db/groupsRepository';
import { parseTeamId, type ParseTeamIdError } from '../teams/parseTeamId';

export type AddPublicLeagueResult =
  | { outcome: 'added'; league: PublicLeagueRecord }
  | { outcome: 'parse_error'; error: ParseTeamIdError }
  | { outcome: 'duplicate' }
  | { outcome: 'proxy_error'; code: ProxyErrorCode };

export interface AddPublicLeagueDeps {
  repository: PublicLeaguesRepository;
  fetchStandings?: (leagueId: number, page: number) => Promise<{
    league: { id: number; name: string };
  }>;
  fetchImpl?: typeof fetch;
}

// Validate-before-save add flow for a public league (D-34): parse with
// the M1 numeric parser (league IDs are NOT team IDs, so no demo-range
// logic is applied), reject duplicates locally, then fetch page 1
// standings through the proxy and cache league.name. Nothing is saved
// unless the fetch validates and returns the requested league. League
// IDs in the reserved demo team range are treated like any other ID
// here and simply attempted against the real proxy.
export async function addPublicLeague(
  rawLeagueId: string,
  deps: AddPublicLeagueDeps,
): Promise<AddPublicLeagueResult> {
  const parsed = parseTeamId(rawLeagueId);
  if (!parsed.ok) {
    return { outcome: 'parse_error', error: parsed.error };
  }
  const leagueId = parsed.value;

  const existing = await deps.repository.getPublicLeague(leagueId);
  if (existing) {
    return { outcome: 'duplicate' };
  }

  const fetchStandings =
    deps.fetchStandings ??
    ((id: number, page: number) => fetchLeagueStandings(id, page, deps.fetchImpl));

  let leagueName: string;
  try {
    const standings = await fetchStandings(leagueId, 1);
    if (standings.league.id !== leagueId) {
      return { outcome: 'proxy_error', code: 'unavailable_source' };
    }
    leagueName = standings.league.name;
  } catch (error) {
    if (error instanceof ProxyRequestError) {
      return { outcome: 'proxy_error', code: error.code };
    }
    return { outcome: 'proxy_error', code: 'unavailable_source' };
  }

  const league = await deps.repository.savePublicLeague(leagueId, leagueName);
  return { outcome: 'added', league };
}
