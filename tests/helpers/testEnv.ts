import type {
  AdaExpense,
  AdaIncidentAdvance,
  AdaMember,
  AdaMutualAidPayout,
  AdaPayment,
  AdaPenalty,
  AdaSettings,
  AdaTrip,
} from '../../src/types/ada';
import {mergeRecordFields} from '../../src/utils/syncMerge';

// ============================================================================
// 1. Faithful In-Memory IndexedDB Mock (Multi-PC Partitionable)
// ============================================================================

type StoreMap = Map<string, Map<string, unknown>>;

class MockIDBRequest<T = unknown> {
  result!: T;
  error: Error | null = null;
  onsuccess: ((ev: {target: MockIDBRequest<T>}) => void) | null = null;
  onerror: ((ev: {target: MockIDBRequest<T>}) => void) | null = null;
  onupgradeneeded: ((ev: {target: MockIDBRequest<T>}) => void) | null = null;

  _succeed(val: T) {
    this.result = val;
    queueMicrotask(() => {
      this.onsuccess?.({target: this});
    });
  }

  _fail(err: Error) {
    this.error = err;
    queueMicrotask(() => {
      this.onerror?.({target: this});
    });
  }
}

class MockIDBObjectStore {
  private map: Map<string, unknown>;
  private keyPath: string;
  private tx: MockIDBTransaction;

  constructor(map: Map<string, unknown>, keyPath: string, tx: MockIDBTransaction) {
    this.map = map;
    this.keyPath = keyPath;
    this.tx = tx;
  }

  put(value: Record<string, unknown>): MockIDBRequest<IDBValidKey> {
    const req = new MockIDBRequest<IDBValidKey>();
    const clone = structuredClone(value);
    const key = String(clone[this.keyPath] ?? '');
    if (!key) {
      queueMicrotask(() => req._fail(new Error(`Missing keyPath "${this.keyPath}"`)));
      return req;
    }
    this.map.set(key, clone);
    this.tx._scheduleComplete();
    req._succeed(key);
    return req;
  }

  getAll(): MockIDBRequest<unknown[]> {
    const req = new MockIDBRequest<unknown[]>();
    const values = Array.from(this.map.values()).map((v) => structuredClone(v));
    this.tx._scheduleComplete();
    req._succeed(values);
    return req;
  }

  count(): MockIDBRequest<number> {
    const req = new MockIDBRequest<number>();
    this.tx._scheduleComplete();
    req._succeed(this.map.size);
    return req;
  }

  clear(): MockIDBRequest<undefined> {
    const req = new MockIDBRequest<undefined>();
    this.map.clear();
    this.tx._scheduleComplete();
    req._succeed(undefined);
    return req;
  }

  delete(key: string): MockIDBRequest<undefined> {
    const req = new MockIDBRequest<undefined>();
    this.map.delete(String(key));
    this.tx._scheduleComplete();
    req._succeed(undefined);
    return req;
  }
}

class MockIDBTransaction {
  private stores: StoreMap;
  private keyPaths: Map<string, string>;
  oncomplete: (() => void) | null = null;
  onerror: ((ev: {target: {error: Error | null}}) => void) | null = null;
  error: Error | null = null;
  private scheduled = false;

  constructor(stores: StoreMap, keyPaths: Map<string, string>) {
    this.stores = stores;
    this.keyPaths = keyPaths;
  }

  objectStore(name: string): MockIDBObjectStore {
    let map = this.stores.get(name);
    if (!map) {
      map = new Map();
      this.stores.set(name, map);
    }
    const keyPath = this.keyPaths.get(name) || 'id';
    return new MockIDBObjectStore(map, keyPath, this);
  }

  _scheduleComplete() {
    if (this.scheduled) return;
    this.scheduled = true;
    setTimeout(() => {
      this.oncomplete?.();
    }, 0);
  }
}

class MockIDBDatabase {
  private stores: StoreMap;
  private keyPaths: Map<string, string>;
  objectStoreNames: {
    contains: (name: string) => boolean;
  };

  constructor(stores: StoreMap, keyPaths: Map<string, string>) {
    this.stores = stores;
    this.keyPaths = keyPaths;
    this.objectStoreNames = {
      contains: (name: string) => this.stores.has(name),
    };
  }

  createObjectStore(name: string, options?: {keyPath?: string}) {
    if (!this.stores.has(name)) {
      this.stores.set(name, new Map());
    }
    this.keyPaths.set(name, options?.keyPath || 'id');
    return this.stores.get(name);
  }

  transaction(_storeNames: string | string[], _mode?: string): MockIDBTransaction {
    return new MockIDBTransaction(this.stores, this.keyPaths);
  }

  close() {
    // no-op in memory
  }
}

export interface MockPcDatabaseState {
  stores: StoreMap;
  keyPaths: Map<string, string>;
  localStorageData: Map<string, string>;
}

export function createPcDatabaseState(): MockPcDatabaseState {
  return {
    stores: new Map(),
    keyPaths: new Map(),
    localStorageData: new Map(),
  };
}

let activePcState: MockPcDatabaseState = createPcDatabaseState();

export function usePcDatabaseState(state: MockPcDatabaseState) {
  activePcState = state;
}

export function resetMockIndexedDb() {
  activePcState = createPcDatabaseState();
}

// ============================================================================
// 2. Canvas2D, PNG Binary & Blob Download Capture Mocks
// ============================================================================

export interface CapturedDownload {
  filename: string;
  blob: Blob;
  mimeType: string;
  size: number;
  text: () => Promise<string>;
  bytes: () => Promise<Uint8Array>;
}

const capturedDownloads: CapturedDownload[] = [];
const blobUrlRegistry = new Map<string, Blob>();
let blobUrlCounter = 1;

export function getDownloadedFiles(): CapturedDownload[] {
  return capturedDownloads;
}

export function clearDownloadedFiles() {
  capturedDownloads.length = 0;
  blobUrlRegistry.clear();
}

// Minimal valid 1x1 transparent PNG bytes:
// Signature (8) + IHDR chunk (25) + IDAT chunk (22) + IEND chunk (12) = 67 bytes
const MINIMAL_VALID_PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89,
  0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41, 0x54,
  0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00, 0x05,
  0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4,
  0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44,
  0xae, 0x42, 0x60, 0x82,
]);

function createMockCanvasContext() {
  const gradient = {addColorStop: () => {}};
  const noop = () => {};
  const ctx: Record<string, unknown> = {
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    font: '12px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    shadowColor: 'transparent',
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    imageSmoothingEnabled: true,
    imageSmoothingQuality: 'high',
    save: noop,
    restore: noop,
    scale: noop,
    rotate: noop,
    translate: noop,
    transform: noop,
    setTransform: noop,
    resetTransform: noop,
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
    fillRect: noop,
    strokeRect: noop,
    clearRect: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    arc: noop,
    arcTo: noop,
    ellipse: noop,
    rect: noop,
    roundRect: noop,
    fill: noop,
    stroke: noop,
    clip: noop,
    setLineDash: noop,
    drawImage: noop,
    fillText: noop,
    strokeText: noop,
    measureText: (text: string) => ({width: String(text || '').length * 7}),
  };
  return ctx;
}

class MockCanvasElement {
  width = 300;
  height = 150;
  private _ctx = createMockCanvasContext();

  getContext(type: string) {
    if (type === '2d') return this._ctx;
    return null;
  }

  toDataURL(mimeType = 'image/png') {
    const cleanMime = mimeType === 'image/jpeg' ? 'image/jpeg' : 'image/png';
    return `data:${cleanMime};base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=`;
  }

  toBlob(cb: (blob: Blob | null) => void, mimeType = 'image/png') {
    const bytes = new Uint8Array(MINIMAL_VALID_PNG);
    queueMicrotask(() => {
      cb(new Blob([bytes], {type: mimeType}));
    });
  }
}

class MockAnchorElement {
  href = '';
  download = '';
  click() {
    const blob = blobUrlRegistry.get(this.href);
    if (blob) {
      capturedDownloads.push({
        filename: this.download,
        blob,
        mimeType: blob.type,
        size: blob.size,
        text: () => blob.text(),
        bytes: async () => new Uint8Array(await blob.arrayBuffer()),
      });
    }
  }
}

class MockImage {
  width = 1600;
  height = 1200;
  crossOrigin = '';
  onload: (() => void) | null = null;
  onerror: ((err?: unknown) => void) | null = null;
  private _src = '';

  get src() {
    return this._src;
  }

  set src(val: string) {
    this._src = val;
    queueMicrotask(() => {
      if (val.includes('broken')) {
        this.onerror?.(new Error('Broken image'));
      } else {
        this.onload?.();
      }
    });
  }
}

class MockFileReader {
  result: string | ArrayBuffer | null = null;
  onload: (() => void) | null = null;
  onerror: ((err?: unknown) => void) | null = null;

  readAsDataURL(blob: Blob) {
    blob
      .arrayBuffer()
      .then((buf) => {
        const b64 = Buffer.from(buf).toString('base64');
        this.result = `data:${blob.type || 'application/octet-stream'};base64,${b64}`;
        this.onload?.();
      })
      .catch((err) => {
        this.onerror?.(err);
      });
  }
}

let installed = false;
const originalFetch = globalThis.fetch;

export function installTestGlobals() {
  if (installed) return;
  installed = true;

  Object.defineProperty(globalThis, 'indexedDB', {
    configurable: true,
    value: {
      open: (_name: string, _version?: number) => {
        const state = activePcState;
        const req = new MockIDBRequest<MockIDBDatabase>();
        const db = new MockIDBDatabase(state.stores, state.keyPaths);
        queueMicrotask(() => {
          req.result = db;
          req.onupgradeneeded?.({target: req});
          req.onsuccess?.({target: req});
        });
        return req;
      },
    },
  });

  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => activePcState.localStorageData.get(k) ?? null,
      setItem: (k: string, v: string) => {
        activePcState.localStorageData.set(k, String(v));
      },
      removeItem: (k: string) => {
        activePcState.localStorageData.delete(k);
      },
      clear: () => {
        activePcState.localStorageData.clear();
      },
    },
  });

  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      onLine: true,
    },
  });

  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: globalThis,
  });

  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      fonts: {ready: Promise.resolve()},
      body: {
        appendChild: () => {},
        removeChild: () => {},
      },
      createElement: (tag: string) => {
        if (tag === 'canvas') return new MockCanvasElement();
        if (tag === 'a') return new MockAnchorElement();
        return {};
      },
    },
  });

  Object.defineProperty(globalThis, 'Image', {
    configurable: true,
    value: MockImage,
  });

  Object.defineProperty(globalThis, 'FileReader', {
    configurable: true,
    value: MockFileReader,
  });

  URL.createObjectURL = (blob: Blob) => {
    const url = `blob:test/${blobUrlCounter++}`;
    blobUrlRegistry.set(url, blob);
    return url;
  };
  URL.revokeObjectURL = (url: string) => {
    blobUrlRegistry.delete(url);
  };
}

export function setNavigatorOnline(online: boolean) {
  (globalThis.navigator as {onLine: boolean}).onLine = online;
}

export function restoreFetch() {
  globalThis.fetch = originalFetch;
}

// ============================================================================
// 3. Simulated Stateful Supabase RPC Backend (Mirrors supabase/schema.sql)
// ============================================================================

export interface SimulatedSupabaseServerOptions {
  syncKey?: string;
}

export interface SimulatedSupabaseRpcLog {
  fn: string;
  payloadBytes: number;
  memberCount: number;
}

export function createSimulatedSupabaseServer(options: SimulatedSupabaseServerOptions = {}) {
  const validSyncKey = options.syncKey ?? 'ada-office-secret';
  const rpcLogs: SimulatedSupabaseRpcLog[] = [];
  const resetPasswordMemberIdsLog: string[] = [];

  const db = {
    members: new Map<string, AdaMember>(),
    payments: new Map<string, AdaPayment>(),
    penalties: new Map<string, AdaPenalty>(),
    expenses: new Map<string, AdaExpense>(),
    trips: new Map<string, AdaTrip>(),
    mutualAid: new Map<string, AdaMutualAidPayout>(),
    incidents: new Map<string, AdaIncidentAdvance>(),
    settings: null as AdaSettings | null,
  };

  function resolveMemberCodeCollisions(incoming: AdaMember): AdaMember {
    if (incoming.deletedAt) return incoming;
    const requestedCode = String(incoming.memberId || '').trim();
    if (!requestedCode) return incoming;

    const collision = Array.from(db.members.values()).find(
      (existing) =>
        existing.id !== incoming.id &&
        !existing.deletedAt &&
        existing.memberId.trim().toUpperCase() === requestedCode.toUpperCase()
    );
    if (!collision) return incoming;

    const usedNumbers = new Set<number>();
    for (const m of db.members.values()) {
      if (m.deletedAt) continue;
      const match = m.memberId.trim().toUpperCase().match(/^ADA-(\d+)$/);
      if (match) usedNumbers.add(parseInt(match[1], 10));
    }
    let nextNum = 1;
    while (usedNumbers.has(nextNum)) nextNum += 1;
    return {
      ...incoming,
      memberId: `ADA-${String(nextNum).padStart(4, '0')}`,
    };
  }

  function upsertEntityMap<
    T extends {id: string; createdAt?: string; updatedAt?: string; fieldTimestamps?: Record<string, string>},
  >(map: Map<string, T>, items: T[] | undefined, isMember = false): number {
    if (!Array.isArray(items)) return 0;
    let count = 0;
    for (const rawItem of items) {
      let item = rawItem;
      if (isMember) {
        item = resolveMemberCodeCollisions(item as unknown as AdaMember) as unknown as T;
      }
      const existing = map.get(item.id);
      if (!existing) {
        map.set(item.id, structuredClone(item));
      } else {
        const merged = mergeRecordFields(existing, item);
        map.set(item.id, structuredClone(merged));
      }
      count += 1;
    }
    return count;
  }

  const fetchMock: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.toString();
    const rawBody = typeof init?.body === 'string' ? init.body : '{}';
    const args = JSON.parse(rawBody) as {
      p_sync_key?: string;
      p_payload?: Record<string, unknown>;
    };

    if (args.p_sync_key !== validSyncKey) {
      return new Response(JSON.stringify({message: 'Invalid office sync secret.'}), {
        status: 400,
        headers: {'Content-Type': 'application/json'},
      });
    }

    if (url.endsWith('/rpc/office_sync_push')) {
      const payload = (args.p_payload ?? {}) as {
        members?: AdaMember[];
        payments?: AdaPayment[];
        penalties?: AdaPenalty[];
        expenses?: AdaExpense[];
        trips?: AdaTrip[];
        mutualAid?: AdaMutualAidPayout[];
        incidents?: AdaIncidentAdvance[];
        settings?: AdaSettings;
        resetPasswordMemberIds?: string[];
      };

      rpcLogs.push({
        fn: 'office_sync_push',
        payloadBytes: rawBody.length,
        memberCount: Array.isArray(payload.members) ? payload.members.length : 0,
      });

      let syncedCount = 0;
      syncedCount += upsertEntityMap(db.members, payload.members, true);
      syncedCount += upsertEntityMap(db.payments, payload.payments);
      syncedCount += upsertEntityMap(db.penalties, payload.penalties);
      syncedCount += upsertEntityMap(db.expenses, payload.expenses);
      syncedCount += upsertEntityMap(db.trips, payload.trips);
      syncedCount += upsertEntityMap(db.mutualAid, payload.mutualAid);
      syncedCount += upsertEntityMap(db.incidents, payload.incidents);

      if (payload.settings) {
        db.settings = db.settings
          ? mergeRecordFields(db.settings, payload.settings)
          : structuredClone(payload.settings);
        syncedCount += 1;
      }

      if (Array.isArray(payload.resetPasswordMemberIds)) {
        resetPasswordMemberIdsLog.push(...payload.resetPasswordMemberIds);
        syncedCount += payload.resetPasswordMemberIds.length;
      }

      return new Response(
        JSON.stringify({syncedCount, syncedAt: new Date().toISOString()}),
        {
          status: 200,
          headers: {'Content-Type': 'application/json'},
        }
      );
    }

    if (url.endsWith('/rpc/office_sync_pull')) {
      rpcLogs.push({
        fn: 'office_sync_pull',
        payloadBytes: rawBody.length,
        memberCount: db.members.size,
      });

      const snapshot = {
        members: Array.from(db.members.values()).map((m) => structuredClone(m)),
        payments: Array.from(db.payments.values()).map((p) => structuredClone(p)),
        penalties: Array.from(db.penalties.values()).map((p) => structuredClone(p)),
        expenses: Array.from(db.expenses.values()).map((e) => structuredClone(e)),
        trips: Array.from(db.trips.values()).map((t) => structuredClone(t)),
        mutualAid: Array.from(db.mutualAid.values()).map((a) => structuredClone(a)),
        incidents: Array.from(db.incidents.values()).map((i) => structuredClone(i)),
        settings: db.settings ? structuredClone(db.settings) : undefined,
      };
      return new Response(JSON.stringify(snapshot), {
        status: 200,
        headers: {'Content-Type': 'application/json'},
      });
    }

    return new Response(JSON.stringify({message: `Unexpected URL: ${url}`}), {
      status: 404,
      headers: {'Content-Type': 'application/json'},
    });
  };

  return {
    fetchMock,
    db,
    rpcLogs,
    resetPasswordMemberIdsLog,
  };
}
