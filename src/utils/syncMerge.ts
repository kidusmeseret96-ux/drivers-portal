import type {ChildDetails, SpouseDetails} from '../types/ada';

export interface SyncableRecord {
  id: string;
  createdAt?: string;
  updatedAt?: string;
  fieldTimestamps?: Record<string, string>;
}

function isEmptyValue(val: unknown): boolean {
  if (val === undefined || val === null) return true;
  if (typeof val === 'string') return val.trim() === '';
  if (Array.isArray(val)) return val.length === 0;
  return false;
}

function valuesEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (isEmptyValue(a) && isEmptyValue(b)) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;
  if (typeof a === 'object') {
    try {
      return JSON.stringify(a) === JSON.stringify(b);
    } catch {
      return false;
    }
  }
  return false;
}

const IGNORED_STAMP_KEYS = new Set(['id', 'createdAt', 'updatedAt', 'fieldTimestamps']);

/**
 * Stamps `fieldTimestamps` ONLY on fields that were changed compared to `prev`
 * (or non-empty fields on newly created records), so concurrent edits on different
 * fields from multiple devices never overwrite each other during sync.
 */
export function stampRecordFieldTimestamps<T extends SyncableRecord>(
  next: T,
  prev?: T,
  timestamp = new Date().toISOString()
): T {
  const nextStamps: Record<string, string> = {
    ...(prev?.fieldTimestamps ?? {}),
    ...(next.fieldTimestamps ?? {}),
  };

  const nextRecord = next as unknown as Record<string, unknown>;
  const prevRecord = prev as unknown as Record<string, unknown> | undefined;

  if (!prevRecord) {
    for (const [key, val] of Object.entries(nextRecord)) {
      if (IGNORED_STAMP_KEYS.has(key)) continue;
      if (!isEmptyValue(val) && !nextStamps[key]) {
        nextStamps[key] = timestamp;
      }
    }
  } else {
    const allKeys = new Set([...Object.keys(prevRecord), ...Object.keys(nextRecord)]);
    for (const key of allKeys) {
      if (IGNORED_STAMP_KEYS.has(key)) continue;
      if (!valuesEqual(prevRecord[key], nextRecord[key])) {
        nextStamps[key] = timestamp;
      }
    }
  }

  return {
    ...next,
    updatedAt: timestamp,
    fieldTimestamps: nextStamps,
  };
}

function mergeSpouseDetails(
  existing: SpouseDetails | undefined,
  incoming: SpouseDetails | undefined,
  preferIncoming: boolean
): SpouseDetails | undefined {
  if (!existing) return incoming;
  if (!incoming) return existing;

  const primary = preferIncoming ? incoming : existing;
  const secondary = preferIncoming ? existing : incoming;
  const merged: SpouseDetails = {
    name: !isEmptyValue(primary.name) ? primary.name : secondary.name,
    age: !isEmptyValue(primary.age) ? primary.age : secondary.age,
    occupation: !isEmptyValue(primary.occupation) ? primary.occupation : secondary.occupation,
    phone: !isEmptyValue(primary.phone) ? primary.phone : secondary.phone,
    photoDataUrl: !isEmptyValue(primary.photoDataUrl)
      ? primary.photoDataUrl
      : secondary.photoDataUrl,
    faydaFrontDataUrl: !isEmptyValue(primary.faydaFrontDataUrl)
      ? primary.faydaFrontDataUrl
      : secondary.faydaFrontDataUrl,
    faydaBackDataUrl: !isEmptyValue(primary.faydaBackDataUrl)
      ? primary.faydaBackDataUrl
      : secondary.faydaBackDataUrl,
  };
  return merged;
}

function mergeChildrenArrays(
  existing: ChildDetails[] | undefined,
  incoming: ChildDetails[] | undefined,
  preferIncoming: boolean
): ChildDetails[] {
  const exList = Array.isArray(existing) ? existing : [];
  const inList = Array.isArray(incoming) ? incoming : [];
  if (exList.length === 0) return inList;
  if (inList.length === 0) return exList;

  const byId = new Map<string, ChildDetails>();
  for (const child of exList) {
    if (child?.id) byId.set(child.id, child);
  }
  for (const child of inList) {
    if (!child?.id) continue;
    const prev = byId.get(child.id);
    if (!prev) {
      byId.set(child.id, child);
    } else {
      const primary = preferIncoming ? child : prev;
      const secondary = preferIncoming ? prev : child;
      byId.set(child.id, {
        id: child.id,
        name: !isEmptyValue(primary.name) ? primary.name : secondary.name,
        gender: !isEmptyValue(primary.gender) ? primary.gender : secondary.gender,
        dateOfBirth: !isEmptyValue(primary.dateOfBirth)
          ? primary.dateOfBirth
          : secondary.dateOfBirth,
        age: !isEmptyValue(primary.age) ? primary.age : secondary.age,
        occupationOrGrade: !isEmptyValue(primary.occupationOrGrade)
          ? primary.occupationOrGrade
          : secondary.occupationOrGrade,
        photoDataUrl: !isEmptyValue(primary.photoDataUrl)
          ? primary.photoDataUrl
          : secondary.photoDataUrl,
        faydaFrontDataUrl: !isEmptyValue(primary.faydaFrontDataUrl)
          ? primary.faydaFrontDataUrl
          : secondary.faydaFrontDataUrl,
        faydaBackDataUrl: !isEmptyValue(primary.faydaBackDataUrl)
          ? primary.faydaBackDataUrl
          : secondary.faydaBackDataUrl,
      });
    }
  }
  return Array.from(byId.values());
}

function statusPriority(status: unknown): number {
  switch (String(status ?? '')) {
    case 'Approved':
    case 'Rejected':
    case 'Paid':
    case 'Completed':
    case 'Cancelled':
    case 'Settled':
      return 2;
    case 'Pending':
    case 'Unpaid':
    case 'Dispatched':
    case 'Open':
      return 1;
    default:
      return 0;
  }
}

/**
 * Merges two versions of the same record (`existing` e.g. cloud, `incoming` e.g. local)
 * field-by-field without losing edits made concurrently on different devices.
 */
export function mergeRecordFields<T extends SyncableRecord>(
  existing: T,
  incoming: T
): T {
  const exObj = existing as unknown as Record<string, unknown>;
  const inObj = incoming as unknown as Record<string, unknown>;
  const exTs = existing.fieldTimestamps ?? {};
  const inTs = incoming.fieldTimestamps ?? {};
  const mergedTs: Record<string, string> = {...exTs};
  const result: Record<string, unknown> = {...exObj};

  const allKeys = new Set([
    ...Object.keys(exObj),
    ...Object.keys(inObj),
    ...Object.keys(exTs),
    ...Object.keys(inTs),
  ]);
  for (const key of allKeys) {
    if (key === 'fieldTimestamps' || key === 'updatedAt') continue;
    const exVal = exObj[key];
    const inVal = inObj[key];
    const exT = exTs[key];
    const inT = inTs[key];

    if (valuesEqual(exVal, inVal)) {
      if (inT && (!exT || inT > exT)) mergedTs[key] = inT;
      continue;
    }

    let takeIncoming: boolean;
    if (exT && inT) {
      takeIncoming = inT >= exT;
    } else if (inT && !exT) {
      if (
        key === 'bloodType' &&
        inVal === 'O+' &&
        !isEmptyValue(exVal) &&
        exVal !== 'O+' &&
        inT <= (incoming.createdAt ?? inT)
      ) {
        takeIncoming = false;
      } else {
        takeIncoming = true;
      }
    } else if (exT && !inT) {
      if (!incoming.fieldTimestamps && isEmptyValue(exVal) && !isEmptyValue(inVal)) {
        takeIncoming = true;
      } else {
        takeIncoming = false;
      }
    } else {
      // Neither field is timestamped: preserve non-empty data and higher workflow status
      if (isEmptyValue(inVal) && !isEmptyValue(exVal)) {
        takeIncoming = false;
      } else if (!isEmptyValue(inVal) && isEmptyValue(exVal)) {
        takeIncoming = true;
      } else if (key === 'bloodType' && inVal === 'O+' && exVal !== 'O+') {
        takeIncoming = false;
      } else if (key === 'status' && statusPriority(exVal) !== statusPriority(inVal)) {
        takeIncoming = statusPriority(inVal) > statusPriority(exVal);
      } else {
        takeIncoming = true;
      }
    }

    if (key === 'spouse' && exVal && inVal && typeof exVal === 'object' && typeof inVal === 'object') {
      result[key] = mergeSpouseDetails(
        exVal as SpouseDetails | undefined,
        inVal as SpouseDetails | undefined,
        takeIncoming
      );
    } else if (key === 'children' && Array.isArray(exVal) && Array.isArray(inVal)) {
      result[key] = mergeChildrenArrays(
        exVal as ChildDetails[],
        inVal as ChildDetails[],
        takeIncoming
      );
    } else {
      const chosenVal = takeIncoming ? inVal : exVal;
      if (chosenVal === undefined || chosenVal === null) {
        delete result[key];
      } else {
        result[key] = chosenVal;
      }
    }

    const chosenTs = takeIncoming ? inT : exT;
    if (chosenTs) mergedTs[key] = chosenTs;
  }

  const latestUpdated =
    existing.updatedAt && incoming.updatedAt
      ? existing.updatedAt > incoming.updatedAt
        ? existing.updatedAt
        : incoming.updatedAt
      : incoming.updatedAt ?? existing.updatedAt;

  if (latestUpdated) result.updatedAt = latestUpdated;
  if (Object.keys(mergedTs).length > 0) result.fieldTimestamps = mergedTs;
  return result as T;
}

/**
 * Merges a cloud snapshot array with local records so pulling from the cloud
 * NEVER deletes local-only records or overwrites pending local field edits.
 */
export function mergeRecordLists<T extends SyncableRecord>(
  cloudList: T[],
  localList: T[],
  pendingLocalIds: Set<string>
): {merged: T[]; toUpload: T[]} {
  const cloudMap = new Map<string, T>();
  for (const item of cloudList) {
    if (item?.id) cloudMap.set(item.id, item);
  }

  const localMap = new Map<string, T>();
  for (const item of localList) {
    if (item?.id) localMap.set(item.id, item);
  }

  const merged: T[] = [];
  const toUpload: T[] = [];
  const seen = new Set<string>();

  for (const cloudItem of cloudList) {
    if (!cloudItem?.id) continue;
    seen.add(cloudItem.id);
    const localItem = localMap.get(cloudItem.id);
    if (!localItem) {
      merged.push(cloudItem);
      continue;
    }
    const combined = mergeRecordFields(cloudItem, localItem);
    merged.push(combined);
    if (pendingLocalIds.has(cloudItem.id) || !valuesEqual(combined, cloudItem)) {
      toUpload.push(combined);
    }
  }

  // Keep any local records that aren't in cloud yet (unless local only had seed records on a brand-new empty DB)
  for (const localItem of localList) {
    if (!localItem?.id || seen.has(localItem.id)) continue;
    merged.push(localItem);
    toUpload.push(localItem);
  }

  return {merged, toUpload};
}
