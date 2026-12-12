// Minimal in-memory IndexedDB implementation for tests only.
// jsdom and Node provide no IndexedDB, and adding a test dependency is out
// of M1 scope. This shim implements only the surface Dexie uses for the
// v1 schema (open/upgrade, createObjectStore/createIndex, put/get/delete/
// getAll/count/openCursor, transactions) so Dexie CRUD can be tested
// against real Dexie code paths without any network or extra dependency.

type IDBHandler = ((event: FakeEvent) => void) | null;

interface FakeEvent {
  type: string;
  target: unknown;
  currentTarget: unknown;
  oldVersion: number;
  newVersion: number;
  transaction: FakeTransaction | null;
  preventDefault: () => void;
  stopPropagation: () => void;
}

function makeEvent(
  type: string,
  target: unknown,
  extra?: Partial<FakeEvent>,
): FakeEvent {
  return {
    type,
    target,
    currentTarget: target,
    oldVersion: 0,
    newVersion: 0,
    transaction: null,
    preventDefault: () => {},
    stopPropagation: () => {},
    ...extra,
  };
}

type Key = number | string;

function keyId(key: Key): string {
  return `${typeof key}:${String(key)}`;
}

function compareKeys(a: Key, b: Key): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  if (typeof a === 'string' && typeof b === 'string') {
    return a < b ? -1 : a > b ? 1 : 0;
  }
  // Numbers sort before strings, matching IndexedDB key order.
  return typeof a === 'number' ? -1 : 1;
}

function clone<T>(value: T): T {
  return value === undefined ? value : structuredClone(value);
}

export class FakeIDBKeyRange {
  lower: Key | null;
  upper: Key | null;
  lowerOpen: boolean;
  upperOpen: boolean;

  constructor(
    lower: Key | null,
    upper: Key | null,
    lowerOpen = false,
    upperOpen = false,
  ) {
    this.lower = lower;
    this.upper = upper;
    this.lowerOpen = lowerOpen;
    this.upperOpen = upperOpen;
  }

  static only(value: Key): FakeIDBKeyRange {
    return new FakeIDBKeyRange(value, value);
  }

  static lowerBound(lower: Key, open = false): FakeIDBKeyRange {
    return new FakeIDBKeyRange(lower, null, open);
  }

  static upperBound(upper: Key, open = false): FakeIDBKeyRange {
    return new FakeIDBKeyRange(null, upper, false, open);
  }

  static bound(
    lower: Key,
    upper: Key,
    lowerOpen = false,
    upperOpen = false,
  ): FakeIDBKeyRange {
    return new FakeIDBKeyRange(lower, upper, lowerOpen, upperOpen);
  }

  includes(key: Key): boolean {
    if (this.lower !== null) {
      const c = compareKeys(key, this.lower);
      if (c < 0 || (c === 0 && this.lowerOpen)) return false;
    }
    if (this.upper !== null) {
      const c = compareKeys(key, this.upper);
      if (c > 0 || (c === 0 && this.upperOpen)) return false;
    }
    return true;
  }
}

class FakeRequest<Result> {
  result!: Result;
  error: DOMException | null = null;
  readonly source: unknown = null;
  transaction: FakeTransaction | null;
  onsuccess: IDBHandler = null;
  onerror: IDBHandler = null;
  onupgradeneeded: IDBHandler = null;
  private readonly listeners = new Map<string, Set<(event: FakeEvent) => void>>();

  constructor(transaction: FakeTransaction | null = null) {
    this.transaction = transaction;
  }

  addEventListener(type: string, listener: (event: never) => void): void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(listener as (event: FakeEvent) => void);
  }

  removeEventListener(type: string, listener: (event: never) => void): void {
    this.listeners.get(type)?.delete(listener as (event: FakeEvent) => void);
  }

  dispatch(type: string, extra?: Partial<FakeEvent>): void {
    const event = makeEvent(type, this, extra);
    const prop =
      type === 'success'
        ? this.onsuccess
        : type === 'error'
          ? this.onerror
          : type === 'upgradeneeded'
            ? this.onupgradeneeded
            : null;
    if (prop) prop(event);
    const set = this.listeners.get(type);
    if (set) {
      for (const listener of [...set]) listener(event);
    }
  }

  succeed(result: Result): void {
    this.result = result;
    this.error = null;
    this.dispatch('success');
  }

  fail(error: DOMException): void {
    this.error = error;
    this.dispatch('error');
  }
}

interface IndexDef {
  name: string;
  keyPath: string;
  unique: boolean;
}

interface StoreDef {
  name: string;
  keyPath: string | null;
  data: Map<string, { key: Key; value: unknown }>;
  indexes: Map<string, IndexDef>;
}

interface DbDef {
  version: number;
  stores: Map<string, StoreDef>;
}

const registry = new Map<string, DbDef>();

class FakeObjectStoreNames extends Array<string> {
  contains(name: string): boolean {
    return this.includes(name);
  }
}

class FakeTransaction {
  readonly db: FakeDatabase;
  readonly mode: IDBTransactionMode;
  oncomplete: IDBHandler = null;
  onerror: IDBHandler = null;
  onabort: IDBHandler = null;
  error: DOMException | null = null;
  private pending = 0;
  private finished = false;
  private readonly listeners = new Map<string, Set<(event: FakeEvent) => void>>();

  constructor(db: FakeDatabase, mode: IDBTransactionMode) {
    this.db = db;
    this.mode = mode;
  }

  addEventListener(type: string, listener: (event: never) => void): void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(listener as (event: FakeEvent) => void);
  }

  removeEventListener(type: string, listener: (event: never) => void): void {
    this.listeners.get(type)?.delete(listener as (event: FakeEvent) => void);
  }

  get objectStoreNames(): FakeObjectStoreNames {
    return this.db.objectStoreNames;
  }

  objectStore(name: string): FakeObjectStore {
    const def = this.db.def.stores.get(name);
    if (!def) {
      throw new DOMException(`Object store "${name}" does not exist`, 'NotFoundError');
    }
    return new FakeObjectStore(this.db, def, this);
  }

  trackStart(): void {
    this.pending += 1;
  }

  trackEnd(): void {
    this.pending -= 1;
    if (this.pending === 0 && !this.finished) {
      queueMicrotask(() => {
        if (this.pending === 0 && !this.finished) {
          this.finished = true;
          this.dispatch('complete');
        }
      });
    }
  }

  dispatch(type: string): void {
    const event = makeEvent(type, this);
    const prop =
      type === 'complete'
        ? this.oncomplete
        : type === 'error'
          ? this.onerror
          : type === 'abort'
            ? this.onabort
            : null;
    if (prop) prop(event);
    const set = this.listeners.get(type);
    if (set) {
      for (const listener of [...set]) listener(event);
    }
  }

  abort(): void {
    if (!this.finished) {
      this.finished = true;
      this.dispatch('abort');
    }
  }
}

class FakeCursor {
  key: Key;
  primaryKey: Key;
  value: unknown;
  private readonly entries: { key: Key; primaryKey: Key; value: unknown }[];
  private position: number;
  private readonly request: FakeRequest<FakeCursor | null>;
  private readonly direction: string;
  private stopped = false;
  source: unknown = null;

  constructor(
    entries: { key: Key; primaryKey: Key; value: unknown }[],
    position: number,
    direction: string,
    request: FakeRequest<FakeCursor | null>,
  ) {
    this.entries = entries;
    this.position = position;
    this.direction = direction;
    this.request = request;
    const entry = entries[position];
    this.key = entry.key;
    this.primaryKey = entry.primaryKey;
    this.value = clone(entry.value);
  }

  private scheduleNext(advanceBy: number): void {
    if (this.stopped) {
      this.request.succeed(null);
      return;
    }
    this.position += advanceBy;
    if (this.position >= this.entries.length) {
      this.request.succeed(null);
      return;
    }
    const entry = this.entries[this.position];
    this.key = entry.key;
    this.primaryKey = entry.primaryKey;
    this.value = clone(entry.value);
    queueMicrotask(() => {
      if (!this.stopped) this.request.succeed(this);
    });
  }

  continue(key?: Key): void {
    void key;
    void this.direction;
    this.scheduleNext(1);
  }

  advance(count: number): void {
    this.scheduleNext(count);
  }

  stop(): void {
    this.stopped = true;
  }

  update(value: unknown): FakeRequest<Key> {
    const request = new FakeRequest<Key>();
    queueMicrotask(() => request.succeed(this.primaryKey));
    void value;
    return request;
  }

  delete(): FakeRequest<undefined> {
    const request = new FakeRequest<undefined>();
    queueMicrotask(() => request.succeed(undefined));
    return request;
  }
}

function sortedEntries(
  def: StoreDef,
  range: FakeIDBKeyRange | null | undefined,
  direction: string,
): { key: Key; primaryKey: Key; value: unknown }[] {
  const all = [...def.data.values()].sort((a, b) => compareKeys(a.key, b.key));
  const filtered =
    range instanceof FakeIDBKeyRange
      ? all.filter((entry) => range.includes(entry.key))
      : all;
  const entries = filtered.map((entry) => ({
    key: entry.key,
    primaryKey: entry.key,
    value: entry.value,
  }));
  if (direction === 'prev') entries.reverse();
  return entries;
}

function sortedIndexEntries(
  def: StoreDef,
  index: IndexDef,
  range: FakeIDBKeyRange | null | undefined,
  direction: string,
): { key: Key; primaryKey: Key; value: unknown }[] {
  const entries: { key: Key; primaryKey: Key; value: unknown }[] = [];
  for (const entry of def.data.values()) {
    const record = entry.value as Record<string, unknown>;
    const indexKey = record[index.keyPath] as Key;
    if (indexKey === undefined || indexKey === null) continue;
    if (range instanceof FakeIDBKeyRange && !range.includes(indexKey)) continue;
    entries.push({ key: indexKey, primaryKey: entry.key, value: entry.value });
  }
  entries.sort((a, b) => {
    const byIndex = compareKeys(a.key, b.key);
    return byIndex !== 0 ? byIndex : compareKeys(a.primaryKey, b.primaryKey);
  });
  if (direction === 'prev') entries.reverse();
  return entries;
}

class FakeIndex {
  readonly name: string;
  readonly keyPath: string;
  readonly unique: boolean;
  private readonly def: StoreDef;
  private readonly tx: FakeTransaction | null;

  constructor(def: StoreDef, index: IndexDef, tx: FakeTransaction | null) {
    this.def = def;
    this.name = index.name;
    this.keyPath = index.keyPath;
    this.unique = index.unique;
    this.tx = tx;
  }

  private withRequest<Result>(
    produce: () => Result,
  ): FakeRequest<Result> {
    const request = new FakeRequest<Result>(this.tx);
    this.tx?.trackStart();
    queueMicrotask(() => {
      try {
        request.succeed(produce());
      } catch (error) {
        request.fail(
          error instanceof DOMException
            ? error
            : new DOMException(String(error), 'DataError'),
        );
      } finally {
        this.tx?.trackEnd();
      }
    });
    return request;
  }

  private indexDef(): IndexDef {
    const def = this.def.indexes.get(this.name);
    if (!def) throw new DOMException('Index does not exist', 'NotFoundError');
    return def;
  }

  getAll(query?: Key | FakeIDBKeyRange | null): FakeRequest<unknown[]> {
    return this.withRequest(() =>
      sortedIndexEntries(
        this.def,
        this.indexDef(),
        query instanceof FakeIDBKeyRange ? query : null,
        'next',
      )
        .filter(
          (e) =>
            query instanceof FakeIDBKeyRange ||
            query === undefined ||
            query === null ||
            compareKeys(e.key, query as Key) === 0,
        )
        .map((e) => clone(e.value)),
    );
  }

  get(query: Key | FakeIDBKeyRange): FakeRequest<unknown> {
    return this.withRequest(() => {
      const def = this.indexDef();
      const range =
        query instanceof FakeIDBKeyRange ? query : FakeIDBKeyRange.only(query as Key);
      const hit = sortedIndexEntries(this.def, def, range, 'next')[0];
      return hit ? clone(hit.value) : undefined;
    });
  }

  count(query?: Key | FakeIDBKeyRange | null): FakeRequest<number> {
    return this.withRequest(() => this.getAll(query).result.length);
  }

  openCursor(
    range?: FakeIDBKeyRange | Key | null,
    direction = 'next',
  ): FakeRequest<FakeCursor | null> {
    const request = new FakeRequest<FakeCursor | null>(this.tx);
    this.tx?.trackStart();
    const entries = sortedIndexEntries(
      this.def,
      this.indexDef(),
      range instanceof FakeIDBKeyRange ? range : null,
      direction,
    ).filter(
      (e) =>
        range instanceof FakeIDBKeyRange ||
        range === undefined ||
        range === null ||
        compareKeys(e.key, range as Key) === 0,
    );
    queueMicrotask(() => {
      if (entries.length === 0) {
        request.succeed(null);
        this.tx?.trackEnd();
        return;
      }
      const cursor = new FakeCursor(entries, 0, direction, request);
      request.succeed(cursor);
      // The transaction stays pending until the cursor is exhausted;
      // Dexie calls stop() or continues to the null result.
      const originalSucceed = request.succeed.bind(request);
      request.succeed = (result) => {
        originalSucceed(result);
        if (result === null) this.tx?.trackEnd();
      };
    });
    return request;
  }
}

class FakeObjectStore {
  readonly name: string;
  readonly keyPath: string | null;
  readonly autoIncrement = false;
  readonly transaction: FakeTransaction | null;
  readonly indexNames: FakeObjectStoreNames;
  private readonly def: StoreDef;

  constructor(_db: FakeDatabase, def: StoreDef, tx: FakeTransaction | null) {
    void _db;
    this.def = def;
    this.name = def.name;
    this.keyPath = def.keyPath;
    this.transaction = tx;
    this.indexNames = new FakeObjectStoreNames(...def.indexes.keys());
  }

  createIndex(
    name: string,
    keyPath: string,
    options?: { unique?: boolean },
  ): FakeIndex {
    const index: IndexDef = {
      name,
      keyPath,
      unique: options?.unique ?? false,
    };
    this.def.indexes.set(name, index);
    this.indexNames.push(name);
    return new FakeIndex(this.def, index, this.transaction);
  }

  index(name: string): FakeIndex {
    const def = this.def.indexes.get(name);
    if (!def) {
      throw new DOMException(`Index "${name}" does not exist`, 'NotFoundError');
    }
    return new FakeIndex(this.def, def, this.transaction);
  }

  private withRequest<Result>(
    produce: () => Result,
    checkWritable = false,
  ): FakeRequest<Result> {
    const request = new FakeRequest<Result>(this.transaction);
    this.transaction?.trackStart();
    if (checkWritable && this.transaction?.mode === 'readonly') {
      const error = new DOMException(
        'Write attempted in a readonly transaction',
        'ReadOnlyError',
      );
      queueMicrotask(() => {
        request.fail(error);
        this.transaction?.trackEnd();
      });
      return request;
    }
    queueMicrotask(() => {
      try {
        request.succeed(produce());
      } catch (error) {
        request.fail(
          error instanceof DOMException
            ? error
            : new DOMException(String(error), 'DataError'),
        );
      } finally {
        this.transaction?.trackEnd();
      }
    });
    return request;
  }

  private keyFor(value: unknown, explicitKey?: Key): Key {
    if (explicitKey !== undefined) return explicitKey;
    if (this.def.keyPath === null) {
      throw new DOMException('No key path and no explicit key', 'DataError');
    }
    const key = (value as Record<string, unknown>)[this.def.keyPath];
    if (typeof key !== 'number' && typeof key !== 'string') {
      throw new DOMException('Invalid key', 'DataError');
    }
    return key;
  }

  put(value: unknown, key?: Key): FakeRequest<Key> {
    return this.withRequest(() => {
      const resolvedKey = this.keyFor(value, key);
      this.def.data.set(keyId(resolvedKey), {
        key: resolvedKey,
        value: clone(value),
      });
      return resolvedKey;
    }, true);
  }

  add(value: unknown, key?: Key): FakeRequest<Key> {
    return this.withRequest(() => {
      const resolvedKey = this.keyFor(value, key);
      if (this.def.data.has(keyId(resolvedKey))) {
        throw new DOMException('Key already exists', 'ConstraintError');
      }
      this.def.data.set(keyId(resolvedKey), {
        key: resolvedKey,
        value: clone(value),
      });
      return resolvedKey;
    }, true);
  }

  get(key: Key): FakeRequest<unknown> {
    return this.withRequest(() => {
      const entry = this.def.data.get(keyId(key));
      return entry ? clone(entry.value) : undefined;
    });
  }

  getAll(query?: Key | FakeIDBKeyRange | null): FakeRequest<unknown[]> {
    return this.withRequest(() => {
      const range =
        query instanceof FakeIDBKeyRange ? query : null;
      return sortedEntries(this.def, range, 'next')
        .filter(
          (e) =>
            query instanceof FakeIDBKeyRange ||
            query === undefined ||
            query === null ||
            compareKeys(e.key, query as Key) === 0,
        )
        .map((e) => clone(e.value));
    });
  }

  getAllKeys(query?: Key | FakeIDBKeyRange | null): FakeRequest<Key[]> {
    return this.withRequest(() => {
      const range = query instanceof FakeIDBKeyRange ? query : null;
      return sortedEntries(this.def, range, 'next').map((e) => e.key);
    });
  }

  delete(key: Key): FakeRequest<undefined> {
    return this.withRequest(() => {
      this.def.data.delete(keyId(key));
      return undefined;
    }, true);
  }

  clear(): FakeRequest<undefined> {
    return this.withRequest(() => {
      this.def.data.clear();
      return undefined;
    }, true);
  }

  count(query?: Key | FakeIDBKeyRange | null): FakeRequest<number> {
    return this.withRequest(() => {
      const range = query instanceof FakeIDBKeyRange ? query : null;
      return sortedEntries(this.def, range, 'next').filter(
        (e) =>
          query instanceof FakeIDBKeyRange ||
          query === undefined ||
          query === null ||
          compareKeys(e.key, query as Key) === 0,
      ).length;
    });
  }

  openCursor(
    range?: FakeIDBKeyRange | Key | null,
    direction = 'next',
  ): FakeRequest<FakeCursor | null> {
    const request = new FakeRequest<FakeCursor | null>(this.transaction);
    this.transaction?.trackStart();
    const entries = sortedEntries(
      this.def,
      range instanceof FakeIDBKeyRange ? range : null,
      direction,
    ).filter(
      (e) =>
        range instanceof FakeIDBKeyRange ||
        range === undefined ||
        range === null ||
        compareKeys(e.key, range as Key) === 0,
    );
    queueMicrotask(() => {
      if (entries.length === 0) {
        request.succeed(null);
        this.transaction?.trackEnd();
        return;
      }
      const cursor = new FakeCursor(entries, 0, direction, request);
      request.succeed(cursor);
      const originalSucceed = request.succeed.bind(request);
      request.succeed = (result) => {
        originalSucceed(result);
        if (result === null) this.transaction?.trackEnd();
      };
    });
    return request;
  }

  openKeyCursor(): FakeRequest<FakeCursor | null> {
    return this.openCursor();
  }
}

class FakeDatabase {
  readonly name: string;
  version: number;
  onversionchange: IDBHandler = null;
  onclose: IDBHandler = null;
  readonly def: DbDef;
  private closed = false;

  constructor(name: string, def: DbDef) {
    this.name = name;
    this.def = def;
    this.version = def.version;
  }

  get objectStoreNames(): FakeObjectStoreNames {
    return new FakeObjectStoreNames(...this.def.stores.keys());
  }

  createObjectStore(
    name: string,
    options?: { keyPath?: string | null; autoIncrement?: boolean },
  ): FakeObjectStore {
    void options?.autoIncrement;
    if (this.def.stores.has(name)) {
      throw new DOMException(`Store "${name}" already exists`, 'InvalidStateError');
    }
    const def: StoreDef = {
      name,
      keyPath: options?.keyPath ?? null,
      data: new Map(),
      indexes: new Map(),
    };
    this.def.stores.set(name, def);
    return new FakeObjectStore(this, def, null);
  }

  deleteObjectStore(name: string): void {
    if (!this.def.stores.delete(name)) {
      throw new DOMException(`Store "${name}" does not exist`, 'NotFoundError');
    }
  }

  transaction(
    storeNames: string | string[],
    mode: IDBTransactionMode = 'readonly',
  ): FakeTransaction {
    const names = Array.isArray(storeNames) ? storeNames : [storeNames];
    for (const name of names) {
      if (!this.def.stores.has(name)) {
        throw new DOMException(`Store "${name}" does not exist`, 'NotFoundError');
      }
    }
    return new FakeTransaction(this, mode);
  }

  close(): void {
    this.closed = true;
  }

  get isClosed(): boolean {
    return this.closed;
  }
}

class FakeOpenDBRequest extends FakeRequest<FakeDatabase> {}

class FakeFactory {
  open(name: string, version?: number): FakeOpenDBRequest {
    const request = new FakeOpenDBRequest();
    queueMicrotask(() => {
      let def = registry.get(name);
      const oldVersion = def?.version ?? 0;
      const newVersion = version ?? (def ? def.version : 1);
      if (def && version !== undefined && version < def.version) {
        request.fail(
          new DOMException('Requested version is lower than existing', 'VersionError'),
        );
        return;
      }
      if (!def) {
        def = { version: newVersion, stores: new Map() };
        registry.set(name, def);
      }
      def.version = newVersion;
      const db = new FakeDatabase(name, def);
      request.result = db;
      if (!def.stores.size || oldVersion < newVersion) {
        const requiresUpgrade = oldVersion < newVersion;
        if (requiresUpgrade) {
          const tx = new FakeTransaction(db, 'versionchange');
          request.transaction = tx;
          request.dispatch('upgradeneeded', {
            oldVersion,
            newVersion,
            transaction: tx,
          });
          // Upgrade transactions created by Dexie complete implicitly.
          void tx;
        }
      }
      request.succeed(db);
    });
    return request;
  }

  deleteDatabase(name: string): FakeRequest<undefined> {
    const request = new FakeRequest<undefined>();
    queueMicrotask(() => {
      registry.delete(name);
      request.succeed(undefined);
    });
    return request;
  }

  databases(): Promise<{ name: string; version: number }[]> {
    return Promise.resolve(
      [...registry.entries()].map(([name, def]) => ({
        name,
        version: def.version,
      })),
    );
  }
}

let installed = false;

export function installFakeIndexedDB(): void {
  if (installed) return;
  installed = true;
  const global = globalThis as Record<string, unknown>;
  if (typeof global.indexedDB === 'undefined') {
    global.indexedDB = new FakeFactory();
  }
  if (typeof global.IDBKeyRange === 'undefined') {
    global.IDBKeyRange = FakeIDBKeyRange;
  }
}
