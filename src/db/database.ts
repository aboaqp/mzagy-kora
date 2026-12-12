import Dexie, { type Table } from 'dexie';

export interface TeamRecord {
  teamId: number;
  nickname: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PreferenceRecord {
  key: string;
  value: string;
  createdAt: string;
  updatedAt: string;
}

// Dexie schema v1 (D-29): teams table required by M1 item 10, plus a small
// preferences table (D-18/REQ-013) holding the real/demo data mode.
// Version 1 has no earlier version to upgrade from.
export class MzagyKoraDb extends Dexie {
  teams!: Table<TeamRecord, number>;
  preferences!: Table<PreferenceRecord, string>;

  constructor(name = 'mzagy-kora') {
    super(name);
    this.version(1).stores({
      teams: 'teamId, updatedAt',
      preferences: 'key, updatedAt',
    });
  }
}

let singleton: MzagyKoraDb | null = null;

export function getDb(): MzagyKoraDb {
  if (!singleton) {
    // In test environments the IndexedDB global may be installed after the
    // dexie module was evaluated; pick it up lazily at first real use.
    const globalIndexedDb = (
      globalThis as { indexedDB?: unknown }
    ).indexedDB;
    if (
      !Dexie.dependencies.indexedDB &&
      globalIndexedDb !== undefined
    ) {
      Dexie.dependencies.indexedDB = globalIndexedDb as typeof Dexie.dependencies.indexedDB;
    }
    singleton = new MzagyKoraDb();
  }
  return singleton;
}
