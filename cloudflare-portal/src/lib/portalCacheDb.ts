import {DEFAULT_ADA_SETTINGS} from '../db/adaSeed';
import type {
  AdaExpense,
  AdaIncidentAdvance,
  AdaMember,
  AdaMutualAidPayout,
  AdaPayment,
  AdaPenalty,
  AdaSettings,
  AdaTrip,
} from '../types/ada';
import type {
  PortalActiveIds,
  PortalBranding,
  PortalEntity,
  PortalMediaBatchItem,
  PortalSession,
  PortalWorkspace,
  PortalWorkspaceDelta,
} from './supabasePortal';

const CACHE_DB_NAME = 'ADAPortalCacheDB';
const CACHE_DB_VERSION = 2;
const PORTAL_SESSION_STORAGE_KEY = 'routeledger_portal_session';

const ENTITY_STORES = [
  'members',
  'payments',
  'penalties',
  'expenses',
  'trips',
  'mutualAid',
  'incidents',
  'settings',
] as const;

const ALL_STORES = [...ENTITY_STORES, 'media', 'meta', 'outbox'] as const;

export type MediaEntity = 'members' | 'payments' | 'settings';

export interface MemberMediaPayload {
  photoDataUrl?: string;
  licenseImageDataUrl?: string;
  insuranceImageDataUrl?: string;
  faydaFrontDataUrl?: string;
  faydaBackDataUrl?: string;
  signatureDataUrl?: string;
  spouseImages?: {
    photoDataUrl?: string;
    faydaFrontDataUrl?: string;
    faydaBackDataUrl?: string;
  };
  childrenImages?: Record<
    string,
    {
      photoDataUrl?: string;
      faydaFrontDataUrl?: string;
      faydaBackDataUrl?: string;
    }
  >;
}

export interface PaymentMediaPayload {
  proofImageDataUrl?: string;
}

export interface SettingsMediaPayload {
  logoDataUrl?: string;
  officialStampDataUrl?: string;
  chairmanSignatureDataUrl?: string;
  categoryAttachments?: Record<string, string>;
}

export type AnyMediaPayload =
  | MemberMediaPayload
  | PaymentMediaPayload
  | SettingsMediaPayload
  | Record<string, unknown>;

export interface MediaCacheEntry {
  cacheKey: string;
  entity: MediaEntity;
  recordId: string;
  updatedAt?: string;
  media: AnyMediaPayload;
}

export interface PortalSyncMeta {
  key: 'syncState';
  ownerMemberPk: string;
  isFullAccess: boolean;
  mustChangePassword: boolean;
  currentMemberId: string;
  lastTextSyncAt: string | null;
  lastMediaSyncAt: string | null;
  mediaBackfillComplete: boolean;
  mediaCursorEntity: MediaEntity | null;
  mediaCursorAfterId: string;
  updatedAt: string;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openCacheDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(CACHE_DB_NAME, CACHE_DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          for (const storeName of ENTITY_STORES) {
            if (!db.objectStoreNames.contains(storeName)) {
              db.createObjectStore(storeName, {keyPath: 'id'});
            }
          }
          if (!db.objectStoreNames.contains('media')) {
            const mediaStore = db.createObjectStore('media', {keyPath: 'cacheKey'});
            mediaStore.createIndex('entity', 'entity', {unique: false});
          }
          if (!db.objectStoreNames.contains('meta')) {
            db.createObjectStore('meta', {keyPath: 'key'});
          }
          if (!db.objectStoreNames.contains('outbox')) {
            db.createObjectStore('outbox', {keyPath: 'queueId'});
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
  return dbPromise;
}

function idbGet<T>(storeName: (typeof ALL_STORES)[number], key: IDBValidKey): Promise<T | null> {
  return openCacheDb().then(
    (db) =>
      new Promise((resolve) => {
        if (!db) {
          resolve(null);
          return;
        }
        try {
          const tx = db.transaction(storeName, 'readonly');
          const req = tx.objectStore(storeName).get(key);
          req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      })
  );
}

function idbGetAll<T>(storeName: (typeof ALL_STORES)[number]): Promise<T[]> {
  return openCacheDb().then(
    (db) =>
      new Promise((resolve) => {
        if (!db) {
          resolve([]);
          return;
        }
        try {
          const tx = db.transaction(storeName, 'readonly');
          const req = tx.objectStore(storeName).getAll();
          req.onsuccess = () => resolve((req.result as T[] | undefined) ?? []);
          req.onerror = () => resolve([]);
        } catch {
          resolve([]);
        }
      })
  );
}

function idbPut(storeName: (typeof ALL_STORES)[number], value: unknown): Promise<void> {
  return openCacheDb().then(
    (db) =>
      new Promise((resolve) => {
        if (!db) {
          resolve();
          return;
        }
        try {
          const tx = db.transaction(storeName, 'readwrite');
          tx.objectStore(storeName).put(value);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      })
  );
}

function idbPutMany(
  storeName: (typeof ALL_STORES)[number],
  values: unknown[]
): Promise<void> {
  if (values.length === 0) return Promise.resolve();
  return openCacheDb().then(
    (db) =>
      new Promise((resolve) => {
        if (!db) {
          resolve();
          return;
        }
        try {
          const tx = db.transaction(storeName, 'readwrite');
          const store = tx.objectStore(storeName);
          for (const v of values) {
            store.put(v);
          }
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      })
  );
}

function idbDeleteMany(
  storeName: (typeof ALL_STORES)[number],
  keys: IDBValidKey[]
): Promise<void> {
  if (keys.length === 0) return Promise.resolve();
  return openCacheDb().then(
    (db) =>
      new Promise((resolve) => {
        if (!db) {
          resolve();
          return;
        }
        try {
          const tx = db.transaction(storeName, 'readwrite');
          const store = tx.objectStore(storeName);
          for (const k of keys) {
            store.delete(k);
          }
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      })
  );
}

export async function clearPortalCacheDataOnly(
  preserveBranding = true,
  preserveActiveSession = true
): Promise<void> {
  const db = await openCacheDb();
  if (!db) return;
  const [savedBranding, savedSession] = await Promise.all([
    preserveBranding ? getCachedBranding() : Promise.resolve(null),
    preserveActiveSession
      ? idbGet<{key: string; data?: PortalSession}>('meta', 'activeSession')
      : Promise.resolve(null),
  ]);
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction([...ALL_STORES], 'readwrite');
      for (const s of ALL_STORES) {
        tx.objectStore(s).clear();
      }
      if (savedBranding) {
        tx.objectStore('meta').put({key: 'branding', data: savedBranding});
      }
      if (savedSession?.data) {
        tx.objectStore('meta').put({key: 'activeSession', data: savedSession.data});
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getCachedBranding(): Promise<PortalBranding | null> {
  const row = await idbGet<{key: string; data?: PortalBranding}>('meta', 'branding');
  return row?.data ?? null;
}

export async function saveBrandingToCache(branding: PortalBranding): Promise<void> {
  await idbPut('meta', {key: 'branding', data: branding});
}

export async function getPortalSyncMeta(): Promise<PortalSyncMeta | null> {
  return idbGet<PortalSyncMeta>('meta', 'syncState');
}

export async function savePortalSyncMeta(meta: PortalSyncMeta): Promise<void> {
  await idbPut('meta', meta);
}

export function getSavedPortalSessionSync(): PortalSession | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(PORTAL_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PortalSession>;
    if (parsed?.token && parsed?.memberPk && parsed?.memberId) {
      return parsed as PortalSession;
    }
  } catch {
    // Ignore storage parse issues
  }
  return null;
}

export async function getSavedPortalSession(): Promise<PortalSession | null> {
  const syncSession = getSavedPortalSessionSync();
  if (syncSession) return syncSession;
  const row = await idbGet<{key: string; data?: PortalSession}>('meta', 'activeSession');
  if (row?.data?.token && row.data.memberPk) {
    try {
      window.localStorage?.setItem(PORTAL_SESSION_STORAGE_KEY, JSON.stringify(row.data));
    } catch {
      // ignore localStorage write issues
    }
    return row.data;
  }
  return null;
}

export async function savePortalSession(session: PortalSession): Promise<void> {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(PORTAL_SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore localStorage write issues
  }
  await idbPut('meta', {key: 'activeSession', data: session});
}

export async function clearSavedPortalSession(): Promise<void> {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(PORTAL_SESSION_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
  await idbDeleteMany('meta', ['activeSession']);
}

export type PortalOutboxItem =
  | {
      queueId: string;
      kind: 'mutate';
      entity: PortalEntity;
      recordId: string;
      record: unknown;
      createdAt: string;
    }
  | {
      queueId: string;
      kind: 'resetPassword';
      targetMemberPk: string;
      createdAt: string;
    }
  | {
      queueId: string;
      kind: 'setPassword';
      targetMemberPk: string;
      newPassword: string;
      createdAt: string;
    };

export async function enqueuePortalOutbox(
  item:
    | {kind: 'mutate'; entity: PortalEntity; recordId: string; record: unknown}
    | {kind: 'resetPassword'; targetMemberPk: string}
    | {kind: 'setPassword'; targetMemberPk: string; newPassword: string}
): Promise<void> {
  const createdAt = new Date().toISOString();
  if (item.kind === 'mutate') {
    const entry: PortalOutboxItem = {
      queueId: `mutate:${item.entity}:${item.recordId}`,
      kind: 'mutate',
      entity: item.entity,
      recordId: item.recordId,
      record: item.record,
      createdAt,
    };
    await idbPut('outbox', entry);
    return;
  }
  if (item.kind === 'resetPassword') {
    const entry: PortalOutboxItem = {
      queueId: `reset:${item.targetMemberPk}`,
      kind: 'resetPassword',
      targetMemberPk: item.targetMemberPk,
      createdAt,
    };
    await idbPut('outbox', entry);
    return;
  }
  const entry: PortalOutboxItem = {
    queueId: `setpwd:${item.targetMemberPk}`,
    kind: 'setPassword',
    targetMemberPk: item.targetMemberPk,
    newPassword: item.newPassword,
    createdAt,
  };
  await idbPut('outbox', entry);
}

export async function getPortalOutboxItems(): Promise<PortalOutboxItem[]> {
  const items = await idbGetAll<PortalOutboxItem>('outbox');
  return [...items].sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
}

export async function getPortalOutboxCount(): Promise<number> {
  const items = await idbGetAll<PortalOutboxItem>('outbox');
  return items.length;
}

export async function removePortalOutboxItem(queueId: string): Promise<void> {
  await idbDeleteMany('outbox', [queueId]);
}

// =========================================================================
// Media extraction & hydration helpers (mirrors SQL _ada_extract_* helpers)
// =========================================================================

export function extractMemberMedia(member: AdaMember): MemberMediaPayload {
  const media: MemberMediaPayload = {};
  if (member.photoDataUrl) media.photoDataUrl = member.photoDataUrl;
  if (member.licenseImageDataUrl) media.licenseImageDataUrl = member.licenseImageDataUrl;
  if (member.insuranceImageDataUrl) media.insuranceImageDataUrl = member.insuranceImageDataUrl;
  if (member.faydaFrontDataUrl) media.faydaFrontDataUrl = member.faydaFrontDataUrl;
  if (member.faydaBackDataUrl) media.faydaBackDataUrl = member.faydaBackDataUrl;
  if (member.signatureDataUrl) media.signatureDataUrl = member.signatureDataUrl;

  if (member.spouse) {
    const sp: NonNullable<MemberMediaPayload['spouseImages']> = {};
    if (member.spouse.photoDataUrl) sp.photoDataUrl = member.spouse.photoDataUrl;
    if (member.spouse.faydaFrontDataUrl) sp.faydaFrontDataUrl = member.spouse.faydaFrontDataUrl;
    if (member.spouse.faydaBackDataUrl) sp.faydaBackDataUrl = member.spouse.faydaBackDataUrl;
    if (Object.keys(sp).length > 0) media.spouseImages = sp;
  }

  if (Array.isArray(member.children) && member.children.length > 0) {
    const childMap: NonNullable<MemberMediaPayload['childrenImages']> = {};
    for (const child of member.children) {
      if (!child?.id) continue;
      const cm: {photoDataUrl?: string; faydaFrontDataUrl?: string; faydaBackDataUrl?: string} = {};
      if (child.photoDataUrl) cm.photoDataUrl = child.photoDataUrl;
      if (child.faydaFrontDataUrl) cm.faydaFrontDataUrl = child.faydaFrontDataUrl;
      if (child.faydaBackDataUrl) cm.faydaBackDataUrl = child.faydaBackDataUrl;
      if (Object.keys(cm).length > 0) {
        childMap[child.id] = cm;
      }
    }
    if (Object.keys(childMap).length > 0) {
      media.childrenImages = childMap;
    }
  }
  return media;
}

export function stripMemberMedia(member: AdaMember): AdaMember {
  const {
    photoDataUrl: _photo,
    licenseImageDataUrl: _lic,
    insuranceImageDataUrl: _ins,
    faydaFrontDataUrl: _ff,
    faydaBackDataUrl: _fb,
    signatureDataUrl: _sig,
    spouse,
    children,
    ...rest
  } = member;

  const clean: AdaMember = {
    ...rest,
    children: Array.isArray(children)
      ? children.map((ch) => {
          const {
            photoDataUrl: _cPhoto,
            faydaFrontDataUrl: _cFf,
            faydaBackDataUrl: _cFb,
            ...cRest
          } = ch;
          return cRest;
        })
      : [],
  };

  if (spouse) {
    const {
      photoDataUrl: _sPhoto,
      faydaFrontDataUrl: _sFf,
      faydaBackDataUrl: _sFb,
      ...sRest
    } = spouse;
    clean.spouse = sRest;
  }

  return clean;
}

export function hydrateMemberWithMedia(
  member: AdaMember,
  media?: MemberMediaPayload | null
): AdaMember {
  if (!media) return member;
  const spMedia = media.spouseImages;
  const chMediaMap = media.childrenImages;
  return {
    ...member,
    photoDataUrl: member.photoDataUrl || media.photoDataUrl,
    licenseImageDataUrl: member.licenseImageDataUrl || media.licenseImageDataUrl,
    insuranceImageDataUrl: member.insuranceImageDataUrl || media.insuranceImageDataUrl,
    faydaFrontDataUrl: member.faydaFrontDataUrl || media.faydaFrontDataUrl,
    faydaBackDataUrl: member.faydaBackDataUrl || media.faydaBackDataUrl,
    signatureDataUrl: member.signatureDataUrl || media.signatureDataUrl,
    spouse: member.spouse
      ? {
          ...member.spouse,
          photoDataUrl: member.spouse.photoDataUrl || spMedia?.photoDataUrl,
          faydaFrontDataUrl: member.spouse.faydaFrontDataUrl || spMedia?.faydaFrontDataUrl,
          faydaBackDataUrl: member.spouse.faydaBackDataUrl || spMedia?.faydaBackDataUrl,
        }
      : undefined,
    children: Array.isArray(member.children)
      ? member.children.map((ch) => {
          const cm = chMediaMap?.[ch.id];
          if (!cm) return ch;
          return {
            ...ch,
            photoDataUrl: ch.photoDataUrl || cm.photoDataUrl,
            faydaFrontDataUrl: ch.faydaFrontDataUrl || cm.faydaFrontDataUrl,
            faydaBackDataUrl: ch.faydaBackDataUrl || cm.faydaBackDataUrl,
          };
        })
      : [],
  };
}

export function extractPaymentMedia(payment: AdaPayment): PaymentMediaPayload {
  return payment.proofImageDataUrl ? {proofImageDataUrl: payment.proofImageDataUrl} : {};
}

export function stripPaymentMedia(payment: AdaPayment): AdaPayment {
  const {proofImageDataUrl, hasProofImage: prevHasProof, ...rest} = payment;
  const hasProofImage = Boolean(proofImageDataUrl || prevHasProof);
  return hasProofImage ? {...rest, hasProofImage: true} : rest;
}

export function hydratePaymentWithMedia(
  payment: AdaPayment,
  media?: PaymentMediaPayload | null
): AdaPayment {
  if (!media?.proofImageDataUrl) return payment;
  return {
    ...payment,
    proofImageDataUrl: payment.proofImageDataUrl || media.proofImageDataUrl,
  };
}

export function extractSettingsMedia(settings: AdaSettings): SettingsMediaPayload {
  const media: SettingsMediaPayload = {};
  if (settings.logoDataUrl) media.logoDataUrl = settings.logoDataUrl;
  if (settings.officialStampDataUrl) media.officialStampDataUrl = settings.officialStampDataUrl;
  if (settings.chairmanSignatureDataUrl) {
    media.chairmanSignatureDataUrl = settings.chairmanSignatureDataUrl;
  }
  const catAttachments: Record<string, string> = {};
  for (const list of [
    settings.incomingCategories,
    settings.outgoingCategories,
    settings.penaltyPresets,
  ]) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (item?.id && item.attachmentDataUrl) {
        catAttachments[item.id] = item.attachmentDataUrl;
      }
    }
  }
  if (Object.keys(catAttachments).length > 0) {
    media.categoryAttachments = catAttachments;
  }
  return media;
}

export function stripSettingsMedia(settings: AdaSettings): AdaSettings {
  const {
    logoDataUrl: _logo,
    officialStampDataUrl: _stamp,
    chairmanSignatureDataUrl: _sig,
    incomingCategories,
    outgoingCategories,
    penaltyPresets,
    ...rest
  } = settings;
  const stripCatList = (list?: AdaSettings['incomingCategories']) =>
    Array.isArray(list)
      ? list.map((c) => {
          const {attachmentDataUrl: _att, ...cRest} = c;
          return cRest;
        })
      : [];
  return {
    ...rest,
    incomingCategories: stripCatList(incomingCategories),
    outgoingCategories: stripCatList(outgoingCategories),
    penaltyPresets: stripCatList(penaltyPresets),
  };
}

export function hydrateSettingsWithMedia(
  settings: AdaSettings,
  media?: SettingsMediaPayload | null
): AdaSettings {
  if (!media) return settings;
  const catAttachments = media.categoryAttachments;
  const hydrateCats = (list?: AdaSettings['incomingCategories']) =>
    Array.isArray(list)
      ? list.map((c) => ({
          ...c,
          attachmentDataUrl: c.attachmentDataUrl || catAttachments?.[c.id],
        }))
      : [];
  return {
    ...settings,
    logoDataUrl: settings.logoDataUrl || media.logoDataUrl,
    officialStampDataUrl: settings.officialStampDataUrl || media.officialStampDataUrl,
    chairmanSignatureDataUrl:
      settings.chairmanSignatureDataUrl || media.chairmanSignatureDataUrl,
    incomingCategories: hydrateCats(settings.incomingCategories),
    outgoingCategories: hydrateCats(settings.outgoingCategories),
    penaltyPresets: hydrateCats(settings.penaltyPresets),
  };
}

export async function getCachedMediaRecord<T extends AnyMediaPayload = AnyMediaPayload>(
  entity: MediaEntity,
  recordId: string
): Promise<T | null> {
  const row = await idbGet<MediaCacheEntry>('media', `${entity}:${recordId}`);
  return (row?.media as T | undefined) ?? null;
}

export async function saveSingleMediaRecord(
  entity: MediaEntity,
  recordId: string,
  media: AnyMediaPayload,
  updatedAt?: string
): Promise<void> {
  if (!recordId || !media || Object.keys(media).length === 0) return;
  await idbPut('media', {
    cacheKey: `${entity}:${recordId}`,
    entity,
    recordId,
    updatedAt,
    media,
  } satisfies MediaCacheEntry);
}

export async function saveMediaBatchToCache(
  entity: MediaEntity,
  items: PortalMediaBatchItem[]
): Promise<void> {
  if (!items || items.length === 0) return;
  const rows: MediaCacheEntry[] = [];
  for (const item of items) {
    if (!item?.id || !item.media || Object.keys(item.media).length === 0) continue;
    rows.push({
      cacheKey: `${entity}:${item.id}`,
      entity,
      recordId: item.id,
      updatedAt: item.updatedAt,
      media: item.media,
    });
  }
  await idbPutMany('media', rows);
}

// =========================================================================
// Workspace Cache Load / Delta Merge / Record Upsert
// =========================================================================

function sortMembers(list: AdaMember[]): AdaMember[] {
  return [...list].sort((a, b) => (a.memberId || '').localeCompare(b.memberId || ''));
}

function sortByDateDesc<T extends {date?: string; id: string}>(list: T[]): T[] {
  return [...list].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

function sortTripsDesc(list: AdaTrip[]): AdaTrip[] {
  return [...list].sort((a, b) => (b.dispatchDate || '').localeCompare(a.dispatchDate || ''));
}

export interface LoadedCachedWorkspace {
  workspace: PortalWorkspace;
  meta: PortalSyncMeta;
}

export async function loadCachedPortalWorkspace(
  ownerMemberPk: string,
  isFullAccess: boolean
): Promise<LoadedCachedWorkspace | null> {
  const meta = await getPortalSyncMeta();
  if (!meta) return null;

  // Different member logging into same phone: wipe old member's cache
  if (meta.ownerMemberPk !== ownerMemberPk) {
    await clearPortalCacheDataOnly(true);
    return null;
  }

  // Committee privileges removed since last login: wipe full-access data cleanly
  if (meta.isFullAccess && !isFullAccess) {
    await clearPortalCacheDataOnly(true);
    return null;
  }

  const [
    members,
    payments,
    penalties,
    expenses,
    trips,
    mutualAid,
    incidents,
    settingsList,
    settingsMedia,
    selfMedia,
  ] = await Promise.all([
    idbGetAll<AdaMember>('members'),
    idbGetAll<AdaPayment>('payments'),
    idbGetAll<AdaPenalty>('penalties'),
    idbGetAll<AdaExpense>('expenses'),
    idbGetAll<AdaTrip>('trips'),
    idbGetAll<AdaMutualAidPayout>('mutualAid'),
    idbGetAll<AdaIncidentAdvance>('incidents'),
    idbGetAll<AdaSettings>('settings'),
    getCachedMediaRecord<SettingsMediaPayload>('settings', 'primary'),
    getCachedMediaRecord<MemberMediaPayload>('members', ownerMemberPk),
  ]);

  const rawSettings = settingsList.find((s) => s.id === 'primary') ?? DEFAULT_ADA_SETTINGS;
  // Hydrate ONLY logo/stamp/sig lightly for settings & currentMember portrait so boot is fast and low RAM
  const hydratedSettings = hydrateSettingsWithMedia(
    {...DEFAULT_ADA_SETTINGS, ...rawSettings, id: 'primary'},
    settingsMedia
  );

  const sortedMembers = sortMembers(members).map((m) =>
    m.id === ownerMemberPk && selfMedia ? hydrateMemberWithMedia(m, selfMedia) : m
  );
  const currentMember = sortedMembers.find((m) => m.id === ownerMemberPk);
  if (!currentMember) {
    return null;
  }

  // If upgraded from member -> committee since previous login, force full delta pull
  const effectiveMeta: PortalSyncMeta =
    !meta.isFullAccess && isFullAccess
      ? {
          ...meta,
          isFullAccess: true,
          lastTextSyncAt: null,
          lastMediaSyncAt: null,
          mediaBackfillComplete: false,
          mediaCursorEntity: null,
          mediaCursorAfterId: '',
        }
      : meta;

  return {
    meta: effectiveMeta,
    workspace: {
      isFullAccess,
      mustChangePassword: effectiveMeta.mustChangePassword,
      currentMember,
      settings: hydratedSettings,
      members: sortedMembers,
      payments: sortByDateDesc(payments),
      penalties: sortByDateDesc(penalties),
      expenses: sortByDateDesc(expenses),
      trips: sortTripsDesc(trips),
      mutualAid: sortByDateDesc(mutualAid),
      incidents: sortByDateDesc(incidents),
    },
  };
}

function mergeArrayDelta<T extends {id: string}>(
  existing: T[],
  delta: T[],
  activeIds?: string[]
): {merged: T[]; deletedIds: string[]} {
  const map = new Map<string, T>();
  for (const item of existing) {
    if (item?.id) map.set(item.id, item);
  }
  for (const item of delta) {
    if (item?.id) map.set(item.id, item);
  }
  const deletedIds: string[] = [];
  if (Array.isArray(activeIds)) {
    const activeSet = new Set(activeIds);
    for (const id of Array.from(map.keys())) {
      if (!activeSet.has(id)) {
        map.delete(id);
        deletedIds.push(id);
      }
    }
  }
  return {merged: Array.from(map.values()), deletedIds};
}

export async function applyWorkspaceDeltaToCache(
  ownerMemberPk: string,
  delta: PortalWorkspaceDelta,
  existingWorkspace: PortalWorkspace | null,
  prevMeta: PortalSyncMeta | null
): Promise<{workspace: PortalWorkspace; meta: PortalSyncMeta}> {
  const baseMembers = existingWorkspace?.members ?? [];
  const basePayments = existingWorkspace?.payments ?? [];
  const basePenalties = existingWorkspace?.penalties ?? [];
  const baseExpenses = existingWorkspace?.expenses ?? [];
  const baseTrips = existingWorkspace?.trips ?? [];
  const baseMutualAid = existingWorkspace?.mutualAid ?? [];
  const baseIncidents = existingWorkspace?.incidents ?? [];

  const activeIds: Partial<PortalActiveIds> = delta.activeIds ?? {};

  const membersRes = mergeArrayDelta(
    baseMembers.map(stripMemberMedia),
    delta.members.map(stripMemberMedia),
    activeIds.members
  );
  const paymentsRes = mergeArrayDelta(
    basePayments.map(stripPaymentMedia),
    delta.payments.map(stripPaymentMedia),
    activeIds.payments
  );
  const penaltiesRes = mergeArrayDelta(basePenalties, delta.penalties, activeIds.penalties);
  const expensesRes = mergeArrayDelta(baseExpenses, delta.expenses, activeIds.expenses);
  const tripsRes = mergeArrayDelta(baseTrips, delta.trips, activeIds.trips);
  const mutualAidRes = mergeArrayDelta(baseMutualAid, delta.mutualAid, activeIds.mutualAid);
  const incidentsRes = mergeArrayDelta(baseIncidents, delta.incidents, activeIds.incidents);

  const [settingsMedia, selfMedia] = await Promise.all([
    getCachedMediaRecord<SettingsMediaPayload>('settings', 'primary'),
    getCachedMediaRecord<MemberMediaPayload>('members', ownerMemberPk),
  ]);

  const cleanSettings = stripSettingsMedia({
    ...DEFAULT_ADA_SETTINGS,
    ...delta.settings,
    id: 'primary',
  });
  const hydratedSettings = hydrateSettingsWithMedia(cleanSettings, settingsMedia);

  const sortedMembers = sortMembers(membersRes.merged).map((m) =>
    m.id === ownerMemberPk && selfMedia ? hydrateMemberWithMedia(m, selfMedia) : m
  );
  const cleanCurrentMember = stripMemberMedia(delta.currentMember);
  const hydratedCurrentMember = hydrateMemberWithMedia(cleanCurrentMember, selfMedia);

  const sortedPayments = sortByDateDesc(paymentsRes.merged);
  const sortedPenalties = sortByDateDesc(penaltiesRes.merged);
  const sortedExpenses = sortByDateDesc(expensesRes.merged);
  const sortedTrips = sortTripsDesc(tripsRes.merged);
  const sortedMutualAid = sortByDateDesc(mutualAidRes.merged);
  const sortedIncidents = sortByDateDesc(incidentsRes.merged);

  const nextMeta: PortalSyncMeta = {
    key: 'syncState',
    ownerMemberPk,
    isFullAccess: delta.isFullAccess,
    mustChangePassword: delta.mustChangePassword,
    currentMemberId: delta.currentMember.memberId,
    lastTextSyncAt: delta.serverTime || new Date().toISOString(),
    lastMediaSyncAt: prevMeta?.lastMediaSyncAt ?? null,
    mediaBackfillComplete: prevMeta?.mediaBackfillComplete ?? false,
    mediaCursorEntity: prevMeta?.mediaCursorEntity ?? null,
    mediaCursorAfterId: prevMeta?.mediaCursorAfterId ?? '',
    updatedAt: new Date().toISOString(),
  };

  // Persist stripped entities & deletions to IndexedDB
  await Promise.all([
    idbPutMany('members', delta.members.map(stripMemberMedia)),
    idbPutMany('payments', delta.payments.map(stripPaymentMedia)),
    idbPutMany('penalties', delta.penalties),
    idbPutMany('expenses', delta.expenses),
    idbPutMany('trips', delta.trips),
    idbPutMany('mutualAid', delta.mutualAid),
    idbPutMany('incidents', delta.incidents),
    idbPut('settings', cleanSettings),
    idbDeleteMany('members', membersRes.deletedIds),
    idbDeleteMany(
      'media',
      membersRes.deletedIds.map((id) => `members:${id}`)
    ),
    idbDeleteMany('payments', paymentsRes.deletedIds),
    idbDeleteMany(
      'media',
      paymentsRes.deletedIds.map((id) => `payments:${id}`)
    ),
    idbDeleteMany('penalties', penaltiesRes.deletedIds),
    idbDeleteMany('expenses', expensesRes.deletedIds),
    idbDeleteMany('trips', tripsRes.deletedIds),
    idbDeleteMany('mutualAid', mutualAidRes.deletedIds),
    idbDeleteMany('incidents', incidentsRes.deletedIds),
    savePortalSyncMeta(nextMeta),
  ]);

  return {
    meta: nextMeta,
    workspace: {
      isFullAccess: delta.isFullAccess,
      mustChangePassword: delta.mustChangePassword,
      currentMember: hydratedCurrentMember,
      settings: hydratedSettings,
      members: sortedMembers,
      payments: sortedPayments,
      penalties: sortedPenalties,
      expenses: sortedExpenses,
      trips: sortedTrips,
      mutualAid: sortedMutualAid,
      incidents: sortedIncidents,
    },
  };
}

/**
 * Compatibility path when backend hasn't yet run the new delta RPC SQL.
 * Extracts heavy images into IndexedDB 'media' store so React memory stays minimal.
 */
export async function cacheLegacyWorkspaceAndStripMemory(
  ownerMemberPk: string,
  ws: PortalWorkspace
): Promise<{workspace: PortalWorkspace; meta: PortalSyncMeta}> {
  const mediaEntries: MediaCacheEntry[] = [];
  const nowIso = new Date().toISOString();

  const settingsMedia = extractSettingsMedia(ws.settings);
  if (Object.keys(settingsMedia).length > 0) {
    mediaEntries.push({
      cacheKey: 'settings:primary',
      entity: 'settings',
      recordId: 'primary',
      updatedAt: nowIso,
      media: settingsMedia,
    });
  }

  for (const m of ws.members) {
    const mMedia = extractMemberMedia(m);
    if (Object.keys(mMedia).length > 0) {
      mediaEntries.push({
        cacheKey: `members:${m.id}`,
        entity: 'members',
        recordId: m.id,
        updatedAt: nowIso,
        media: mMedia,
      });
    }
  }

  for (const p of ws.payments) {
    const pMedia = extractPaymentMedia(p);
    if (Object.keys(pMedia).length > 0) {
      mediaEntries.push({
        cacheKey: `payments:${p.id}`,
        entity: 'payments',
        recordId: p.id,
        updatedAt: nowIso,
        media: pMedia,
      });
    }
  }

  const strippedMembers = sortMembers(ws.members.map(stripMemberMedia)).map((m) =>
    m.id === ownerMemberPk ? ws.currentMember : m
  );
  const strippedPayments = sortByDateDesc(ws.payments.map(stripPaymentMedia));
  const cleanSettings = stripSettingsMedia({
    ...DEFAULT_ADA_SETTINGS,
    ...ws.settings,
    id: 'primary',
  });

  const nextMeta: PortalSyncMeta = {
    key: 'syncState',
    ownerMemberPk,
    isFullAccess: ws.isFullAccess,
    mustChangePassword: ws.mustChangePassword,
    currentMemberId: ws.currentMember.memberId,
    lastTextSyncAt: nowIso,
    lastMediaSyncAt: nowIso,
    mediaBackfillComplete: true,
    mediaCursorEntity: null,
    mediaCursorAfterId: '',
    updatedAt: nowIso,
  };

  await clearPortalCacheDataOnly(true);
  await Promise.all([
    idbPutMany('members', ws.members.map(stripMemberMedia)),
    idbPutMany('payments', ws.payments.map(stripPaymentMedia)),
    idbPutMany('penalties', ws.penalties),
    idbPutMany('expenses', ws.expenses),
    idbPutMany('trips', ws.trips),
    idbPutMany('mutualAid', ws.mutualAid),
    idbPutMany('incidents', ws.incidents),
    idbPut('settings', cleanSettings),
    idbPutMany('media', mediaEntries),
    savePortalSyncMeta(nextMeta),
  ]);

  return {
    meta: nextMeta,
    workspace: {
      ...ws,
      settings: ws.settings,
      members: strippedMembers,
      payments: strippedPayments,
    },
  };
}

export async function upsertCachedPortalRecord(
  entity: PortalEntity,
  record: unknown,
  options?: {preserveExistingMedia?: boolean}
): Promise<void> {
  if (!record || typeof record !== 'object') return;
  const nowIso = new Date().toISOString();
  const preserveExistingMedia = options?.preserveExistingMedia ?? true;

  if (entity === 'members') {
    const full = record as AdaMember;
    const media = extractMemberMedia(full);
    const mediaWrite =
      Object.keys(media).length > 0
        ? saveSingleMediaRecord('members', full.id, media, nowIso)
        : !preserveExistingMedia
          ? idbDeleteMany('media', [`members:${full.id}`])
          : Promise.resolve();
    await Promise.all([idbPut('members', stripMemberMedia(full)), mediaWrite]);
    return;
  }

  if (entity === 'payments') {
    const full = record as AdaPayment;
    const media = extractPaymentMedia(full);
    const mediaWrite =
      Object.keys(media).length > 0
        ? saveSingleMediaRecord('payments', full.id, media, nowIso)
        : !preserveExistingMedia
          ? idbDeleteMany('media', [`payments:${full.id}`])
          : Promise.resolve();
    await Promise.all([idbPut('payments', stripPaymentMedia(full)), mediaWrite]);
    return;
  }

  if (entity === 'settings') {
    const full: AdaSettings = {...DEFAULT_ADA_SETTINGS, ...(record as AdaSettings), id: 'primary' as const};
    const media = extractSettingsMedia(full);
    const mediaWrite =
      Object.keys(media).length > 0
        ? saveSingleMediaRecord('settings', 'primary', media, nowIso)
        : !preserveExistingMedia
          ? idbDeleteMany('media', ['settings:primary'])
          : Promise.resolve();
    await Promise.all([idbPut('settings', stripSettingsMedia(full)), mediaWrite]);
    return;
  }

  await idbPut(entity, record);
}

