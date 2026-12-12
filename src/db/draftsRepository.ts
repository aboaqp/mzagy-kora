import {
  getDb,
  type DraftBaseline,
  type DraftChange,
  type DraftRecord,
  type MzagyKoraDb,
} from './database';
import { normalizeDraftName } from './draftName';

export type DraftRepositoryErrorCode =
  | 'empty'
  | 'too_long'
  | 'not_found'
  | 'invalid_baseline';

export class DraftRepositoryError extends Error {
  readonly code: DraftRepositoryErrorCode;

  constructor(code: DraftRepositoryErrorCode) {
    super(code);
    this.name = 'DraftRepositoryError';
    this.code = code;
  }
}

export interface NewDraftInput {
  name: string;
  teamId: number | null;
  baseline: DraftBaseline;
  changes: DraftChange[];
  rulesVersion: string;
  rulesSha256: string;
}

export interface DraftsRepository {
  listDrafts(): Promise<DraftRecord[]>;
  getDraft(draftId: number): Promise<DraftRecord | undefined>;
  createDraft(input: NewDraftInput): Promise<DraftRecord>;
  renameDraft(draftId: number, rawName: string): Promise<DraftRecord>;
  replaceBaseline(draftId: number, baseline: DraftBaseline): Promise<DraftRecord>;
  replaceChanges(draftId: number, changes: DraftChange[]): Promise<DraftRecord>;
  deleteDraft(draftId: number): Promise<void>;
}

function nowIso(): string {
  return new Date().toISOString();
}

function sortDrafts(records: DraftRecord[]): DraftRecord[] {
  return records.sort((a, b) => {
    if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
    return (a.id ?? 0) - (b.id ?? 0);
  });
}

function assertBaselineShape(baseline: DraftBaseline): void {
  if (
    baseline === null ||
    typeof baseline !== 'object' ||
    (baseline.kind !== 'fpl' && baseline.kind !== 'manual') ||
    !Array.isArray(baseline.playerIds) ||
    baseline.playerIds.some(
      (playerId) => !Number.isSafeInteger(playerId) || playerId < 1,
    )
  ) {
    throw new DraftRepositoryError('invalid_baseline');
  }
  if (baseline.kind === 'fpl') {
    if (
      !Number.isSafeInteger(baseline.teamId) ||
      baseline.teamId < 1 ||
      !Number.isSafeInteger(baseline.gameweek) ||
      baseline.gameweek < 1 ||
      baseline.gameweek > 38 ||
      !Number.isSafeInteger(baseline.sourceGameweek) ||
      baseline.sourceGameweek < 1 ||
      baseline.sourceGameweek > 38
    ) {
      throw new DraftRepositoryError('invalid_baseline');
    }
  }
}

// Local-only repository (D-18/D-29): every method reads or writes
// IndexedDB only. Deleting a draft removes that draft record only —
// teams, groups and memberships are never touched.
export function createDexieDraftsRepository(
  db: MzagyKoraDb = getDb(),
): DraftsRepository {
  async function loadOrThrow(draftId: number): Promise<DraftRecord> {
    const existing = await db.drafts.get(draftId);
    if (!existing) {
      throw new DraftRepositoryError('not_found');
    }
    return existing;
  }

  return {
    async listDrafts(): Promise<DraftRecord[]> {
      return sortDrafts(await db.drafts.toArray());
    },
    async getDraft(draftId: number): Promise<DraftRecord | undefined> {
      return db.drafts.get(draftId);
    },
    async createDraft(input: NewDraftInput): Promise<DraftRecord> {
      const normalized = normalizeDraftName(input.name);
      if (!normalized.ok) {
        throw new DraftRepositoryError(normalized.error);
      }
      assertBaselineShape(input.baseline);
      const timestamp = nowIso();
      const record: DraftRecord = {
        name: normalized.value,
        teamId: input.teamId,
        baseline: input.baseline,
        changes: input.changes,
        rulesVersion: input.rulesVersion,
        rulesSha256: input.rulesSha256,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      const id = await db.drafts.add(record);
      return { ...record, id: Number(id) };
    },
    async renameDraft(draftId: number, rawName: string): Promise<DraftRecord> {
      const normalized = normalizeDraftName(rawName);
      if (!normalized.ok) {
        throw new DraftRepositoryError(normalized.error);
      }
      const existing = await loadOrThrow(draftId);
      const renamed: DraftRecord = {
        ...existing,
        name: normalized.value,
        updatedAt: nowIso(),
      };
      await db.drafts.put(renamed);
      return renamed;
    },
    async replaceBaseline(
      draftId: number,
      baseline: DraftBaseline,
    ): Promise<DraftRecord> {
      assertBaselineShape(baseline);
      const existing = await loadOrThrow(draftId);
      const updated: DraftRecord = {
        ...existing,
        baseline,
        teamId: baseline.kind === 'fpl' ? baseline.teamId : existing.teamId,
        updatedAt: nowIso(),
      };
      await db.drafts.put(updated);
      return updated;
    },
    async replaceChanges(
      draftId: number,
      changes: DraftChange[],
    ): Promise<DraftRecord> {
      const existing = await loadOrThrow(draftId);
      const updated: DraftRecord = {
        ...existing,
        changes,
        updatedAt: nowIso(),
      };
      await db.drafts.put(updated);
      return updated;
    },
    async deleteDraft(draftId: number): Promise<void> {
      await db.drafts.delete(draftId);
    },
  };
}

let singleton: DraftsRepository | null = null;

export function getDraftsRepository(): DraftsRepository {
  if (!singleton) {
    singleton = createDexieDraftsRepository();
  }
  return singleton;
}
