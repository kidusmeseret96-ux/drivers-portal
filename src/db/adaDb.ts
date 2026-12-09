import type {
  AdaExpense,
  AdaFullBackup,
  AdaIncidentAdvance,
  AdaMember,
  AdaMutualAidPayout,
  AdaPayment,
  AdaPenalty,
  AdaSettings,
  AdaSyncQueueItem,
  AdaTrip,
  SyncQueueEntity,
} from '../types/ada';
import {
  DEFAULT_ADA_SETTINGS,
  SEED_ADA_EXPENSES,
  SEED_ADA_INCIDENTS,
  SEED_ADA_MEMBERS,
  SEED_ADA_MUTUAL_AID,
  SEED_ADA_PAYMENTS,
  SEED_ADA_PENALTIES,
  SEED_ADA_TRIPS,
} from './adaSeed';

const DB_NAME = 'ADAOfficeDB';
const DB_VERSION = 4;
const SYNC_QUEUE_STORE = 'syncQueue';

export type AdaStoreName =
  | 'members'
  | 'payments'
  | 'penalties'
  | 'expenses'
  | 'trips'
  | 'mutualAid'
  | 'incidents'
  | 'settings';
const ALL_STORES: AdaStoreName[] = [
  'members',
  'payments',
  'penalties',
  'expenses',
  'trips',
  'mutualAid',
  'incidents',
  'settings',
];

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const store of ALL_STORES) {
        if (!db.objectStoreNames.contains(store)) {
          db.createObjectStore(store, {keyPath: 'id'});
        }
      }
      if (!db.objectStoreNames.contains(SYNC_QUEUE_STORE)) {
        db.createObjectStore(SYNC_QUEUE_STORE, {keyPath: 'key'});
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open ADAOfficeDB'));
  });
}

function reqPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
  });
}

function txComplete(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

export async function getAllAda<T>(storeName: AdaStoreName): Promise<T[]> {
  const db = await openDatabase();
  const tx = db.transaction(storeName, 'readonly');
  const data = await reqPromise(tx.objectStore(storeName).getAll());
  await txComplete(tx);
  db.close();
  return data as T[];
}

export async function putAda<T extends {id: string}>(
  storeName: AdaStoreName,
  record: T
): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(storeName, 'readwrite');
  tx.objectStore(storeName).put(record);
  await txComplete(tx);
  db.close();
}

export async function bulkPutAda<T extends {id: string}>(
  storeName: AdaStoreName,
  records: T[]
): Promise<void> {
  if (records.length === 0) return;
  const db = await openDatabase();
  const tx = db.transaction(storeName, 'readwrite');
  const store = tx.objectStore(storeName);
  for (const r of records) store.put(r);
  await txComplete(tx);
  db.close();
}

export async function enqueueSyncItem(
  entity: SyncQueueEntity,
  recordId: string,
  payload: unknown
): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(SYNC_QUEUE_STORE, 'readwrite');
  const item: AdaSyncQueueItem = {
    key: `${entity}:${recordId}`,
    entity,
    recordId,
    payload,
    queuedAt: new Date().toISOString(),
  };
  tx.objectStore(SYNC_QUEUE_STORE).put(item);
  await txComplete(tx);
  db.close();
}

export async function enqueueBulkSyncItems<T extends {id: string}>(
  entity: SyncQueueEntity,
  records: T[]
): Promise<void> {
  if (records.length === 0) return;
  const db = await openDatabase();
  const tx = db.transaction(SYNC_QUEUE_STORE, 'readwrite');
  const store = tx.objectStore(SYNC_QUEUE_STORE);
  const now = new Date().toISOString();
  for (const record of records) {
    const item: AdaSyncQueueItem = {
      key: `${entity}:${record.id}`,
      entity,
      recordId: record.id,
      payload: record,
      queuedAt: now,
    };
    store.put(item);
  }
  await txComplete(tx);
  db.close();
}

export async function getAllSyncQueue(): Promise<AdaSyncQueueItem[]> {
  const db = await openDatabase();
  const tx = db.transaction(SYNC_QUEUE_STORE, 'readonly');
  const data = await reqPromise(tx.objectStore(SYNC_QUEUE_STORE).getAll());
  await txComplete(tx);
  db.close();
  return data as AdaSyncQueueItem[];
}

export async function getSyncQueueCount(): Promise<number> {
  const db = await openDatabase();
  const tx = db.transaction(SYNC_QUEUE_STORE, 'readonly');
  const total = await reqPromise(tx.objectStore(SYNC_QUEUE_STORE).count());
  await txComplete(tx);
  db.close();
  return total;
}

export async function removeSyncQueueKeys(keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  const db = await openDatabase();
  const tx = db.transaction(SYNC_QUEUE_STORE, 'readwrite');
  const store = tx.objectStore(SYNC_QUEUE_STORE);
  for (const k of keys) store.delete(k);
  await txComplete(tx);
  db.close();
}

export interface LoadedAdaState {
  settings: AdaSettings;
  members: AdaMember[];
  payments: AdaPayment[];
  penalties: AdaPenalty[];
  expenses: AdaExpense[];
  trips: AdaTrip[];
  mutualAid: AdaMutualAidPayout[];
  incidents: AdaIncidentAdvance[];
}

export async function initAndLoadAdaDb(): Promise<LoadedAdaState> {
  const settingsRows = await getAllAda<AdaSettings>('settings');
  const existing = settingsRows.find((s) => s.id === 'primary');

  if (!existing) {
    const db = await openDatabase();
    const tx = db.transaction(ALL_STORES, 'readwrite');
    tx.objectStore('settings').put(DEFAULT_ADA_SETTINGS);
    for (const m of SEED_ADA_MEMBERS) tx.objectStore('members').put(m);
    for (const p of SEED_ADA_PAYMENTS) tx.objectStore('payments').put(p);
    for (const l of SEED_ADA_PENALTIES) tx.objectStore('penalties').put(l);
    for (const e of SEED_ADA_EXPENSES) tx.objectStore('expenses').put(e);
    for (const t of SEED_ADA_TRIPS) tx.objectStore('trips').put(t);
    for (const a of SEED_ADA_MUTUAL_AID) tx.objectStore('mutualAid').put(a);
    for (const inc of SEED_ADA_INCIDENTS) tx.objectStore('incidents').put(inc);
    await txComplete(tx);
    db.close();

    return {
      settings: DEFAULT_ADA_SETTINGS,
      members: SEED_ADA_MEMBERS,
      payments: SEED_ADA_PAYMENTS,
      penalties: SEED_ADA_PENALTIES,
      expenses: SEED_ADA_EXPENSES,
      trips: SEED_ADA_TRIPS,
      mutualAid: SEED_ADA_MUTUAL_AID,
      incidents: SEED_ADA_INCIDENTS,
    };
  }

  const [members, payments, penalties, expenses, tripsRaw, mutualAidRaw, incidentsRaw] =
    await Promise.all([
      getAllAda<AdaMember>('members'),
      getAllAda<AdaPayment>('payments'),
      getAllAda<AdaPenalty>('penalties'),
      getAllAda<AdaExpense>('expenses'),
      getAllAda<AdaTrip>('trips'),
      getAllAda<AdaMutualAidPayout>('mutualAid'),
      getAllAda<AdaIncidentAdvance>('incidents'),
    ]);

  let trips = tripsRaw;
  let mutualAid = mutualAidRaw;
  let incidents = incidentsRaw;

  // Backfill v2/v3 object stores ONLY for un-synced demo workspaces upgrading from older DB versions.
  // Never re-inject demo records into a real synced or imported association database.
  const seedMemberIdSet = new Set(SEED_ADA_MEMBERS.map((m) => m.id));
  const isPureDemoWorkspace =
    !existing.lastSyncedAt &&
    !existing.lastImportedAt &&
    members.length > 0 &&
    members.every((m) => seedMemberIdSet.has(m.id));

  if (isPureDemoWorkspace) {
    if (trips.length === 0) {
      trips = SEED_ADA_TRIPS;
      await bulkPutAda('trips', trips);
    }
    if (mutualAid.length === 0) {
      mutualAid = SEED_ADA_MUTUAL_AID;
      await bulkPutAda('mutualAid', mutualAid);
    }
    if (incidents.length === 0) {
      incidents = SEED_ADA_INCIDENTS;
      await bulkPutAda('incidents', incidents);
    }
  }

  // Normalize any legacy member roles / gender & backfill missing insurance on seed IDs
  const legacyRoleMap: Record<string, AdaMember['role']> = {
    Driver: 'Member',
    'Owner-Driver': 'Member',
    Coordinator: 'Vice manager',
    Committee: 'Chairperson',
    Dispatcher: 'Member',
  };
  const seedMemberMap = new Map(SEED_ADA_MEMBERS.map((sm) => [sm.id, sm]));
  const migratedMembers: AdaMember[] = [];
  const normalizedMembers = members.map((m) => {
    const rawRole = m.role as string;
    const rawGender = m.gender as string;
    const nextRole = legacyRoleMap[rawRole] ?? m.role;
    const nextGender: AdaMember['gender'] =
      rawGender === 'Female' || rawGender === 'Male' ? rawGender : 'Male';
    const seedMatch = seedMemberMap.get(m.id);
    const needsInsuranceBackfill = Boolean(
      seedMatch && (!m.insurancePolicyNumber || !m.medicalExpiry || !m.highwayClearanceExpiry)
    );

    if (nextRole !== m.role || nextGender !== m.gender || needsInsuranceBackfill) {
      const updated: AdaMember = {
        ...m,
        role: nextRole,
        gender: nextGender,
        vehicleMakeModel: m.vehicleMakeModel ?? seedMatch?.vehicleMakeModel,
        trailerPlateOrChassis: m.trailerPlateOrChassis ?? seedMatch?.trailerPlateOrChassis,
        boloExpiry: m.boloExpiry ?? seedMatch?.boloExpiry,
        insuranceProvider: m.insuranceProvider ?? seedMatch?.insuranceProvider,
        insurancePolicyNumber: m.insurancePolicyNumber ?? seedMatch?.insurancePolicyNumber,
        insuranceType: m.insuranceType ?? seedMatch?.insuranceType,
        insuranceExpiry: m.insuranceExpiry ?? seedMatch?.insuranceExpiry,
        medicalExpiry: m.medicalExpiry ?? seedMatch?.medicalExpiry,
        highwayClearanceExpiry:
          m.highwayClearanceExpiry ?? seedMatch?.highwayClearanceExpiry,
      };
      migratedMembers.push(updated);
      return updated;
    }
    return m;
  });
  if (migratedMembers.length > 0) {
    await bulkPutAda('members', migratedMembers);
  }

  let normalizedSettings = existing;
  const trimmedName = (existing.associationName || '').trim();
  const isLegacyDefaultName =
    !trimmedName ||
    (/drivers|association|\bada\b|edir/i.test(trimmedName) &&
      trimmedName !== DEFAULT_ADA_SETTINGS.associationName);
  const needsMemberRolesBackfill =
    !Array.isArray(existing.memberRoles) || existing.memberRoles.length === 0;
  const needsRolesV2Seed = !existing.rolesSeededV2;
  const needsAuthOrCalBackfill =
    existing.requireLogin === undefined ||
    !existing.loginUsername ||
    !existing.loginPassword ||
    existing.showEthiopianCalendar === undefined;
  const needsSettingsUpdate =
    (existing.language as string) === 'tig' ||
    isLegacyDefaultName ||
    needsMemberRolesBackfill ||
    needsRolesV2Seed ||
    needsAuthOrCalBackfill;

  if (needsSettingsUpdate) {
    const baseRoles = needsMemberRolesBackfill
      ? [...(DEFAULT_ADA_SETTINGS.memberRoles ?? [])]
      : [...(existing.memberRoles ?? [])];
    const extraDefaultRoles = ['Chairman', 'Vice Chairman', 'Assistant', 'Secretary', 'Committee'];
    const mergedMemberRoles = needsRolesV2Seed
      ? [
          ...baseRoles,
          ...extraDefaultRoles.filter(
            (r) => !baseRoles.some((b) => b.toLowerCase() === r.toLowerCase())
          ),
        ]
      : baseRoles;

    let mergedFullAccessRoles = existing.portalFullAccessRoles;
    if (needsRolesV2Seed && Array.isArray(existing.portalFullAccessRoles)) {
      const existingFull = [...existing.portalFullAccessRoles];
      mergedFullAccessRoles = [
        ...existingFull,
        ...extraDefaultRoles.filter(
          (r) => !existingFull.some((b) => b.toLowerCase() === r.toLowerCase())
        ),
      ];
    }

    normalizedSettings = {
      ...existing,
      language: (existing.language as string) === 'tig' ? 'ti' : existing.language,
      associationName: isLegacyDefaultName
        ? DEFAULT_ADA_SETTINGS.associationName
        : existing.associationName,
      memberRoles: mergedMemberRoles,
      portalFullAccessRoles: mergedFullAccessRoles,
      rolesSeededV2: true,
      showEthiopianCalendar:
        existing.showEthiopianCalendar ?? DEFAULT_ADA_SETTINGS.showEthiopianCalendar,
      requireLogin: existing.requireLogin ?? DEFAULT_ADA_SETTINGS.requireLogin,
      loginUsername: existing.loginUsername || DEFAULT_ADA_SETTINGS.loginUsername,
      loginPassword: existing.loginPassword || DEFAULT_ADA_SETTINGS.loginPassword,
    };
    await putAda('settings', normalizedSettings);
  }

  return {
    settings: normalizedSettings,
    members: normalizedMembers,
    payments,
    penalties,
    expenses,
    trips,
    mutualAid,
    incidents,
  };
}

export async function resetAdaToDemo(): Promise<LoadedAdaState> {
  const db = await openDatabase();
  const tx = db.transaction(ALL_STORES, 'readwrite');
  for (const s of ALL_STORES) tx.objectStore(s).clear();
  tx.objectStore('settings').put(DEFAULT_ADA_SETTINGS);
  for (const m of SEED_ADA_MEMBERS) tx.objectStore('members').put(m);
  for (const p of SEED_ADA_PAYMENTS) tx.objectStore('payments').put(p);
  for (const l of SEED_ADA_PENALTIES) tx.objectStore('penalties').put(l);
  for (const e of SEED_ADA_EXPENSES) tx.objectStore('expenses').put(e);
  for (const t of SEED_ADA_TRIPS) tx.objectStore('trips').put(t);
  for (const a of SEED_ADA_MUTUAL_AID) tx.objectStore('mutualAid').put(a);
  for (const inc of SEED_ADA_INCIDENTS) tx.objectStore('incidents').put(inc);
  await txComplete(tx);
  db.close();

  return {
    settings: DEFAULT_ADA_SETTINGS,
    members: SEED_ADA_MEMBERS,
    payments: SEED_ADA_PAYMENTS,
    penalties: SEED_ADA_PENALTIES,
    expenses: SEED_ADA_EXPENSES,
    trips: SEED_ADA_TRIPS,
    mutualAid: SEED_ADA_MUTUAL_AID,
    incidents: SEED_ADA_INCIDENTS,
  };
}

export async function exportFullAdaBackupFromDb(): Promise<AdaFullBackup> {
  const state = await initAndLoadAdaDb();
  return {
    schemaVersion: 3,
    exportedAt: new Date().toISOString(),
    app: 'ADA-System',
    settings: state.settings,
    members: state.members,
    payments: state.payments,
    penalties: state.penalties,
    expenses: state.expenses,
    trips: state.trips,
    mutualAid: state.mutualAid,
    incidents: state.incidents,
  };
}

async function clearStoresForImport(clearQueue: boolean): Promise<void> {
  const db = await openDatabase();
  const stores = clearQueue ? [...ALL_STORES, SYNC_QUEUE_STORE] : [...ALL_STORES];
  const tx = db.transaction(stores, 'readwrite');
  for (const s of stores) tx.objectStore(s).clear();
  await txComplete(tx);
  db.close();
}

async function bulkPutInChunks<T extends {id: string}>(
  storeName: AdaStoreName,
  records: T[],
  chunkSize: number,
  label: string,
  onProgress?: (msg: string) => void
): Promise<void> {
  if (records.length === 0) return;
  for (let i = 0; i < records.length; i += chunkSize) {
    const end = Math.min(i + chunkSize, records.length);
    onProgress?.(`Writing ${label} (${i + 1}–${end} of ${records.length})...`);
    await bulkPutAda(storeName, records.slice(i, end));
  }
}

export interface ImportAdaBackupOptions {
  mode?: 'replace' | 'merge';
  onProgress?: (msg: string) => void;
}

export async function importAdaBackup(
  backup: AdaFullBackup,
  options?: ImportAdaBackupOptions
): Promise<LoadedAdaState> {
  const mode = options?.mode ?? 'replace';
  const onProgress = options?.onProgress;
  const {mergeRecordFields, mergeRecordLists, stampRecordFieldTimestamps} = await import(
    '../utils/syncMerge'
  );
  const {nextAvailableAdaMemberId} = await import('../utils/formatters');

  const nowIso = new Date().toISOString();
  const ensureStamped = <T extends {id: string; createdAt?: string; updatedAt?: string; fieldTimestamps?: Record<string, string>}>(
    list: unknown
  ): T[] => {
    if (!Array.isArray(list)) return [];
    const cleaned: T[] = [];
    for (const raw of list) {
      if (!raw || typeof raw !== 'object') continue;
      const item = raw as T;
      if (!item.id || typeof item.id !== 'string') continue;
      if (!item.fieldTimestamps || Object.keys(item.fieldTimestamps).length === 0) {
        cleaned.push(
          stampRecordFieldTimestamps(item, undefined, item.updatedAt || item.createdAt || nowIso)
        );
      } else {
        cleaned.push(item);
      }
    }
    return cleaned;
  };

  onProgress?.('Preparing backup records...');
  const inMembers = ensureStamped<AdaMember>(backup.members).map((m) => ({
    ...m,
    children: Array.isArray(m.children) ? m.children : [],
    isMarried: Boolean(m.isMarried || m.spouse?.name),
    createdAt: m.createdAt || nowIso,
  }));
  const inPayments = ensureStamped<AdaPayment>(backup.payments);
  const inPenalties = ensureStamped<AdaPenalty>(backup.penalties);
  const inExpenses = ensureStamped<AdaExpense>(backup.expenses);
  const inTrips = ensureStamped<AdaTrip>(backup.trips);
  const inMutualAid = ensureStamped<AdaMutualAidPayout>(backup.mutualAid);
  const inIncidents = ensureStamped<AdaIncidentAdvance>(backup.incidents);

  const existingSettingsRows = await getAllAda<AdaSettings>('settings');
  const existingPrimarySettings = existingSettingsRows.find((s) => s.id === 'primary');

  const hasValidBackupSettings =
    backup.preserveSettings !== true &&
    Boolean(backup.settings) &&
    typeof backup.settings === 'object' &&
    Object.keys(backup.settings ?? {}).length > 0;

  let settingsToStore: AdaSettings;
  if (!hasValidBackupSettings) {
    settingsToStore = existingPrimarySettings ?? DEFAULT_ADA_SETTINGS;
  } else {
    const rawBackupSettings = backup.settings as Partial<AdaSettings>;
    const incomingSettingsRaw: AdaSettings = {
      ...DEFAULT_ADA_SETTINGS,
      ...rawBackupSettings,
      id: 'primary',
      incomingCategories: Array.isArray(rawBackupSettings.incomingCategories)
        ? rawBackupSettings.incomingCategories
        : DEFAULT_ADA_SETTINGS.incomingCategories,
      outgoingCategories: Array.isArray(rawBackupSettings.outgoingCategories)
        ? rawBackupSettings.outgoingCategories
        : DEFAULT_ADA_SETTINGS.outgoingCategories,
      penaltyPresets: Array.isArray(rawBackupSettings.penaltyPresets)
        ? rawBackupSettings.penaltyPresets
        : DEFAULT_ADA_SETTINGS.penaltyPresets,
      reviewerRoles: Array.isArray(rawBackupSettings.reviewerRoles)
        ? rawBackupSettings.reviewerRoles
        : DEFAULT_ADA_SETTINGS.reviewerRoles,
    };
    const incomingSettings =
      !incomingSettingsRaw.fieldTimestamps ||
      Object.keys(incomingSettingsRaw.fieldTimestamps).length === 0
        ? stampRecordFieldTimestamps(
            incomingSettingsRaw,
            undefined,
            incomingSettingsRaw.updatedAt || nowIso
          )
        : incomingSettingsRaw;

    if (mode === 'merge' && existingPrimarySettings) {
      const mergedS = mergeRecordFields(incomingSettings, existingPrimarySettings);
      settingsToStore = {
        ...mergedS,
        id: 'primary',
        supabaseUrl: existingPrimarySettings.supabaseUrl || incomingSettings.supabaseUrl,
        supabaseAnonKey:
          existingPrimarySettings.supabaseAnonKey || incomingSettings.supabaseAnonKey,
        supabaseSyncKey:
          existingPrimarySettings.supabaseSyncKey || incomingSettings.supabaseSyncKey,
        autoSyncOnline:
          existingPrimarySettings.autoSyncOnline ?? incomingSettings.autoSyncOnline,
        lastSyncedAt: existingPrimarySettings.lastSyncedAt || incomingSettings.lastSyncedAt,
      };
    } else {
      settingsToStore = {
        ...incomingSettings,
        id: 'primary',
        supabaseUrl: incomingSettings.supabaseUrl || existingPrimarySettings?.supabaseUrl,
        supabaseAnonKey:
          incomingSettings.supabaseAnonKey || existingPrimarySettings?.supabaseAnonKey,
        supabaseSyncKey:
          incomingSettings.supabaseSyncKey || existingPrimarySettings?.supabaseSyncKey,
        autoSyncOnline:
          incomingSettings.autoSyncOnline ?? existingPrimarySettings?.autoSyncOnline,
      };
    }
  }

  let finalMembers = inMembers;
  let finalPayments = inPayments;
  let finalPenalties = inPenalties;
  let finalExpenses = inExpenses;
  let finalTrips = inTrips;
  let finalMutualAid = inMutualAid;
  let finalIncidents = inIncidents;

  let toUploadMembers: AdaMember[] = [];
  let toUploadPayments: AdaPayment[] = [];
  let toUploadPenalties: AdaPenalty[] = [];
  let toUploadExpenses: AdaExpense[] = [];
  let toUploadTrips: AdaTrip[] = [];
  let toUploadMutualAid: AdaMutualAidPayout[] = [];
  let toUploadIncidents: AdaIncidentAdvance[] = [];

  if (mode === 'merge') {
    onProgress?.('Merging backup with existing device records...');
    const [
      localMembers,
      localPayments,
      localPenalties,
      localExpenses,
      localTrips,
      localMutualAid,
      localIncidents,
      queueItems,
    ] = await Promise.all([
      getAllAda<AdaMember>('members'),
      getAllAda<AdaPayment>('payments'),
      getAllAda<AdaPenalty>('penalties'),
      getAllAda<AdaExpense>('expenses'),
      getAllAda<AdaTrip>('trips'),
      getAllAda<AdaMutualAidPayout>('mutualAid'),
      getAllAda<AdaIncidentAdvance>('incidents'),
      getAllSyncQueue(),
    ]);

    const seedMemberIds = new Set(SEED_ADA_MEMBERS.map((m) => m.id));
    const localIsUntouchedDemo =
      !existingPrimarySettings?.lastSyncedAt &&
      !existingPrimarySettings?.lastImportedAt &&
      queueItems.length === 0 &&
      localMembers.length > 0 &&
      localMembers.every((m) => seedMemberIds.has(m.id)) &&
      inMembers.some((m) => !seedMemberIds.has(m.id));

    const effectiveLocalMembers = localIsUntouchedDemo ? [] : localMembers;
    const effectiveLocalPayments = localIsUntouchedDemo ? [] : localPayments;
    const effectiveLocalPenalties = localIsUntouchedDemo ? [] : localPenalties;
    const effectiveLocalExpenses = localIsUntouchedDemo ? [] : localExpenses;
    const effectiveLocalTrips = localIsUntouchedDemo ? [] : localTrips;
    const effectiveLocalMutualAid = localIsUntouchedDemo ? [] : localMutualAid;
    const effectiveLocalIncidents = localIsUntouchedDemo ? [] : localIncidents;

    const pendingByEntity = (entity: SyncQueueEntity) =>
      new Set(queueItems.filter((q) => q.entity === entity).map((q) => q.recordId));

    const membersRes = mergeRecordLists(
      inMembers,
      effectiveLocalMembers,
      pendingByEntity('members')
    );
    const paymentsRes = mergeRecordLists(
      inPayments,
      effectiveLocalPayments,
      pendingByEntity('payments')
    );
    const penaltiesRes = mergeRecordLists(
      inPenalties,
      effectiveLocalPenalties,
      pendingByEntity('penalties')
    );
    const expensesRes = mergeRecordLists(
      inExpenses,
      effectiveLocalExpenses,
      pendingByEntity('expenses')
    );
    const tripsRes = mergeRecordLists(
      inTrips,
      effectiveLocalTrips,
      pendingByEntity('trips')
    );
    const aidRes = mergeRecordLists(
      inMutualAid,
      effectiveLocalMutualAid,
      pendingByEntity('mutualAid')
    );
    const incidentsRes = mergeRecordLists(
      inIncidents,
      effectiveLocalIncidents,
      pendingByEntity('incidents')
    );

    // Deduplicate ADA-XXXX member codes cleanly across both devices' offline exports
    const seenCodes = new Set<string>();
    const dedupedMembers: AdaMember[] = [];
    const localIdSet = new Set(localMembers.map((m) => m.id));
    for (const m of membersRes.merged) {
      const codeKey = m.memberId.trim().toUpperCase();
      if (!m.deletedAt && seenCodes.has(codeKey)) {
        const nextCode = nextAvailableAdaMemberId(dedupedMembers);
        const reassigned: AdaMember = stampRecordFieldTimestamps(
          {...m, memberId: nextCode},
          m
        );
        dedupedMembers.push(reassigned);
        seenCodes.add(nextCode.toUpperCase());
      } else {
        dedupedMembers.push(m);
        if (!m.deletedAt) seenCodes.add(codeKey);
      }
    }

    finalMembers = dedupedMembers;
    finalPayments = paymentsRes.merged;
    finalPenalties = penaltiesRes.merged;
    finalExpenses = expensesRes.merged;
    finalTrips = tripsRes.merged;
    finalMutualAid = aidRes.merged;
    finalIncidents = incidentsRes.merged;

    // Queue records added/changed by the imported backup for Supabase sync
    const incomingMemberIds = new Set(inMembers.map((m) => m.id));
    const incomingPaymentIds = new Set(inPayments.map((p) => p.id));
    const incomingPenaltyIds = new Set(inPenalties.map((p) => p.id));
    const incomingExpenseIds = new Set(inExpenses.map((e) => e.id));
    const incomingTripIds = new Set(inTrips.map((t) => t.id));
    const incomingAidIds = new Set(inMutualAid.map((a) => a.id));
    const incomingIncidentIds = new Set(inIncidents.map((i) => i.id));

    toUploadMembers = finalMembers.filter(
      (m) => incomingMemberIds.has(m.id) || !localIdSet.has(m.id)
    );
    toUploadPayments = finalPayments.filter((p) => incomingPaymentIds.has(p.id));
    toUploadPenalties = finalPenalties.filter((p) => incomingPenaltyIds.has(p.id));
    toUploadExpenses = finalExpenses.filter((e) => incomingExpenseIds.has(e.id));
    toUploadTrips = finalTrips.filter((t) => incomingTripIds.has(t.id));
    toUploadMutualAid = finalMutualAid.filter((a) => incomingAidIds.has(a.id));
    toUploadIncidents = finalIncidents.filter((i) => incomingIncidentIds.has(i.id));
  }

  onProgress?.('Clearing old local cache...');
  await clearStoresForImport(mode === 'replace');

  await putAda('settings', {
    ...settingsToStore,
    id: 'primary',
    lastImportedAt: nowIso,
  });
  await bulkPutInChunks('members', finalMembers, 25, 'members & photos', onProgress);
  await bulkPutInChunks('payments', finalPayments, 25, 'payments & receipts', onProgress);
  await bulkPutInChunks('penalties', finalPenalties, 50, 'penalties', onProgress);
  await bulkPutInChunks('expenses', finalExpenses, 50, 'expenses', onProgress);
  await bulkPutInChunks('trips', finalTrips, 50, 'trips', onProgress);
  await bulkPutInChunks('mutualAid', finalMutualAid, 50, 'mutual aid records', onProgress);
  await bulkPutInChunks('incidents', finalIncidents, 50, 'incident advances', onProgress);

  const hasSupabaseCfg = Boolean(
    settingsToStore.supabaseUrl?.trim() &&
      settingsToStore.supabaseAnonKey?.trim() &&
      (settingsToStore.supabaseSyncKey?.trim().length ?? 0) >= 6
  );

  if (mode === 'merge' && hasSupabaseCfg) {
    onProgress?.('Queuing merged changes for cloud sync...');
    await Promise.all([
      enqueueBulkSyncItems('members', toUploadMembers),
      enqueueBulkSyncItems('payments', toUploadPayments),
      enqueueBulkSyncItems('penalties', toUploadPenalties),
      enqueueBulkSyncItems('expenses', toUploadExpenses),
      enqueueBulkSyncItems('trips', toUploadTrips),
      enqueueBulkSyncItems('mutualAid', toUploadMutualAid),
      enqueueBulkSyncItems('incidents', toUploadIncidents),
    ]);
  }

  onProgress?.('Finalizing database...');
  return initAndLoadAdaDb();
}

export async function applyCloudSnapshotToLocal(
  snapshot: Partial<LoadedAdaState>,
  localSettings: AdaSettings
): Promise<LoadedAdaState> {
  const {mergeRecordFields, mergeRecordLists} = await import('../utils/syncMerge');
  const {nextAvailableAdaMemberId} = await import('../utils/formatters');

  const [
    localMembers,
    localPayments,
    localPenalties,
    localExpenses,
    localTrips,
    localMutualAid,
    localIncidents,
    queueItems,
  ] = await Promise.all([
    getAllAda<AdaMember>('members'),
    getAllAda<AdaPayment>('payments'),
    getAllAda<AdaPenalty>('penalties'),
    getAllAda<AdaExpense>('expenses'),
    getAllAda<AdaTrip>('trips'),
    getAllAda<AdaMutualAidPayout>('mutualAid'),
    getAllAda<AdaIncidentAdvance>('incidents'),
    getAllSyncQueue(),
  ]);

  const pendingByEntity = (entity: SyncQueueEntity) =>
    new Set(queueItems.filter((q) => q.entity === entity).map((q) => q.recordId));

  const seedMemberIds = new Set(SEED_ADA_MEMBERS.map((m) => m.id));
  const seedPaymentIds = new Set(SEED_ADA_PAYMENTS.map((p) => p.id));
  const seedPenaltyIds = new Set(SEED_ADA_PENALTIES.map((p) => p.id));
  const seedExpenseIds = new Set(SEED_ADA_EXPENSES.map((e) => e.id));
  const seedTripIds = new Set(SEED_ADA_TRIPS.map((t) => t.id));
  const seedAidIds = new Set(SEED_ADA_MUTUAL_AID.map((a) => a.id));
  const seedIncidentIds = new Set(SEED_ADA_INCIDENTS.map((i) => i.id));

  const cloudMembers = snapshot.members ?? [];
  const cloudPayments = snapshot.payments ?? [];
  const cloudPenalties = snapshot.penalties ?? [];
  const cloudExpenses = snapshot.expenses ?? [];
  const cloudTrips = snapshot.trips ?? [];
  const cloudAid = snapshot.mutualAid ?? [];
  const cloudIncidents = snapshot.incidents ?? [];

  const hasCloudWorkspace =
    Boolean(snapshot.settings) ||
    cloudMembers.length > 0 ||
    cloudPayments.length > 0 ||
    cloudPenalties.length > 0 ||
    cloudExpenses.length > 0 ||
    cloudTrips.length > 0 ||
    cloudAid.length > 0 ||
    cloudIncidents.length > 0;

  const filterUntouchedSeed = <T extends {id: string}>(
    cloud: T[],
    local: T[],
    seedIds: Set<string>,
    pending: Set<string>
  ): T[] => {
    if (!hasCloudWorkspace) return local;
    const cloudIds = new Set(cloud.map((c) => c.id));
    return local.filter(
      (item) => cloudIds.has(item.id) || pending.has(item.id) || !seedIds.has(item.id)
    );
  };

  const memPending = pendingByEntity('members');
  const payPending = pendingByEntity('payments');
  const penPending = pendingByEntity('penalties');
  const expPending = pendingByEntity('expenses');
  const trpPending = pendingByEntity('trips');
  const aidPending = pendingByEntity('mutualAid');
  const incPending = pendingByEntity('incidents');

  const membersRes = mergeRecordLists(
    cloudMembers,
    filterUntouchedSeed(cloudMembers, localMembers, seedMemberIds, memPending),
    memPending
  );
  const paymentsRes = mergeRecordLists(
    cloudPayments,
    filterUntouchedSeed(cloudPayments, localPayments, seedPaymentIds, payPending),
    payPending
  );
  const penaltiesRes = mergeRecordLists(
    cloudPenalties,
    filterUntouchedSeed(cloudPenalties, localPenalties, seedPenaltyIds, penPending),
    penPending
  );
  const expensesRes = mergeRecordLists(
    cloudExpenses,
    filterUntouchedSeed(cloudExpenses, localExpenses, seedExpenseIds, expPending),
    expPending
  );
  const tripsRes = mergeRecordLists(
    cloudTrips,
    filterUntouchedSeed(cloudTrips, localTrips, seedTripIds, trpPending),
    trpPending
  );
  const aidRes = mergeRecordLists(
    cloudAid,
    filterUntouchedSeed(cloudAid, localMutualAid, seedAidIds, aidPending),
    aidPending
  );
  const incidentsRes = mergeRecordLists(
    cloudIncidents,
    filterUntouchedSeed(cloudIncidents, localIncidents, seedIncidentIds, incPending),
    incPending
  );

  // Deduplicate any memberId collisions if a local-only member shares an ADA-XXXX code with cloud
  const seenMemberCodes = new Set<string>();
  const finalMembers: AdaMember[] = [];
  const reassignedUploadIds = new Set(membersRes.toUpload.map((m) => m.id));
  for (const m of membersRes.merged) {
    const codeKey = m.memberId.trim().toUpperCase();
    if (seenMemberCodes.has(codeKey)) {
      const nextCode = nextAvailableAdaMemberId(finalMembers);
      const updatedMember: AdaMember = {
        ...m,
        memberId: nextCode,
      };
      finalMembers.push(updatedMember);
      seenMemberCodes.add(nextCode.toUpperCase());
      if (!reassignedUploadIds.has(updatedMember.id)) {
        membersRes.toUpload.push(updatedMember);
        reassignedUploadIds.add(updatedMember.id);
      } else {
        const idx = membersRes.toUpload.findIndex((u) => u.id === updatedMember.id);
        if (idx >= 0) membersRes.toUpload[idx] = updatedMember;
      }
    } else {
      finalMembers.push(m);
      seenMemberCodes.add(codeKey);
    }
  }

  const validMemberIds = new Set(finalMembers.map((m) => m.id));
  const dropOrphanSeed = <T extends {id: string; memberId?: string}>(
    list: T[],
    seedIds: Set<string>
  ): T[] => {
    if (finalMembers.length === 0) return list;
    return list.filter(
      (item) =>
        !(
          seedIds.has(item.id) &&
          item.memberId &&
          !validMemberIds.has(item.memberId)
        )
    );
  };

  const finalPayments = dropOrphanSeed(paymentsRes.merged, seedPaymentIds);
  const finalPenalties = dropOrphanSeed(penaltiesRes.merged, seedPenaltyIds);
  const finalTrips = dropOrphanSeed(tripsRes.merged, seedTripIds);
  const finalAid = dropOrphanSeed(aidRes.merged, seedAidIds);
  const finalIncidents = dropOrphanSeed(incidentsRes.merged, seedIncidentIds);

  const db = await openDatabase();
  const tx = db.transaction(ALL_STORES, 'readwrite');
  for (const s of ALL_STORES) tx.objectStore(s).clear();
  const baseMergedSettings = snapshot.settings
    ? mergeRecordFields(snapshot.settings, localSettings)
    : localSettings;
  const mergedSettings: AdaSettings = {
    ...baseMergedSettings,
    id: 'primary',
    loginUsername: localSettings.loginUsername,
    loginPassword: localSettings.loginPassword,
    supabaseUrl: localSettings.supabaseUrl,
    supabaseAnonKey: localSettings.supabaseAnonKey,
    supabaseSyncKey: localSettings.supabaseSyncKey,
    autoSyncOnline: localSettings.autoSyncOnline,
    lastSyncedAt: new Date().toISOString(),
  };
  tx.objectStore('settings').put(mergedSettings);
  for (const m of finalMembers) tx.objectStore('members').put(m);
  for (const p of finalPayments) tx.objectStore('payments').put(p);
  for (const l of finalPenalties) tx.objectStore('penalties').put(l);
  for (const e of expensesRes.merged) tx.objectStore('expenses').put(e);
  for (const t of finalTrips) tx.objectStore('trips').put(t);
  for (const a of finalAid) tx.objectStore('mutualAid').put(a);
  for (const inc of finalIncidents) tx.objectStore('incidents').put(inc);
  await txComplete(tx);
  db.close();

  // Re-enqueue any local-only or locally-newer merged fields so they get pushed back up
  await Promise.all([
    enqueueBulkSyncItems('members', membersRes.toUpload),
    enqueueBulkSyncItems('payments', dropOrphanSeed(paymentsRes.toUpload, seedPaymentIds)),
    enqueueBulkSyncItems('penalties', dropOrphanSeed(penaltiesRes.toUpload, seedPenaltyIds)),
    enqueueBulkSyncItems('expenses', expensesRes.toUpload),
    enqueueBulkSyncItems('trips', dropOrphanSeed(tripsRes.toUpload, seedTripIds)),
    enqueueBulkSyncItems('mutualAid', dropOrphanSeed(aidRes.toUpload, seedAidIds)),
    enqueueBulkSyncItems('incidents', dropOrphanSeed(incidentsRes.toUpload, seedIncidentIds)),
  ]);

  return initAndLoadAdaDb();
}
