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
 * Stamps `fieldTimestamps` ONLY on fields changed compared to `prev`
 * (or non-empty fields on newly created records), matching Desktop CRDT
 * merge semantics so portal edits never revert when synced with the office app.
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

/**
 * Merges incoming fields onto a base object while ignoring own-property `undefined`
 * keys so hydrated images on `base` are preserved if an incoming delta/stripped copy omits them.
 */
export function mergeDefinedFields<T extends object>(base: T, incoming: Partial<T>): T {
  const out = {...base} as Record<string, unknown>;
  for (const [key, value] of Object.entries(incoming as Record<string, unknown>)) {
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out as T;
}
