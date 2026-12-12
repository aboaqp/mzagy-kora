import { ProxyRequestError, type ProxyErrorCode } from '../data/client';
import { isDemoTeamId, type DataMode, type EntryValidator } from '../data/provider';
import type { TeamRecord } from '../db/database';
import type { TeamsRepository } from '../db/teamsRepository';
import { normalizeNickname } from './nickname';
import { parseTeamId, type ParseTeamIdError } from './parseTeamId';

export type AddTeamResult =
  | { outcome: 'added'; team: TeamRecord }
  | { outcome: 'parse_error'; error: ParseTeamIdError }
  | { outcome: 'nickname_too_long' }
  | { outcome: 'duplicate' }
  | { outcome: 'demo_id_required' }
  | { outcome: 'real_mode_demo_id' }
  | { outcome: 'proxy_error'; code: ProxyErrorCode };

export interface AddTeamDeps {
  repository: TeamsRepository;
  mode: DataMode;
  validateEntry: EntryValidator;
  now?: () => string;
}

// Validate-before-save add flow (REQ-001/002/004): parse, nickname, duplicate
// check, demo-range check, then (real mode) proxy validation. Nothing is
// written to IndexedDB unless every step passes. A validation failure maps
// to unavailable_source and also saves nothing.
export async function addTeam(
  rawTeamId: string,
  rawNickname: string,
  deps: AddTeamDeps,
): Promise<AddTeamResult> {
  const parsed = parseTeamId(rawTeamId);
  if (!parsed.ok) {
    return { outcome: 'parse_error', error: parsed.error };
  }
  const teamId = parsed.value;

  const nickname = normalizeNickname(rawNickname);
  if (!nickname.ok) {
    return { outcome: 'nickname_too_long' };
  }

  const existing = await deps.repository.getTeam(teamId);
  if (existing) {
    return { outcome: 'duplicate' };
  }

  if (deps.mode === 'demo' && !isDemoTeamId(teamId)) {
    return { outcome: 'demo_id_required' };
  }
  if (deps.mode === 'real' && isDemoTeamId(teamId)) {
    return { outcome: 'real_mode_demo_id' };
  }

  let entryId: number;
  try {
    const entry = await deps.validateEntry(teamId);
    entryId = entry.id;
  } catch (error) {
    if (error instanceof ProxyRequestError) {
      return { outcome: 'proxy_error', code: error.code };
    }
    return { outcome: 'proxy_error', code: 'unavailable_source' };
  }
  if (entryId !== teamId) {
    return { outcome: 'proxy_error', code: 'unavailable_source' };
  }

  const timestamp = (deps.now ?? (() => new Date().toISOString()))();
  const team: TeamRecord = {
    teamId,
    nickname: nickname.value,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  try {
    await deps.repository.addTeam(team);
  } catch {
    // A racing duplicate insert surfaces as a constraint failure on add.
    const current = await deps.repository.getTeam(teamId);
    if (current) {
      return { outcome: 'duplicate' };
    }
    throw new Error('Failed to save team');
  }
  return { outcome: 'added', team };
}
