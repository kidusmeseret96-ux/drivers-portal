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

  get(key: string): MockIDBRequest<unknown> {
    const req = new MockIDBRequest<unknown>();
    const val = this.map.get(String(key));
    this.tx._scheduleComplete();
    req._succeed(val === undefined ? undefined : structuredClone(val));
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
    return {
      createIndex: () => ({}),
    };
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

function stripMemberImagesForCommittee(m: AdaMember): AdaMember {
  const out = structuredClone(m);
  delete out.photoDataUrl;
  delete out.licenseImageDataUrl;
  delete out.insuranceImageDataUrl;
  delete out.faydaFrontDataUrl;
  delete out.faydaBackDataUrl;
  delete out.signatureDataUrl;
  if (out.spouse) {
    delete out.spouse.photoDataUrl;
    delete out.spouse.faydaFrontDataUrl;
    delete out.spouse.faydaBackDataUrl;
  }
  if (Array.isArray(out.children)) {
    out.children = out.children.map((c) => {
      const nextC = {...c};
      delete nextC.photoDataUrl;
      delete nextC.faydaFrontDataUrl;
      delete nextC.faydaBackDataUrl;
      return nextC;
    });
  }
  if (out.fieldTimestamps) {
    for (const k of [
      'photoDataUrl',
      'licenseImageDataUrl',
      'insuranceImageDataUrl',
      'faydaFrontDataUrl',
      'faydaBackDataUrl',
      'signatureDataUrl',
    ]) {
      delete out.fieldTimestamps[k];
    }
  }
  return out;
}

function stripPaymentImagesForCommittee(p: AdaPayment): AdaPayment {
  const out = structuredClone(p);
  if (out.proofImageDataUrl) {
    out.hasProofImage = true;
  }
  delete out.proofImageDataUrl;
  if (out.fieldTimestamps) {
    delete out.fieldTimestamps.proofImageDataUrl;
  }
  return out;
}

function stripSettingsImagesForCommittee(s: AdaSettings): AdaSettings {
  const out = structuredClone(s);
  delete out.logoDataUrl;
  delete out.officialStampDataUrl;
  delete out.chairmanSignatureDataUrl;
  for (const key of ['incomingCategories', 'outgoingCategories', 'penaltyPresets'] as const) {
    if (Array.isArray(out[key])) {
      out[key] = out[key].map((c) => {
        const nextC = {...c};
        delete nextC.attachmentDataUrl;
        return nextC;
      }) as never;
    }
  }
  if (out.fieldTimestamps) {
    delete out.fieldTimestamps.logoDataUrl;
    delete out.fieldTimestamps.officialStampDataUrl;
    delete out.fieldTimestamps.chairmanSignatureDataUrl;
  }
  return out;
}

function preserveMemberImages(existing: AdaMember, merged: AdaMember): AdaMember {
  const out = structuredClone(merged);
  for (const k of [
    'photoDataUrl',
    'licenseImageDataUrl',
    'insuranceImageDataUrl',
    'faydaFrontDataUrl',
    'faydaBackDataUrl',
    'signatureDataUrl',
  ] as const) {
    if (!out[k] && existing[k]) {
      out[k] = existing[k];
    }
  }
  if (out.spouse && existing.spouse) {
    for (const k of ['photoDataUrl', 'faydaFrontDataUrl', 'faydaBackDataUrl'] as const) {
      if (!out.spouse[k] && existing.spouse[k]) {
        out.spouse[k] = existing.spouse[k];
      }
    }
  }
  if (Array.isArray(out.children) && Array.isArray(existing.children)) {
    out.children = out.children.map((c) => {
      const prev = existing.children.find((pc) => pc.id === c.id);
      if (!prev) return c;
      return {
        ...c,
        photoDataUrl: c.photoDataUrl || prev.photoDataUrl,
        faydaFrontDataUrl: c.faydaFrontDataUrl || prev.faydaFrontDataUrl,
        faydaBackDataUrl: c.faydaBackDataUrl || prev.faydaBackDataUrl,
      };
    });
  }
  return out;
}

export function createSimulatedSupabaseServer(options: SimulatedSupabaseServerOptions = {}) {
  const validSyncKey = options.syncKey ?? 'ada-office-secret';
  const rpcLogs: SimulatedSupabaseRpcLog[] = [];
  const resetPasswordMemberIdsLog: string[] = [];
  const portalPasswordUpdatesLog: Array<{memberId: string; password: string}> = [];
  const revokedSessionTokens = new Set<string>();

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

  function resolveMemberCodeCollisions(incoming: AdaMember, authoritative = false): AdaMember {
    if (incoming.deletedAt) return incoming;
    const requestedCode = String(incoming.memberId || '').trim();
    if (!requestedCode) return incoming;

    const collisions = Array.from(db.members.values()).filter(
      (existing) =>
        existing.id !== incoming.id &&
        !existing.deletedAt &&
        existing.memberId.trim().toUpperCase() === requestedCode.toUpperCase()
    );
    if (collisions.length === 0) return incoming;

    if (authoritative) {
      for (const stale of collisions) {
        db.members.set(stale.id, {
          ...stale,
          memberId: `STALE-${requestedCode}-${stale.id.slice(-4)}`,
        });
      }
      return incoming;
    }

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
  >(map: Map<string, T>, items: T[] | undefined, isMember = false, authoritative = false): number {
    if (!Array.isArray(items)) return 0;
    let count = 0;
    for (const rawItem of items) {
      let item = rawItem;
      if (isMember) {
        item = resolveMemberCodeCollisions(item as unknown as AdaMember, authoritative) as unknown as T;
      }
      const existing = map.get(item.id);
      if (!existing || authoritative) {
        map.set(item.id, structuredClone(item));
      } else {
        const merged = mergeRecordFields(existing, item);
        map.set(item.id, structuredClone(merged));
      }
      count += 1;
    }
    return count;
  }

  function isFullAccessRole(role: string): boolean {
    const fullRoles = db.settings?.portalFullAccessRoles;
    if (Array.isArray(fullRoles)) {
      return fullRoles.some((r) => r.trim().toLowerCase() === role.trim().toLowerCase());
    }
    return role.trim().toLowerCase() !== 'member';
  }

  const fetchMock: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.toString();
    const rawBody = typeof init?.body === 'string' ? init.body : '{}';
    const args = JSON.parse(rawBody) as {
      p_sync_key?: string;
      p_payload?: Record<string, unknown>;
      p_token?: string;
      p_entity?: string;
      p_record?: Record<string, unknown>;
      p_since?: string | null;
      p_after_id?: string;
      p_limit?: number;
      p_record_id?: string;
      p_target_member_pk?: string;
      p_new_password?: string;
    };

    const resolveCaller = () => {
      const tok = String(args.p_token ?? '');
      if (!tok || revokedSessionTokens.has(tok)) return null;
      const m = db.members.get(tok);
      if (!m || m.deletedAt || m.status !== 'Active') return null;
      return m;
    };

    if (url.endsWith('/rpc/portal_get_workspace')) {
      const caller = resolveCaller();
      if (!caller) {
        return new Response(JSON.stringify({message: 'Unauthorized or expired session'}), {
          status: 401,
          headers: {'Content-Type': 'application/json'},
        });
      }
      const isFull = isFullAccessRole(caller.role);
      const workspace = isFull
        ? {
            isFullAccess: true,
            mustChangePassword: false,
            currentMember: stripMemberImagesForCommittee(caller),
            settings: db.settings ? stripSettingsImagesForCommittee(db.settings) : null,
            members: Array.from(db.members.values()).map(stripMemberImagesForCommittee),
            payments: Array.from(db.payments.values()).map(stripPaymentImagesForCommittee),
            penalties: Array.from(db.penalties.values()).map((p) => structuredClone(p)),
            expenses: Array.from(db.expenses.values()).map((e) => structuredClone(e)),
            trips: Array.from(db.trips.values()).map((t) => structuredClone(t)),
            mutualAid: Array.from(db.mutualAid.values()).map((a) => structuredClone(a)),
            incidents: Array.from(db.incidents.values()).map((i) => structuredClone(i)),
          }
        : {
            isFullAccess: false,
            mustChangePassword: false,
            currentMember: structuredClone(caller),
            settings: db.settings ? structuredClone(db.settings) : null,
            members: [structuredClone(caller)],
            payments: Array.from(db.payments.values())
              .filter((p) => p.memberId === caller.id)
              .map((p) => structuredClone(p)),
            penalties: Array.from(db.penalties.values())
              .filter((p) => p.memberId === caller.id)
              .map((p) => structuredClone(p)),
            expenses: [],
            trips: Array.from(db.trips.values())
              .filter((t) => t.memberId === caller.id)
              .map((t) => structuredClone(t)),
            mutualAid: Array.from(db.mutualAid.values())
              .filter((a) => a.memberId === caller.id)
              .map((a) => structuredClone(a)),
            incidents: Array.from(db.incidents.values())
              .filter((i) => i.memberId === caller.id)
              .map((i) => structuredClone(i)),
          };
      return new Response(JSON.stringify(workspace), {
        status: 200,
        headers: {'Content-Type': 'application/json'},
      });
    }

    if (url.endsWith('/rpc/portal_admin_mutate')) {
      const caller = db.members.get(String(args.p_token ?? ''));
      if (!caller || caller.deletedAt || caller.status !== 'Active' || !isFullAccessRole(caller.role)) {
        return new Response(JSON.stringify({message: 'Forbidden: Office role required'}), {
          status: 403,
          headers: {'Content-Type': 'application/json'},
        });
      }
      const entity = String(args.p_entity ?? '');
      const rec = (args.p_record ?? {}) as {id?: string};
      if (entity === 'members' && rec.id) {
        const incoming = rec as unknown as AdaMember;
        const existing = db.members.get(incoming.id);
        const merged = existing
          ? preserveMemberImages(existing, mergeRecordFields(existing, incoming))
          : incoming;
        db.members.set(merged.id, structuredClone(merged));
      } else if (entity === 'payments' && rec.id) {
        const incoming = rec as unknown as AdaPayment;
        const existing = db.payments.get(incoming.id);
        const merged = existing ? mergeRecordFields(existing, incoming) : incoming;
        if (existing?.proofImageDataUrl && !merged.proofImageDataUrl) {
          merged.proofImageDataUrl = existing.proofImageDataUrl;
        }
        db.payments.set(merged.id, structuredClone(merged));
      }
      return new Response(JSON.stringify({success: true, id: rec.id}), {
        status: 200,
        headers: {'Content-Type': 'application/json'},
      });
    }

    if (url.endsWith('/rpc/portal_admin_set_member_password')) {
      const caller = resolveCaller();
      if (!caller || !isFullAccessRole(caller.role)) {
        return new Response(JSON.stringify({message: 'Forbidden: Office role required'}), {
          status: 403,
          headers: {'Content-Type': 'application/json'},
        });
      }
      const pwd = String(args.p_new_password ?? '').trim();
      if (pwd.length < 4) {
        return new Response(JSON.stringify({message: 'Portal password must be at least 4 characters.'}), {
          status: 400,
          headers: {'Content-Type': 'application/json'},
        });
      }
      const targetId = String(args.p_target_member_pk ?? '');
      const target = db.members.get(targetId);
      if (!target) {
        return new Response(JSON.stringify({message: 'Member not found'}), {
          status: 404,
          headers: {'Content-Type': 'application/json'},
        });
      }
      portalPasswordUpdatesLog.push({memberId: target.id, password: pwd});
      revokedSessionTokens.add(target.id);
      return new Response(JSON.stringify({success: true}), {
        status: 200,
        headers: {'Content-Type': 'application/json'},
      });
    }

    if (url.endsWith('/rpc/portal_get_workspace_delta')) {
      const caller = resolveCaller();
      if (!caller) {
        return new Response(JSON.stringify({message: 'Unauthorized or expired session'}), {
          status: 401,
          headers: {'Content-Type': 'application/json'},
        });
      }
      const isFull = isFullAccessRole(caller.role);
      const sinceMs = args.p_since ? Date.parse(args.p_since) - 2000 : null;
      const matchesSince = (rec: {updatedAt?: string; createdAt?: string}) => {
        if (sinceMs === null) return true;
        const ts = Date.parse(rec.updatedAt || rec.createdAt || '');
        return Number.isNaN(ts) || ts >= sinceMs;
      };
      const memberScope = (memberId: string) => isFull || memberId === caller.id;

      const allMembers = Array.from(db.members.values()).filter((m) => memberScope(m.id));
      const allPayments = Array.from(db.payments.values()).filter((p) => memberScope(p.memberId));
      const allPenalties = Array.from(db.penalties.values()).filter((p) => memberScope(p.memberId));
      const allExpenses = isFull ? Array.from(db.expenses.values()) : [];
      const allTrips = Array.from(db.trips.values()).filter((t) => memberScope(t.memberId));
      const allMutualAid = Array.from(db.mutualAid.values()).filter((a) => memberScope(a.memberId));
      const allIncidents = Array.from(db.incidents.values()).filter((i) => memberScope(i.memberId));

      return new Response(
        JSON.stringify({
          isFullAccess: isFull,
          mustChangePassword: false,
          serverTime: new Date().toISOString(),
          hasDelta: sinceMs !== null,
          currentMember: stripMemberImagesForCommittee(caller),
          settings: db.settings ? stripSettingsImagesForCommittee(db.settings) : null,
          members: allMembers.filter(matchesSince).map(stripMemberImagesForCommittee),
          payments: allPayments.filter(matchesSince).map(stripPaymentImagesForCommittee),
          penalties: allPenalties.filter(matchesSince).map((p) => structuredClone(p)),
          expenses: allExpenses.filter(matchesSince).map((e) => structuredClone(e)),
          trips: allTrips.filter(matchesSince).map((t) => structuredClone(t)),
          mutualAid: allMutualAid.filter(matchesSince).map((a) => structuredClone(a)),
          incidents: allIncidents.filter(matchesSince).map((i) => structuredClone(i)),
          activeIds: {
            members: allMembers.map((m) => m.id),
            payments: allPayments.map((p) => p.id),
            penalties: allPenalties.map((p) => p.id),
            expenses: allExpenses.map((e) => e.id),
            trips: allTrips.map((t) => t.id),
            mutualAid: allMutualAid.map((a) => a.id),
            incidents: allIncidents.map((i) => i.id),
          },
        }),
        {status: 200, headers: {'Content-Type': 'application/json'}}
      );
    }

    if (url.endsWith('/rpc/portal_get_media_batch')) {
      const caller = resolveCaller();
      if (!caller) {
        return new Response(JSON.stringify({message: 'Unauthorized or expired session'}), {
          status: 401,
          headers: {'Content-Type': 'application/json'},
        });
      }
      const isFull = isFullAccessRole(caller.role);
      const entity = String(args.p_entity ?? 'members');
      const sinceMs = args.p_since ? Date.parse(args.p_since) - 2000 : null;
      const afterId = String(args.p_after_id ?? '');
      const limit = Math.min(Math.max(Number(args.p_limit ?? 6), 1), 25);

      const extractMemberMediaObj = (m: AdaMember) => {
        const media: Record<string, unknown> = {};
        for (const k of [
          'photoDataUrl',
          'licenseImageDataUrl',
          'insuranceImageDataUrl',
          'faydaFrontDataUrl',
          'faydaBackDataUrl',
          'signatureDataUrl',
        ] as const) {
          if (m[k]) media[k] = m[k];
        }
        return media;
      };

      if (entity === 'settings') {
        const media: Record<string, unknown> = {};
        if (db.settings?.logoDataUrl) media.logoDataUrl = db.settings.logoDataUrl;
        if (db.settings?.officialStampDataUrl) media.officialStampDataUrl = db.settings.officialStampDataUrl;
        if (db.settings?.chairmanSignatureDataUrl) {
          media.chairmanSignatureDataUrl = db.settings.chairmanSignatureDataUrl;
        }
        return new Response(
          JSON.stringify({
            entity: 'settings',
            items:
              Object.keys(media).length > 0
                ? [{id: 'primary', updatedAt: db.settings?.updatedAt || new Date().toISOString(), media}]
                : [],
            hasMore: false,
            nextCursor: '',
            serverTime: new Date().toISOString(),
          }),
          {status: 200, headers: {'Content-Type': 'application/json'}}
        );
      }

      if (entity === 'members') {
        const rows = Array.from(db.members.values())
          .filter((m) => (isFull || m.id === caller.id) && m.id > afterId)
          .filter((m) => {
            if (sinceMs === null) return true;
            const ts = Date.parse(m.updatedAt || m.createdAt || '');
            return Number.isNaN(ts) || ts >= sinceMs;
          })
          .sort((a, b) => a.id.localeCompare(b.id));
        const hasMore = rows.length > limit;
        const page = rows.slice(0, limit);
        const nextCursor = page.length > 0 ? page[page.length - 1].id : '';
        const items = page
          .map((m) => ({
            id: m.id,
            updatedAt: m.updatedAt || m.createdAt,
            media: extractMemberMediaObj(m),
          }))
          .filter((x) => Object.keys(x.media).length > 0);
        return new Response(
          JSON.stringify({
            entity: 'members',
            items,
            hasMore,
            nextCursor,
            serverTime: new Date().toISOString(),
          }),
          {status: 200, headers: {'Content-Type': 'application/json'}}
        );
      }

      if (entity === 'payments') {
        const rows = Array.from(db.payments.values())
          .filter((p) => (isFull || p.memberId === caller.id) && p.id > afterId)
          .filter((p) => {
            if (sinceMs === null) return true;
            const ts = Date.parse(p.updatedAt || p.createdAt || '');
            return Number.isNaN(ts) || ts >= sinceMs;
          })
          .sort((a, b) => a.id.localeCompare(b.id));
        const hasMore = rows.length > limit;
        const page = rows.slice(0, limit);
        const nextCursor = page.length > 0 ? page[page.length - 1].id : '';
        const items = page
          .filter((p) => Boolean(p.proofImageDataUrl))
          .map((p) => ({
            id: p.id,
            updatedAt: p.updatedAt || p.createdAt,
            media: {proofImageDataUrl: p.proofImageDataUrl},
          }));
        return new Response(
          JSON.stringify({
            entity: 'payments',
            items,
            hasMore,
            nextCursor,
            serverTime: new Date().toISOString(),
          }),
          {status: 200, headers: {'Content-Type': 'application/json'}}
        );
      }
    }

    if (url.endsWith('/rpc/portal_get_record_media')) {
      const caller = resolveCaller();
      if (!caller) {
        return new Response(JSON.stringify({message: 'Unauthorized or expired session'}), {
          status: 401,
          headers: {'Content-Type': 'application/json'},
        });
      }
      const isFull = isFullAccessRole(caller.role);
      const entity = String(args.p_entity ?? '');
      const recordId = String(args.p_record_id ?? '');
      if (entity === 'members') {
        if (!isFull && recordId !== caller.id) {
          return new Response(JSON.stringify({message: 'Forbidden: Office role required'}), {
            status: 403,
            headers: {'Content-Type': 'application/json'},
          });
        }
        const m = db.members.get(recordId);
        const media: Record<string, unknown> = {};
        if (m?.photoDataUrl) media.photoDataUrl = m.photoDataUrl;
        if (m?.faydaFrontDataUrl) media.faydaFrontDataUrl = m.faydaFrontDataUrl;
        return new Response(
          JSON.stringify({entity: 'members', id: recordId, updatedAt: m?.updatedAt, media}),
          {status: 200, headers: {'Content-Type': 'application/json'}}
        );
      }
      if (entity === 'payments') {
        const p = db.payments.get(recordId);
        if (!isFull && p?.memberId !== caller.id) {
          return new Response(JSON.stringify({message: 'Forbidden: Office role required'}), {
            status: 403,
            headers: {'Content-Type': 'application/json'},
          });
        }
        return new Response(
          JSON.stringify({
            entity: 'payments',
            id: recordId,
            updatedAt: p?.updatedAt,
            media: p?.proofImageDataUrl ? {proofImageDataUrl: p.proofImageDataUrl} : {},
          }),
          {status: 200, headers: {'Content-Type': 'application/json'}}
        );
      }
    }

    if (args.p_sync_key !== validSyncKey) {
      return new Response(JSON.stringify({message: 'Invalid office sync secret.'}), {
        status: 400,
        headers: {'Content-Type': 'application/json'},
      });
    }

    if (url.endsWith('/rpc/office_sync_push')) {
      const payload = (args.p_payload ?? {}) as {
        authoritative?: boolean;
        members?: AdaMember[];
        payments?: AdaPayment[];
        penalties?: AdaPenalty[];
        expenses?: AdaExpense[];
        trips?: AdaTrip[];
        mutualAid?: AdaMutualAidPayout[];
        incidents?: AdaIncidentAdvance[];
        settings?: AdaSettings;
        resetPasswordMemberIds?: string[];
        portalPasswordUpdates?: Array<{memberId: string; password: string}>;
      };
      const isAuthoritative = Boolean(payload.authoritative);

      rpcLogs.push({
        fn: 'office_sync_push',
        payloadBytes: rawBody.length,
        memberCount: Array.isArray(payload.members) ? payload.members.length : 0,
      });

      let syncedCount = 0;
      syncedCount += upsertEntityMap(db.members, payload.members, true, isAuthoritative);
      syncedCount += upsertEntityMap(db.payments, payload.payments, false, isAuthoritative);
      syncedCount += upsertEntityMap(db.penalties, payload.penalties, false, isAuthoritative);
      syncedCount += upsertEntityMap(db.expenses, payload.expenses, false, isAuthoritative);
      syncedCount += upsertEntityMap(db.trips, payload.trips, false, isAuthoritative);
      syncedCount += upsertEntityMap(db.mutualAid, payload.mutualAid, false, isAuthoritative);
      syncedCount += upsertEntityMap(db.incidents, payload.incidents, false, isAuthoritative);

      if (payload.settings) {
        db.settings =
          db.settings && !isAuthoritative
            ? mergeRecordFields(db.settings, payload.settings)
            : structuredClone(payload.settings);
        syncedCount += 1;
      }

      if (Array.isArray(payload.resetPasswordMemberIds)) {
        resetPasswordMemberIdsLog.push(...payload.resetPasswordMemberIds);
        syncedCount += payload.resetPasswordMemberIds.length;
      }

      if (Array.isArray(payload.portalPasswordUpdates)) {
        for (const item of payload.portalPasswordUpdates) {
          if (String(item.password || '').trim().length < 4) {
            return new Response(
              JSON.stringify({message: 'Portal password must be at least 4 characters.'}),
              {
                status: 400,
                headers: {'Content-Type': 'application/json'},
              }
            );
          }
          portalPasswordUpdatesLog.push({
            memberId: String(item.memberId),
            password: String(item.password),
          });
          syncedCount += 1;
        }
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
    portalPasswordUpdatesLog,
    revokedSessionTokens,
  };
}
