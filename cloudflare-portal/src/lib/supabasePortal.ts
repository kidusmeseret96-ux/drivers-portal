import {createClient, type SupabaseClient} from '@supabase/supabase-js';
import {DEFAULT_ADA_SETTINGS} from '../db/adaSeed';
import {isValidHolidayTheme} from '../themes/themes';
import {
  DEFAULT_MEMBER_ROLES,
  type AdaExpense,
  type AdaIncidentAdvance,
  type AdaMember,
  type AdaMutualAidPayout,
  type AdaPayment,
  type AdaPenalty,
  type AdaSettings,
  type AdaTrip,
  type HolidayTheme,
  type LanguageCode,
} from '../types/ada';
import {
  extractMemberMedia,
  extractPaymentMedia,
  extractSettingsMedia,
  getCachedMediaRecord,
  getPortalOutboxItems,
  getPortalSyncMeta,
  hydrateMemberWithMedia,
  hydratePaymentWithMedia,
  hydrateSettingsWithMedia,
  removePortalOutboxItem,
  saveMediaBatchToCache,
  savePortalSyncMeta,
  saveSingleMediaRecord,
  type AnyMediaPayload,
  type MediaEntity,
  type MemberMediaPayload,
  type PaymentMediaPayload,
  type SettingsMediaPayload,
} from './portalCacheDb';

const SUPABASE_URL = String(import.meta.env?.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
const SUPABASE_ANON_KEY = String(import.meta.env?.VITE_SUPABASE_ANON_KEY || '').trim();

export function isPortalConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

let cachedClient: SupabaseClient | null = null;

function getClient(): SupabaseClient {
  if (!isPortalConfigured()) {
    throw new Error(
      'Supabase environment variables (VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY) are not configured.'
    );
  }
  if (!cachedClient) {
    cachedClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return cachedClient;
}

export function isMissingRpcError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return (
    msg.includes('PGRST202') ||
    msg.includes('Could not find the function') ||
    msg.includes('does not exist')
  );
}

export interface PortalBranding {
  associationName: string;
  logoDataUrl?: string;
  language: LanguageCode;
  holidayTheme?: HolidayTheme;
}

export interface PortalSession {
  token: string;
  mustChangePassword: boolean;
  memberPk: string;
  memberId: string;
  fullName: string;
  role: string;
  isFullAccess: boolean;
}

export interface PortalWorkspace {
  isFullAccess: boolean;
  mustChangePassword: boolean;
  currentMember: AdaMember;
  settings: AdaSettings;
  members: AdaMember[];
  payments: AdaPayment[];
  penalties: AdaPenalty[];
  expenses: AdaExpense[];
  trips: AdaTrip[];
  mutualAid: AdaMutualAidPayout[];
  incidents: AdaIncidentAdvance[];
}

export interface PortalActiveIds {
  members: string[];
  payments: string[];
  penalties: string[];
  expenses: string[];
  trips: string[];
  mutualAid: string[];
  incidents: string[];
}

export interface PortalWorkspaceDelta extends PortalWorkspace {
  serverTime: string;
  hasDelta: boolean;
  activeIds?: Partial<PortalActiveIds>;
}

export interface PortalMediaBatchItem {
  id: string;
  updatedAt?: string;
  media: AnyMediaPayload;
}

export interface PortalMediaBatchResponse {
  entity: MediaEntity;
  items: PortalMediaBatchItem[];
  hasMore: boolean;
  nextCursor: string;
  serverTime: string;
}

export interface PortalRecordMediaResponse {
  entity: MediaEntity;
  id: string;
  updatedAt?: string;
  media: AnyMediaPayload;
}

export function getPortalFullAccessRoles(settings: AdaSettings): string[] {
  if (Array.isArray(settings.portalFullAccessRoles)) {
    return settings.portalFullAccessRoles;
  }
  const roles =
    settings.memberRoles && settings.memberRoles.length > 0
      ? settings.memberRoles
      : [...DEFAULT_MEMBER_ROLES];
  return roles.filter((r) => r.trim().toLowerCase() !== 'member');
}

export async function fetchPortalBranding(): Promise<PortalBranding> {
  if (!isPortalConfigured()) {
    return {
      associationName: DEFAULT_ADA_SETTINGS.associationName,
      language: 'en',
    };
  }
  const {data, error} = await getClient().rpc('portal_public_branding');
  if (error || !data) {
    return {
      associationName: DEFAULT_ADA_SETTINGS.associationName,
      language: 'en',
    };
  }
  const d = data as Partial<PortalBranding>;
  const holidayTheme: HolidayTheme = isValidHolidayTheme(d.holidayTheme)
    ? d.holidayTheme
    : 'none';
  return {
    associationName: d.associationName || DEFAULT_ADA_SETTINGS.associationName,
    logoDataUrl: d.logoDataUrl ?? undefined,
    language: (d.language as LanguageCode) || 'en',
    holidayTheme,
  };
}

export async function portalLogin(
  memberId: string,
  password: string
): Promise<PortalSession> {
  const {data, error} = await getClient().rpc('portal_login', {
    p_member_id: memberId.trim(),
    p_password: password,
  });
  if (error || !data) {
    throw new Error(error?.message || 'Invalid Member ID or password.');
  }
  return data as PortalSession;
}

export async function portalChangePassword(
  token: string,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const {error} = await getClient().rpc('portal_change_password', {
    p_token: token,
    p_current_password: currentPassword,
    p_new_password: newPassword,
  });
  if (error) {
    throw new Error(error.message || 'Failed to update password.');
  }
}

export async function portalLogout(token: string): Promise<void> {
  if (!isPortalConfigured() || !token) return;
  await getClient().rpc('portal_logout', {p_token: token});
}

export async function portalGetWorkspace(token: string): Promise<PortalWorkspace> {
  const {data, error} = await getClient().rpc('portal_get_workspace', {
    p_token: token,
  });
  if (error || !data) {
    throw new Error(error?.message || 'Unable to load portal data.');
  }
  const raw = data as Partial<PortalWorkspace>;
  return {
    isFullAccess: Boolean(raw.isFullAccess),
    mustChangePassword: Boolean(raw.mustChangePassword),
    currentMember: raw.currentMember as AdaMember,
    settings: {
      ...DEFAULT_ADA_SETTINGS,
      ...(raw.settings ?? {}),
      id: 'primary',
    },
    members: Array.isArray(raw.members) ? raw.members : [],
    payments: Array.isArray(raw.payments) ? raw.payments : [],
    penalties: Array.isArray(raw.penalties) ? raw.penalties : [],
    expenses: Array.isArray(raw.expenses) ? raw.expenses : [],
    trips: Array.isArray(raw.trips) ? raw.trips : [],
    mutualAid: Array.isArray(raw.mutualAid) ? raw.mutualAid : [],
    incidents: Array.isArray(raw.incidents) ? raw.incidents : [],
  };
}

export async function portalGetWorkspaceDelta(
  token: string,
  since: string | null = null
): Promise<PortalWorkspaceDelta> {
  const {data, error} = await getClient().rpc('portal_get_workspace_delta', {
    p_token: token,
    p_since: since,
  });
  if (error || !data) {
    const wrapped = new Error(error?.message || 'Unable to load portal delta.') as Error & {
      code?: string;
    };
    if (error?.code) wrapped.code = error.code;
    throw wrapped;
  }
  const raw = data as Partial<PortalWorkspaceDelta>;
  return {
    isFullAccess: Boolean(raw.isFullAccess),
    mustChangePassword: Boolean(raw.mustChangePassword),
    serverTime: raw.serverTime || new Date().toISOString(),
    hasDelta: Boolean(raw.hasDelta),
    currentMember: raw.currentMember as AdaMember,
    settings: {
      ...DEFAULT_ADA_SETTINGS,
      ...(raw.settings ?? {}),
      id: 'primary',
    },
    members: Array.isArray(raw.members) ? raw.members : [],
    payments: Array.isArray(raw.payments) ? raw.payments : [],
    penalties: Array.isArray(raw.penalties) ? raw.penalties : [],
    expenses: Array.isArray(raw.expenses) ? raw.expenses : [],
    trips: Array.isArray(raw.trips) ? raw.trips : [],
    mutualAid: Array.isArray(raw.mutualAid) ? raw.mutualAid : [],
    incidents: Array.isArray(raw.incidents) ? raw.incidents : [],
    activeIds: raw.activeIds,
  };
}

export async function portalGetMediaBatch(
  token: string,
  params: {
    since?: string | null;
    entity: MediaEntity;
    afterId?: string;
    limit?: number;
  }
): Promise<PortalMediaBatchResponse> {
  const {data, error} = await getClient().rpc('portal_get_media_batch', {
    p_token: token,
    p_since: params.since ?? null,
    p_entity: params.entity,
    p_after_id: params.afterId ?? '',
    p_limit: params.limit ?? 6,
  });
  if (error || !data) {
    throw new Error(error?.message || `Unable to sync ${params.entity} media.`);
  }
  const raw = data as Partial<PortalMediaBatchResponse>;
  return {
    entity: (raw.entity as MediaEntity) || params.entity,
    items: Array.isArray(raw.items) ? raw.items : [],
    hasMore: Boolean(raw.hasMore),
    nextCursor: raw.nextCursor || '',
    serverTime: raw.serverTime || new Date().toISOString(),
  };
}

export async function portalGetRecordMedia(
  token: string,
  entity: MediaEntity,
  recordId: string
): Promise<PortalRecordMediaResponse> {
  const {data, error} = await getClient().rpc('portal_get_record_media', {
    p_token: token,
    p_entity: entity,
    p_record_id: recordId,
  });
  if (error || !data) {
    throw new Error(error?.message || `Unable to load ${entity} images.`);
  }
  return data as PortalRecordMediaResponse;
}

export async function ensureMemberHydrated(
  token: string,
  member: AdaMember
): Promise<AdaMember> {
  if (member.photoDataUrl && member.signatureDataUrl) {
    return member;
  }
  const cached = await getCachedMediaRecord<MemberMediaPayload>('members', member.id);
  if (cached) {
    return hydrateMemberWithMedia(member, cached);
  }
  try {
    const res = await portalGetRecordMedia(token, 'members', member.id);
    const media = (res.media || {}) as MemberMediaPayload;
    if (Object.keys(media).length > 0) {
      await saveSingleMediaRecord('members', member.id, media, res.updatedAt);
      return hydrateMemberWithMedia(member, media);
    }
  } catch {
    // Offline or record has no media
  }
  const localMedia = extractMemberMedia(member);
  return Object.keys(localMedia).length > 0 ? member : member;
}

export async function ensurePaymentHydrated(
  token: string,
  payment: AdaPayment
): Promise<AdaPayment> {
  if (payment.proofImageDataUrl) return payment;
  const cached = await getCachedMediaRecord<PaymentMediaPayload>('payments', payment.id);
  if (cached) {
    return hydratePaymentWithMedia(payment, cached);
  }
  try {
    const res = await portalGetRecordMedia(token, 'payments', payment.id);
    const media = (res.media || {}) as PaymentMediaPayload;
    if (Object.keys(media).length > 0) {
      await saveSingleMediaRecord('payments', payment.id, media, res.updatedAt);
      return hydratePaymentWithMedia(payment, media);
    }
  } catch {
    // Offline or payment has no proof image
  }
  const local = extractPaymentMedia(payment);
  return Object.keys(local).length > 0 ? payment : payment;
}

export async function ensureSettingsHydrated(
  token: string,
  settings: AdaSettings
): Promise<AdaSettings> {
  const cached = await getCachedMediaRecord<SettingsMediaPayload>('settings', 'primary');
  if (cached) {
    return hydrateSettingsWithMedia(settings, cached);
  }
  try {
    const res = await portalGetRecordMedia(token, 'settings', 'primary');
    const media = (res.media || {}) as SettingsMediaPayload;
    if (Object.keys(media).length > 0) {
      await saveSingleMediaRecord('settings', 'primary', media, res.updatedAt);
      return hydrateSettingsWithMedia(settings, media);
    }
  } catch {
    // Offline or default branding assets in use
  }
  const local = extractSettingsMedia(settings);
  return Object.keys(local).length > 0 ? settings : settings;
}

export interface MediaSyncProgress {
  active: boolean;
  entity: MediaEntity | null;
  batchesDone: number;
  imagesCached: number;
}

export async function runBackgroundMediaSync(options: {
  token: string;
  ownerMemberPk: string;
  signal: AbortSignal;
  onSettingsMedia?: (media: SettingsMediaPayload) => void;
  onSelfMedia?: (media: MemberMediaPayload) => void;
  onProgress?: (progress: MediaSyncProgress) => void;
}): Promise<void> {
  const {token, ownerMemberPk, signal, onSettingsMedia, onSelfMedia, onProgress} = options;
  const meta = await getPortalSyncMeta();
  if (!meta || meta.ownerMemberPk !== ownerMemberPk || signal.aborted) return;

  const isDeltaRun = meta.mediaBackfillComplete && Boolean(meta.lastMediaSyncAt);
  const since = isDeltaRun ? meta.lastMediaSyncAt : null;

  const order: MediaEntity[] = ['settings', 'members', 'payments'];
  let startIndex = 0;
  let resumeCursor = '';
  if (!isDeltaRun && meta.mediaCursorEntity) {
    const idx = order.indexOf(meta.mediaCursorEntity);
    if (idx >= 0) {
      startIndex = idx;
      resumeCursor = meta.mediaCursorAfterId || '';
    }
  }

  let batchesDone = 0;
  let imagesCached = 0;
  let latestServerTime = meta.lastMediaSyncAt || new Date().toISOString();

  for (let i = startIndex; i < order.length; i++) {
    const entity = order[i];
    let afterId = i === startIndex ? resumeCursor : '';
    let hasMore = true;

    while (hasMore) {
      if (signal.aborted) return;
      onProgress?.({active: true, entity, batchesDone, imagesCached});

      const batch = await portalGetMediaBatch(token, {
        since,
        entity,
        afterId,
        limit: entity === 'settings' ? 1 : 6,
      });

      if (signal.aborted) return;

      if (batch.serverTime) {
        latestServerTime = batch.serverTime;
      }

      if (batch.items.length > 0) {
        await saveMediaBatchToCache(entity, batch.items);
        imagesCached += batch.items.length;

        if (entity === 'settings') {
          const settingsItem = batch.items.find((it) => it.id === 'primary');
          if (settingsItem?.media) {
            onSettingsMedia?.(settingsItem.media as SettingsMediaPayload);
          }
        } else if (entity === 'members') {
          const selfItem = batch.items.find((it) => it.id === ownerMemberPk);
          if (selfItem?.media) {
            onSelfMedia?.(selfItem.media as MemberMediaPayload);
          }
        }
      }

      batchesDone += 1;
      hasMore = batch.hasMore;
      afterId = batch.nextCursor;

      // Checkpoint progress after each small batch so slow/interrupted mobile connections resume cleanly
      const latestMeta = (await getPortalSyncMeta()) ?? meta;
      if (latestMeta.ownerMemberPk !== ownerMemberPk) return;
      await savePortalSyncMeta({
        ...latestMeta,
        mediaCursorEntity: hasMore ? entity : i + 1 < order.length ? order[i + 1] : null,
        mediaCursorAfterId: hasMore ? afterId : '',
        updatedAt: new Date().toISOString(),
      });

      if (hasMore) {
        await new Promise((resolve) => window.setTimeout(resolve, 60));
      }
    }
  }

  const finalMeta = (await getPortalSyncMeta()) ?? meta;
  if (finalMeta.ownerMemberPk !== ownerMemberPk || signal.aborted) return;
  await savePortalSyncMeta({
    ...finalMeta,
    lastMediaSyncAt: latestServerTime,
    mediaBackfillComplete: true,
    mediaCursorEntity: null,
    mediaCursorAfterId: '',
    updatedAt: new Date().toISOString(),
  });
  onProgress?.({active: false, entity: null, batchesDone, imagesCached});
}

export type PortalEntity =
  | 'members'
  | 'payments'
  | 'penalties'
  | 'expenses'
  | 'trips'
  | 'mutualAid'
  | 'incidents'
  | 'settings';

export async function portalAdminMutate(
  token: string,
  entity: PortalEntity,
  record: unknown
): Promise<void> {
  const {error} = await getClient().rpc('portal_admin_mutate', {
    p_token: token,
    p_entity: entity,
    p_record: record,
  });
  if (error) {
    throw new Error(error.message || `Failed to save ${entity}.`);
  }
}

export async function portalAdminResetMemberPassword(
  token: string,
  targetMemberPk: string
): Promise<void> {
  const {error} = await getClient().rpc('portal_admin_reset_member_password', {
    p_token: token,
    p_target_member_pk: targetMemberPk,
  });
  if (error) {
    throw new Error(error.message || 'Failed to reset member password.');
  }
}

export async function portalAdminSetMemberPassword(
  token: string,
  targetMemberPk: string,
  newPassword: string
): Promise<void> {
  const {error} = await getClient().rpc('portal_admin_set_member_password', {
    p_token: token,
    p_target_member_pk: targetMemberPk,
    p_new_password: newPassword.trim(),
  });
  if (error) {
    throw new Error(error.message || 'Failed to set member password.');
  }
}

export function isSessionAuthError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();
  return (
    msg.includes('unauthorized or expired session') ||
    msg.includes('member account is no longer active') ||
    msg.includes('session expired')
  );
}

export function isLikelyNetworkError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return true;
  }
  const msg = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();
  return (
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('network request failed') ||
    msg.includes('load failed') ||
    msg.includes('fetch failed') ||
    msg.includes('err_network') ||
    msg.includes('timeout') ||
    msg.includes('timed out') ||
    msg.includes('aborterror') ||
    msg.includes('service unavailable') ||
    msg.includes('bad gateway') ||
    msg.includes('gateway time-out') ||
    msg.includes('502') ||
    msg.includes('503') ||
    msg.includes('504')
  );
}

export function isPermanentOutboxRpcError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();
  return (
    msg.includes('member not found') ||
    msg.includes('portal password must be at least 4 characters') ||
    msg.includes('please choose a new password different from 0000') ||
    msg.includes('unknown entity') ||
    msg.includes('forbidden: office role required')
  );
}

export interface OutboxRpcExecutors {
  mutate: (token: string, entity: PortalEntity, record: unknown) => Promise<void>;
  resetPassword: (token: string, targetMemberPk: string) => Promise<void>;
  setPassword: (token: string, targetMemberPk: string, newPassword: string) => Promise<void>;
}

export async function flushPortalOutbox(
  token: string,
  executors: OutboxRpcExecutors = {
    mutate: portalAdminMutate,
    resetPassword: portalAdminResetMemberPassword,
    setPassword: portalAdminSetMemberPassword,
  }
): Promise<{flushed: number; remaining: number; dropped: number}> {
  const items = await getPortalOutboxItems();
  if (items.length === 0) {
    return {flushed: 0, remaining: 0, dropped: 0};
  }
  let flushed = 0;
  let dropped = 0;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    try {
      if (item.kind === 'mutate') {
        await executors.mutate(token, item.entity, item.record);
      } else if (item.kind === 'resetPassword') {
        await executors.resetPassword(token, item.targetMemberPk);
      } else if (item.kind === 'setPassword') {
        await executors.setPassword(token, item.targetMemberPk, item.newPassword);
      }
      await removePortalOutboxItem(item.queueId);
      flushed += 1;
    } catch (err) {
      if (isSessionAuthError(err)) {
        throw err;
      }
      if (isLikelyNetworkError(err)) {
        return {flushed, remaining: items.length - i, dropped};
      }
      if (isPermanentOutboxRpcError(err)) {
        await removePortalOutboxItem(item.queueId);
        dropped += 1;
        continue;
      }
      throw err;
    }
  }
  return {flushed, remaining: 0, dropped};
}

