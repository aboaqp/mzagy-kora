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

// M2 (D-29): local groups are an organising tool only. A group row carries
// no FPL identifier and is never shown as an FPL league (D-19).
export interface GroupRecord {
  id?: number;
  name: string;
  createdAt: string;
  updatedAt: string;
}

// Many-to-many membership between a local group and a saved team (D-19).
// Compound primary key [groupId+teamId] makes duplicate memberships
// impossible at the storage layer.
export interface GroupTeamRecord {
  groupId: number;
  teamId: number;
  createdAt: string;
}

// Public FPL leagues are official standings followed read-only (D-34).
// Minimal local bookmark: the numeric league ID plus the league name
// cached from league.name the last time standings were fetched (null
// until a fetch succeeded). No standings rows are stored locally.
export interface PublicLeagueRecord {
  leagueId: number;
  name: string | null;
  createdAt: string;
  updatedAt: string;
}

// Dexie schema v1 (M1, D-29) is kept unchanged so seeded v1 databases
// upgrade in place. Version 2 (M2) only adds tables; it alters none of
// the v1 stores.
export class MzagyKoraDb extends Dexie {
  teams!: Table<TeamRecord, number>;
  preferences!: Table<PreferenceRecord, string>;
  groups!: Table<GroupRecord, number>;
  groupTeams!: Table<GroupTeamRecord, [number, number]>;
  publicLeagues!: Table<PublicLeagueRecord, number>;

  constructor(name = 'mzagy-kora') {
    super(name);
    this.version(1).stores({
      teams: 'teamId, updatedAt',
      preferences: 'key, updatedAt',
    });
    this.version(2).stores({
      teams: 'teamId, updatedAt',
      preferences: 'key, updatedAt',
      groups: '++id, name, updatedAt',
      groupTeams: '[groupId+teamId], teamId',
      publicLeagues: 'leagueId, updatedAt',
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
