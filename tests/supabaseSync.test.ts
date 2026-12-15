import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {beforeEach, describe, it} from 'node:test';
import {
  enqueueSyncItem,
  getAllSyncQueue,
  getSyncQueueCount,
  initAndLoadAdaDb,
} from '../src/db/adaDb';
import {DEFAULT_ADA_SETTINGS} from '../src/db/adaSeed';
import {
  flushSyncQueueToSupabase,
  getDefaultFullAccessRoles,
  isSupabaseSyncConfigured,
  pullSnapshotFromSupabase,
  pushFullSnapshotToSupabase,
  resolveSupabaseConfig,
} from '../src/db/supabaseSync';
import {mergeRecordFields} from '../src/utils/syncMerge';
import type {AdaMember, AdaPayment, AdaSettings} from '../src/types/ada';
import {
  applyWorkspaceDeltaToCache,
  clearPortalCacheDataOnly,
  clearSavedPortalSession,
  enqueuePortalOutbox,
  getCachedMediaRecord,
  getPortalOutboxCount,
  getPortalOutboxItems,
  getSavedPortalSession,
  getSavedPortalSessionSync,
  hydrateMemberWithMedia,
  loadCachedPortalWorkspace,
  removePortalOutboxItem,
  saveMediaBatchToCache,
  savePortalSession,
  stripMemberMedia,
  stripPaymentMedia,
  stripSettingsMedia,
  upsertCachedPortalRecord,
} from '../cloudflare-portal/src/lib/portalCacheDb';
import {
  flushPortalOutbox,
  isLikelyNetworkError,
  isPermanentOutboxRpcError,
} from '../cloudflare-portal/src/lib/supabasePortal';
import {
  mergeDefinedFields,
  stampRecordFieldTimestamps,
} from '../cloudflare-portal/src/utils/syncMerge';
import {
  createSimulatedSupabaseServer,
  installTestGlobals,
  resetMockIndexedDb,
  restoreFetch,
  setNavigatorOnline,
} from './helpers/testEnv';

installTestGlobals();

function makeConfiguredSettings(overrides: Partial<AdaSettings> = {}): AdaSettings {
  return {
    ...DEFAULT_ADA_SETTINGS,
    supabaseUrl: 'https://ada-test.supabase.co',
    supabaseAnonKey: 'anon-key-valid',
    supabaseSyncKey: 'secret-123',
    loginUsername: 'office-admin',
    loginPassword: 'secret-password',
    ...overrides,
  };
}

function makeHeavyImageMember(idx: number, imageCharLength = 600_000): AdaMember {
  const bigImg = `data:image/jpeg;base64,${'A'.repeat(imageCharLength)}`;
  return {
    id: `heavy_${idx}`,
    memberId: `ADA-${String(idx + 10).padStart(4, '0')}`,
    fullName: `Heavy Member ${idx}`,
    phone: `+2519110000${idx}`,
    gender: 'Male',
    dateOfBirth: '1986-01-01',
    age: 40,
    bloodType: 'O+',
    vehiclePlate: `ET-3-800${idx}`,
    role: 'Member',
    employer: 'Self-Employed',
    location: 'Adama',
    joinDate: '2026-01-01',
    status: 'Active',
    emergencyContactName: 'Emergency',
    emergencyContactPhone: '+251911999999',
    licenseNumber: `DL-${idx}`,
    licenseExpiry: '2028-01-01',
    isMarried: false,
    children: [],
    photoDataUrl: bigImg,
    createdAt: '2026-06-01T10:00:00.000Z',
    updatedAt: '2026-06-01T10:00:00.000Z',
  };
}

describe('supabaseSync: config resolution, chunking, credential stripping & RPC client', () => {
  beforeEach(() => {
    resetMockIndexedDb();
    setNavigatorOnline(true);
    restoreFetch();
  });

  it('resolveSupabaseConfig & isSupabaseSyncConfigured validate URL/Key/SyncKey priority and 6-char guard', () => {
    const valid = makeConfiguredSettings({supabaseUrl: 'https://demo.supabase.co/'});
    const cfg = resolveSupabaseConfig(valid);
    assert.equal(cfg.url, 'https://demo.supabase.co');
    assert.equal(cfg.anonKey, 'anon-key-valid');
    assert.equal(cfg.syncKey, 'secret-123');
    assert.equal(isSupabaseSyncConfigured(valid), true);

    const shortSecret = makeConfiguredSettings({supabaseSyncKey: '12345'});
    assert.equal(isSupabaseSyncConfigured(shortSecret), false);

    const noUrl = makeConfiguredSettings({supabaseUrl: ''});
    assert.equal(isSupabaseSyncConfigured(noUrl), false);
  });

  it('getDefaultFullAccessRoles returns custom list if present or excludes only Member by default', () => {
    const defaultRoles = getDefaultFullAccessRoles({...DEFAULT_ADA_SETTINGS, portalFullAccessRoles: undefined});
    assert.ok(defaultRoles.includes('Chairman'));
    assert.ok(defaultRoles.includes('Treasurer'));
    assert.ok(!defaultRoles.includes('Member'));

    const custom = getDefaultFullAccessRoles({
      ...DEFAULT_ADA_SETTINGS,
      portalFullAccessRoles: ['Chairman', 'Auditor'],
    });
    assert.deepEqual(custom, ['Chairman', 'Auditor']);
  });

  it('flushSyncQueueToSupabase handles offline, unconfigured, and empty queue safely without RPC calls', async () => {
    await initAndLoadAdaDb();
    const settings = makeConfiguredSettings();

    let calls = 0;
    globalThis.fetch = async () => {
      calls += 1;
      return new Response('{}', {status: 200});
    };

    // Offline guard
    setNavigatorOnline(false);
    assert.equal(await flushSyncQueueToSupabase(settings), null);
    assert.equal(calls, 0);

    // Online + empty queue
    setNavigatorOnline(true);
    assert.equal(await flushSyncQueueToSupabase(settings), null);
    assert.equal(calls, 0);

    // Unconfigured guard with pending queue item
    await enqueueSyncItem('members', 'm_x', makeHeavyImageMember(1, 100));
    assert.equal(await flushSyncQueueToSupabase({...settings, supabaseSyncKey: ''}), null);
    assert.equal(await getSyncQueueCount(), 1);
    assert.equal(calls, 0);
  });

  it('flushSyncQueueToSupabase splits large multi-image queues by 1.5MB byte limit and strips sensitive settings fields', async () => {
    await initAndLoadAdaDb();
    const server = createSimulatedSupabaseServer({syncKey: 'secret-123'});
    globalThis.fetch = server.fetchMock;

    const settings = makeConfiguredSettings();

    // Enqueue 4 members each ~600KB (~2.4MB total > 1.5MB limit, < 5 items limit)
    for (let i = 0; i < 4; i++) {
      await enqueueSyncItem('members', `heavy_${i}`, makeHeavyImageMember(i, 600_000));
    }
    await enqueueSyncItem('settings', 'primary', settings);

    const res = await flushSyncQueueToSupabase(settings);
    assert.equal(res?.syncedCount, 5);
    assert.equal(await getSyncQueueCount(), 0);

    // Must have split into >= 2 RPC pushes instead of overflowing single request size
    assert.ok(server.rpcLogs.filter((l) => l.fn === 'office_sync_push').length >= 2);
    assert.ok(server.db.settings);
    assert.equal(server.db.settings?.supabaseUrl, undefined, 'Sensitive supabaseUrl stripped from cloud settings');
    assert.equal(server.db.settings?.supabaseSyncKey, undefined, 'Sensitive supabaseSyncKey stripped from cloud settings');
    assert.equal(server.db.settings?.loginPassword, undefined, 'Sensitive loginPassword stripped from cloud settings');
    assert.equal(server.db.settings?.loginUsername, undefined, 'Sensitive loginUsername stripped from cloud settings');
  });

  it('flushSyncQueueToSupabase retains failed chunk in IndexedDB queue while removing succeeded prior chunks', async () => {
    await initAndLoadAdaDb();
    const settings = makeConfiguredSettings();

    for (let i = 0; i < 4; i++) {
      await enqueueSyncItem('members', `heavy_${i}`, makeHeavyImageMember(i, 600_000));
    }

    let attempt = 0;
    globalThis.fetch = async () => {
      attempt += 1;
      if (attempt === 1) {
        return new Response(JSON.stringify({syncedCount: 2, syncedAt: new Date().toISOString()}), {
          status: 200,
          headers: {'Content-Type': 'application/json'},
        });
      }
      return new Response(JSON.stringify({message: 'Simulated chunk timeout'}), {
        status: 500,
        headers: {'Content-Type': 'application/json'},
      });
    };

    await assert.rejects(
      () => flushSyncQueueToSupabase(settings),
      /Simulated chunk timeout/
    );

    const remainingItems = await getAllSyncQueue();
    assert.ok(remainingItems.length > 0 && remainingItems.length < 4);
  });

  it('pushFullSnapshotToSupabase & pullSnapshotFromSupabase sync all 8 stores cleanly, pass queued resetPin IDs, and reject wrong sync keys', async () => {
    const server = createSimulatedSupabaseServer({syncKey: 'secret-123'});
    globalThis.fetch = server.fetchMock;

    const settings = makeConfiguredSettings();
    const db = await initAndLoadAdaDb();

    await enqueueSyncItem('resetPin', 'mem_1', {memberId: 'mem_1'});
    await enqueueSyncItem('members', db.members[0].id, db.members[0]);

    const stages: string[] = [];
    const pushRes = await pushFullSnapshotToSupabase(
      {
        ...db,
        settings,
      },
      (msg) => stages.push(msg)
    );

    assert.ok(pushRes.syncedCount > 0);
    assert.deepEqual(server.resetPasswordMemberIdsLog, ['mem_1']);
    assert.equal(await getSyncQueueCount(), 0);
    assert.ok(stages.length >= 2);

    const pulled = await pullSnapshotFromSupabase(settings);
    assert.equal(pulled.members?.length, db.members.length);
    assert.equal(pulled.payments?.length, db.payments.length);
    assert.equal(pulled.expenses?.length, db.expenses.length);
    assert.equal(pulled.trips?.length, db.trips.length);
    assert.equal(pulled.mutualAid?.length, db.mutualAid.length);
    assert.equal(pulled.incidents?.length, db.incidents.length);
    assert.ok(pulled.settings);

    await assert.rejects(
      () => pullSnapshotFromSupabase(makeConfiguredSettings({supabaseSyncKey: 'bad-secret'})),
      /Invalid office sync secret/
    );
  });

  it('authoritative pushFullSnapshotToSupabase overwrites conflicting cloud data and keeps Office PC member codes', async () => {
    const server = createSimulatedSupabaseServer({syncKey: 'secret-123'});
    globalThis.fetch = server.fetchMock;

    const settings = makeConfiguredSettings();
    const db = await initAndLoadAdaDb();
    const officeMember = {
      ...db.members[0],
      phone: '+251900111222',
      bloodType: 'B+',
      updatedAt: '2026-06-01T08:00:00.000Z',
    };

    // Put conflicting stale data with newer timestamp AND another colliding memberId on cloud
    server.db.members.set(officeMember.id, {
      ...officeMember,
      phone: '+251999888777',
      bloodType: 'AB-',
      updatedAt: '2026-06-10T12:00:00.000Z',
      fieldTimestamps: {phone: '2026-06-10T12:00:00.000Z', bloodType: '2026-06-10T12:00:00.000Z'},
    });
    server.db.members.set('stale_cloud_dup', {
      ...makeHeavyImageMember(99, 10),
      id: 'stale_cloud_dup',
      memberId: officeMember.memberId,
    });

    await pushFullSnapshotToSupabase(
      {
        ...db,
        members: [officeMember],
        settings,
      },
      undefined,
      {authoritative: true}
    );

    const stored = server.db.members.get(officeMember.id)!;
    assert.equal(stored.phone, '+251900111222');
    assert.equal(stored.bloodType, 'B+');
    assert.equal(stored.memberId, officeMember.memberId);
    assert.ok(server.db.members.get('stale_cloud_dup')!.memberId.startsWith('STALE-'));
  });

  it('portal_get_workspace strips all images for committee roles, keeps own images for normal members, and portal_admin_mutate preserves stored images', async () => {
    const server = createSimulatedSupabaseServer({syncKey: 'secret-123'});
    const settings = makeConfiguredSettings({
      logoDataUrl: 'data:image/png;base64,LOGO_IMG',
      officialStampDataUrl: 'data:image/png;base64,STAMP_IMG',
      chairmanSignatureDataUrl: 'data:image/png;base64,SIG_IMG',
    });
    server.db.settings = settings;

    const chairman: AdaMember = {
      ...makeHeavyImageMember(1, 50),
      id: 'mem_chair',
      memberId: 'ADA-0001',
      role: 'Chairman',
      photoDataUrl: 'data:image/jpeg;base64,CHAIR_FACE',
    };
    const driverA: AdaMember = {
      ...makeHeavyImageMember(2, 50),
      id: 'mem_driver_a',
      memberId: 'ADA-0002',
      role: 'Member',
      photoDataUrl: 'data:image/jpeg;base64,DRIVER_A_FACE',
      faydaFrontDataUrl: 'data:image/jpeg;base64,DRIVER_A_FAYDA',
      spouse: {
        name: 'Spouse A',
        age: 32,
        occupation: 'Merchant',
        phone: '+251911223344',
        photoDataUrl: 'data:image/jpeg;base64,SPOUSE_A_PHOTO',
      },
      children: [
        {
          id: 'child_a1',
          name: 'Child A',
          gender: 'Male',
          dateOfBirth: '2018-01-01',
          age: 8,
          occupationOrGrade: 'Grade 2',
          photoDataUrl: 'data:image/jpeg;base64,CHILD_A_PHOTO',
        },
      ],
    };
    const driverB: AdaMember = {
      ...makeHeavyImageMember(3, 50),
      id: 'mem_driver_b',
      memberId: 'ADA-0003',
      role: 'Member',
      photoDataUrl: 'data:image/jpeg;base64,DRIVER_B_FACE',
    };

    server.db.members.set(chairman.id, chairman);
    server.db.members.set(driverA.id, driverA);
    server.db.members.set(driverB.id, driverB);

    server.db.payments.set('pay_a', {
      id: 'pay_a',
      reference: 'PAY-A',
      memberId: driverA.id,
      categoryId: 'cat_in_monthly',
      categoryName: 'Monthly dues',
      amount: 500,
      method: 'Telebirr',
      date: '2026-06-01',
      reviewerRole: 'Treasurer',
      status: 'Approved',
      recordedBy: 'Chairman',
      proofImageDataUrl: 'data:image/jpeg;base64,RECEIPT_A',
      createdAt: '2026-06-01T10:00:00.000Z',
    });
    server.db.payments.set('pay_b', {
      id: 'pay_b',
      reference: 'PAY-B',
      memberId: driverB.id,
      categoryId: 'cat_in_monthly',
      categoryName: 'Monthly dues',
      amount: 500,
      method: 'Cash',
      date: '2026-06-01',
      reviewerRole: 'Treasurer',
      status: 'Pending',
      recordedBy: 'Chairman',
      proofImageDataUrl: 'data:image/jpeg;base64,RECEIPT_B',
      createdAt: '2026-06-01T10:00:00.000Z',
    });

    // 1. Committee login receives all records with ZERO images
    const committeeRes = await server.fetchMock('https://ada-test.supabase.co/rest/v1/rpc/portal_get_workspace', {
      method: 'POST',
      body: JSON.stringify({p_token: chairman.id}),
    });
    assert.equal(committeeRes.status, 200);
    const committeeWs = (await committeeRes.json()) as {
      isFullAccess: boolean;
      currentMember: AdaMember;
      settings: AdaSettings;
      members: AdaMember[];
      payments: Array<{id: string; proofImageDataUrl?: string}>;
    };
    assert.equal(committeeWs.isFullAccess, true);
    assert.equal(committeeWs.members.length, 3);
    assert.equal(committeeWs.payments.length, 2);
    assert.equal(committeeWs.currentMember.photoDataUrl, undefined);
    assert.equal(committeeWs.settings.logoDataUrl, undefined);
    assert.equal(committeeWs.settings.officialStampDataUrl, undefined);
    assert.equal(committeeWs.settings.chairmanSignatureDataUrl, undefined);
    for (const m of committeeWs.members) {
      assert.equal(m.photoDataUrl, undefined);
      assert.equal(m.faydaFrontDataUrl, undefined);
      assert.equal(m.spouse?.photoDataUrl, undefined);
      assert.ok(m.children.every((c) => c.photoDataUrl === undefined));
    }
    for (const p of committeeWs.payments) {
      assert.equal(p.proofImageDataUrl, undefined);
    }

    // 2. Normal member receives ONLY their own record + own images
    const memberRes = await server.fetchMock('https://ada-test.supabase.co/rest/v1/rpc/portal_get_workspace', {
      method: 'POST',
      body: JSON.stringify({p_token: driverA.id}),
    });
    assert.equal(memberRes.status, 200);
    const memberWs = (await memberRes.json()) as {
      isFullAccess: boolean;
      currentMember: AdaMember;
      members: AdaMember[];
      payments: Array<{id: string; proofImageDataUrl?: string}>;
    };
    assert.equal(memberWs.isFullAccess, false);
    assert.equal(memberWs.members.length, 1);
    assert.equal(memberWs.members[0].id, driverA.id);
    assert.equal(memberWs.currentMember.photoDataUrl, 'data:image/jpeg;base64,DRIVER_A_FACE');
    assert.equal(memberWs.currentMember.faydaFrontDataUrl, 'data:image/jpeg;base64,DRIVER_A_FAYDA');
    assert.equal(memberWs.payments.length, 1);
    assert.equal(memberWs.payments[0].id, 'pay_a');
    assert.equal(memberWs.payments[0].proofImageDataUrl, 'data:image/jpeg;base64,RECEIPT_A');

    // 3. Committee editing a member without images preserves existing server images; normal member cannot mutate
    const strippedDriverAEdit = committeeWs.members.find((m) => m.id === driverA.id)!;
    const mutateRes = await server.fetchMock('https://ada-test.supabase.co/rest/v1/rpc/portal_admin_mutate', {
      method: 'POST',
      body: JSON.stringify({
        p_token: chairman.id,
        p_entity: 'members',
        p_record: {
          ...strippedDriverAEdit,
          phone: '+251911777888',
          updatedAt: '2026-06-05T10:00:00.000Z',
        },
      }),
    });
    assert.equal(mutateRes.status, 200);
    const savedDriverA = server.db.members.get(driverA.id)!;
    assert.equal(savedDriverA.phone, '+251911777888');
    assert.equal(savedDriverA.photoDataUrl, 'data:image/jpeg;base64,DRIVER_A_FACE');
    assert.equal(savedDriverA.faydaFrontDataUrl, 'data:image/jpeg;base64,DRIVER_A_FAYDA');
    assert.equal(savedDriverA.spouse?.photoDataUrl, 'data:image/jpeg;base64,SPOUSE_A_PHOTO');
    assert.equal(savedDriverA.children[0].photoDataUrl, 'data:image/jpeg;base64,CHILD_A_PHOTO');

    const forbiddenRes = await server.fetchMock('https://ada-test.supabase.co/rest/v1/rpc/portal_admin_mutate', {
      method: 'POST',
      body: JSON.stringify({
        p_token: driverA.id,
        p_entity: 'members',
        p_record: strippedDriverAEdit,
      }),
    });
    assert.equal(forbiddenRes.status, 403);
  });

  it('setPortalPassword queue items sync backup portal passwords via both flush and full push without exposing plaintext on member records', async () => {
    const server = createSimulatedSupabaseServer({syncKey: 'secret-123'});
    globalThis.fetch = server.fetchMock;

    const settings = makeConfiguredSettings();
    const db = await initAndLoadAdaDb();
    const target = db.members[0];

    await enqueueSyncItem('members', target.id, target);
    await enqueueSyncItem('setPortalPassword', target.id, {
      memberId: target.id,
      password: 'backup-pass-99',
    });

    const flushRes = await flushSyncQueueToSupabase(settings);
    assert.equal(flushRes?.syncedCount, 2);
    assert.equal(await getSyncQueueCount(), 0);
    assert.deepEqual(server.portalPasswordUpdatesLog, [
      {memberId: target.id, password: 'backup-pass-99'},
    ]);
    assert.equal(
      JSON.stringify(server.db.members.get(target.id)).includes('backup-pass-99'),
      false
    );

    // Also verify pushFullSnapshotToSupabase forwards queued setPortalPassword after members
    await enqueueSyncItem('setPortalPassword', target.id, {
      memberId: target.id,
      password: 'second-backup-88',
    });
    await pushFullSnapshotToSupabase({...db, settings});
    assert.equal(await getSyncQueueCount(), 0);
    assert.deepEqual(server.portalPasswordUpdatesLog.at(-1), {
      memberId: target.id,
      password: 'second-backup-88',
    });
  });

  it('portal_get_workspace_delta, portal_get_media_batch, portal_get_record_media, and portal_admin_set_member_password enforce role scoping, cursor pagination, and backup password override', async () => {
    const server = createSimulatedSupabaseServer({syncKey: 'secret-123'});
    server.db.settings = makeConfiguredSettings({
      logoDataUrl: 'data:image/png;base64,LOGO_1',
    });

    const chairman: AdaMember = {
      ...makeHeavyImageMember(1, 40),
      id: 'mem_chair',
      memberId: 'ADA-0001',
      role: 'Chairman',
      updatedAt: '2026-06-01T10:00:00.000Z',
    };
    const driverA: AdaMember = {
      ...makeHeavyImageMember(2, 40),
      id: 'mem_a',
      memberId: 'ADA-0002',
      role: 'Member',
      photoDataUrl: 'data:image/jpeg;base64,PHOTO_A',
      updatedAt: '2026-06-05T10:00:00.000Z',
    };
    const driverB: AdaMember = {
      ...makeHeavyImageMember(3, 40),
      id: 'mem_b',
      memberId: 'ADA-0003',
      role: 'Member',
      photoDataUrl: 'data:image/jpeg;base64,PHOTO_B',
      updatedAt: '2026-06-01T09:00:00.000Z',
    };
    server.db.members.set(chairman.id, chairman);
    server.db.members.set(driverA.id, driverA);
    server.db.members.set(driverB.id, driverB);

    server.db.payments.set('pay_1', {
      id: 'pay_1',
      reference: 'PAY-1',
      memberId: driverA.id,
      categoryId: 'cat_in_monthly',
      categoryName: 'Monthly dues',
      amount: 500,
      method: 'Telebirr',
      date: '2026-06-05',
      reviewerRole: 'Treasurer',
      status: 'Approved',
      recordedBy: 'Chairman',
      proofImageDataUrl: 'data:image/jpeg;base64,PROOF_1',
      createdAt: '2026-06-05T10:00:00.000Z',
      updatedAt: '2026-06-05T10:00:00.000Z',
    });

    // 1. Incremental delta after 2026-06-04 only returns updated records + sets hasProofImage while keeping full activeIds
    const deltaRes = await server.fetchMock('https://ada-test.supabase.co/rest/v1/rpc/portal_get_workspace_delta', {
      method: 'POST',
      body: JSON.stringify({p_token: chairman.id, p_since: '2026-06-04T00:00:00.000Z'}),
    });
    assert.equal(deltaRes.status, 200);
    const delta = (await deltaRes.json()) as {
      hasDelta: boolean;
      members: AdaMember[];
      payments: Array<{id: string; hasProofImage?: boolean; proofImageDataUrl?: string}>;
      activeIds: {members: string[]; payments: string[]};
    };
    assert.equal(delta.hasDelta, true);
    assert.deepEqual(
      delta.members.map((m) => m.id),
      [driverA.id]
    );
    assert.equal(delta.activeIds.members.length, 3);
    assert.equal(delta.payments.length, 1);
    assert.equal(delta.payments[0].hasProofImage, true);
    assert.equal(delta.payments[0].proofImageDataUrl, undefined);

    // 2. Media batch cursor pagination (limit = 2 traverses all 3 members cleanly)
    const batch1Res = await server.fetchMock('https://ada-test.supabase.co/rest/v1/rpc/portal_get_media_batch', {
      method: 'POST',
      body: JSON.stringify({p_token: chairman.id, p_entity: 'members', p_after_id: '', p_limit: 2}),
    });
    const batch1 = (await batch1Res.json()) as {hasMore: boolean; nextCursor: string; items: Array<{id: string}>};
    assert.equal(batch1.hasMore, true);
    assert.equal(batch1.items.length, 2);

    const batch2Res = await server.fetchMock('https://ada-test.supabase.co/rest/v1/rpc/portal_get_media_batch', {
      method: 'POST',
      body: JSON.stringify({
        p_token: chairman.id,
        p_entity: 'members',
        p_after_id: batch1.nextCursor,
        p_limit: 2,
      }),
    });
    const batch2 = (await batch2Res.json()) as {hasMore: boolean; items: Array<{id: string}>};
    assert.equal(batch2.hasMore, false);
    assert.equal(batch2.items.length, 1);

    // 3. Normal member blocked from fetching another member's record media (403)
    const deniedMediaRes = await server.fetchMock('https://ada-test.supabase.co/rest/v1/rpc/portal_get_record_media', {
      method: 'POST',
      body: JSON.stringify({p_token: driverA.id, p_entity: 'members', p_record_id: driverB.id}),
    });
    assert.equal(deniedMediaRes.status, 403);

    // 4. Committee password override succeeds, enforces 4-char minimum, and revokes target's old sessions
    const shortPwdRes = await server.fetchMock(
      'https://ada-test.supabase.co/rest/v1/rpc/portal_admin_set_member_password',
      {
        method: 'POST',
        body: JSON.stringify({p_token: chairman.id, p_target_member_pk: driverA.id, p_new_password: '123'}),
      }
    );
    assert.equal(shortPwdRes.status, 400);

    const nonAdminPwdRes = await server.fetchMock(
      'https://ada-test.supabase.co/rest/v1/rpc/portal_admin_set_member_password',
      {
        method: 'POST',
        body: JSON.stringify({p_token: driverA.id, p_target_member_pk: driverB.id, p_new_password: 'reset99'}),
      }
    );
    assert.equal(nonAdminPwdRes.status, 403);

    const okPwdRes = await server.fetchMock(
      'https://ada-test.supabase.co/rest/v1/rpc/portal_admin_set_member_password',
      {
        method: 'POST',
        body: JSON.stringify({p_token: chairman.id, p_target_member_pk: driverA.id, p_new_password: 'reset99'}),
      }
    );
    assert.equal(okPwdRes.status, 200);
    assert.deepEqual(server.portalPasswordUpdatesLog.at(-1), {memberId: driverA.id, password: 'reset99'});
    assert.equal(server.revokedSessionTokens.has(driverA.id), true);
  });

  it('portalCacheDb preserves cached records & media across logout/re-login for same account, deletes removed activeIds, and wipes cache on user switch', async () => {
    const chair = {
      ...makeHeavyImageMember(1, 20),
      id: 'mem_chair',
      memberId: 'ADA-0001',
      role: 'Chairman' as const,
      photoDataUrl: undefined,
    };
    const driver = {
      ...makeHeavyImageMember(2, 20),
      id: 'mem_driver',
      memberId: 'ADA-0002',
      role: 'Member' as const,
      photoDataUrl: undefined,
    };

    const applied = await applyWorkspaceDeltaToCache(
      chair.id,
      {
        isFullAccess: true,
        mustChangePassword: false,
        serverTime: '2026-06-10T10:00:00.000Z',
        hasDelta: false,
        currentMember: chair,
        settings: DEFAULT_ADA_SETTINGS,
        members: [chair, driver],
        payments: [],
        penalties: [],
        expenses: [],
        trips: [],
        mutualAid: [],
        incidents: [],
        activeIds: {
          members: [chair.id, driver.id],
          payments: [],
          penalties: [],
          expenses: [],
          trips: [],
          mutualAid: [],
          incidents: [],
        },
      },
      null,
      null
    );

    await saveMediaBatchToCache('members', [
      {
        id: driver.id,
        updatedAt: '2026-06-10T10:00:00.000Z',
        media: {photoDataUrl: 'data:image/jpeg;base64,CACHED_DRIVER_PHOTO'},
      },
    ]);

    // Simulated logout clears session token only; re-login by same member loads cached text & images immediately
    const reloaded = await loadCachedPortalWorkspace(chair.id, true);
    assert.ok(reloaded);
    assert.equal(reloaded.workspace.members.length, 2);
    assert.equal(reloaded.meta.lastTextSyncAt, '2026-06-10T10:00:00.000Z');

    const driverMedia = await getCachedMediaRecord<{photoDataUrl?: string}>('members', driver.id);
    const hydratedDriver = hydrateMemberWithMedia(driver, driverMedia);
    assert.equal(hydratedDriver.photoDataUrl, 'data:image/jpeg;base64,CACHED_DRIVER_PHOTO');

    // Delta deletion removes deleted IDs from cache
    const afterDelete = await applyWorkspaceDeltaToCache(
      chair.id,
      {
        isFullAccess: true,
        mustChangePassword: false,
        serverTime: '2026-06-11T10:00:00.000Z',
        hasDelta: true,
        currentMember: chair,
        settings: DEFAULT_ADA_SETTINGS,
        members: [],
        payments: [],
        penalties: [],
        expenses: [],
        trips: [],
        mutualAid: [],
        incidents: [],
        activeIds: {
          members: [chair.id],
          payments: [],
          penalties: [],
          expenses: [],
          trips: [],
          mutualAid: [],
          incidents: [],
        },
      },
      applied.workspace,
      applied.meta
    );
    assert.equal(afterDelete.workspace.members.length, 1);
    assert.equal(await getCachedMediaRecord('members', driver.id), null);

    // Different member signing in on the same device resets cache cleanly
    const switchedUserCache = await loadCachedPortalWorkspace(driver.id, false);
    assert.equal(switchedUserCache, null);
  });

  it('portalCacheDb persists active session across app restarts (with IndexedDB fallback) until explicit sign out and queues deduplicated offline mutations in outbox', async () => {
    const chair = {
      ...makeHeavyImageMember(1, 20),
      id: 'mem_chair',
      memberId: 'ADA-0001',
      role: 'Chairman' as const,
      photoDataUrl: undefined,
    };

    const session = {
      token: 'tok_abc_123',
      mustChangePassword: false,
      memberPk: chair.id,
      memberId: chair.memberId,
      fullName: chair.fullName,
      role: chair.role,
      isFullAccess: true,
    };

    await savePortalSession(session);
    assert.deepEqual(getSavedPortalSessionSync(), session);

    // Even if OS clears localStorage while app is closed, IndexedDB restores session seamlessly
    globalThis.localStorage.removeItem('routeledger_portal_session');
    assert.equal(getSavedPortalSessionSync(), null);
    const recovered = await getSavedPortalSession();
    assert.deepEqual(recovered, session);

    // Cache workspace for this account, then verify explicit sign-out clears session ONLY while keeping cache
    await applyWorkspaceDeltaToCache(
      chair.id,
      {
        isFullAccess: true,
        mustChangePassword: false,
        serverTime: '2026-06-12T10:00:00.000Z',
        hasDelta: false,
        currentMember: chair,
        settings: DEFAULT_ADA_SETTINGS,
        members: [chair],
        payments: [],
        penalties: [],
        expenses: [],
        trips: [],
        mutualAid: [],
        incidents: [],
        activeIds: {
          members: [chair.id],
          payments: [],
          penalties: [],
          expenses: [],
          trips: [],
          mutualAid: [],
          incidents: [],
        },
      },
      null,
      null
    );

    // Enqueue repeated offline edits to same member -> deduplicates cleanly into latest payload
    await enqueuePortalOutbox({
      kind: 'mutate',
      entity: 'members',
      recordId: chair.id,
      record: {...chair, phone: '+251911000001'},
    });
    await enqueuePortalOutbox({
      kind: 'mutate',
      entity: 'members',
      recordId: chair.id,
      record: {...chair, phone: '+251911000002'},
    });
    await enqueuePortalOutbox({
      kind: 'setPassword',
      targetMemberPk: 'mem_other',
      newPassword: 'temp-pass-99',
    });

    assert.equal(await getPortalOutboxCount(), 2);
    const items = await getPortalOutboxItems();
    const memberMutate = items.find((it) => it.kind === 'mutate');
    assert.ok(memberMutate && memberMutate.kind === 'mutate');
    assert.equal((memberMutate.record as AdaMember).phone, '+251911000002');

    await removePortalOutboxItem(memberMutate.queueId);
    assert.equal(await getPortalOutboxCount(), 1);

    await clearSavedPortalSession();
    assert.equal(await getSavedPortalSession(), null);
    // Cached workspace remains ready for instant re-login
    const preservedWorkspace = await loadCachedPortalWorkspace(chair.id, true);
    assert.ok(preservedWorkspace);
    assert.equal(preservedWorkspace.workspace.members[0].id, chair.id);
  });

  it('supabase/schema.sql includes image-stripping/preservation helpers, delta & media RPCs, backup password override, and 365-day session sliding renewal', () => {
    const sql = fs.readFileSync(path.resolve(process.cwd(), 'supabase/schema.sql'), 'utf8');
    assert.ok(sql.includes('_ada_strip_member_images'));
    assert.ok(sql.includes('_ada_strip_payment_images'));
    assert.ok(sql.includes('_ada_strip_settings_images'));
    assert.ok(sql.includes('_ada_preserve_member_images'));
    assert.ok(sql.includes('_ada_preserve_settings_images'));
    assert.ok(sql.includes('_ada_extract_member_media'));
    assert.ok(sql.includes('_ada_extract_payment_media'));
    assert.ok(sql.includes('_ada_extract_settings_media'));
    assert.ok(sql.includes('hasProofImage'));
    assert.ok(sql.includes('portal_get_workspace_delta'));
    assert.ok(sql.includes('portal_get_media_batch'));
    assert.ok(sql.includes('portal_get_record_media'));
    assert.ok(sql.includes('portal_admin_set_member_password'));
    assert.ok(sql.includes("INTERVAL '365 days'"));
    assert.ok(sql.includes('v_authoritative'));
    assert.ok(sql.includes('portalPasswordUpdates'));
    assert.ok(sql.includes('DELETE FROM public.ada_portal_sessions'));

    // Verify _ada_is_empty_jsonb is declared BEFORE any helper that invokes it
    const emptyHelperPos = sql.indexOf('CREATE OR REPLACE FUNCTION public._ada_is_empty_jsonb(');
    const stripPaymentPos = sql.indexOf('CREATE OR REPLACE FUNCTION public._ada_strip_payment_images(');
    const preserveMemberPos = sql.indexOf('CREATE OR REPLACE FUNCTION public._ada_preserve_member_images(');
    const extractMemberPos = sql.indexOf('CREATE OR REPLACE FUNCTION public._ada_extract_member_media(');
    assert.ok(emptyHelperPos > 0);
    assert.ok(emptyHelperPos < stripPaymentPos);
    assert.ok(emptyHelperPos < preserveMemberPos);
    assert.ok(emptyHelperPos < extractMemberPos);
  });

  it('strip*Media helpers omit stripped keys without undefined own-properties and upsertCachedPortalRecord preserves cached media on strip-only edits', async () => {
    await clearPortalCacheDataOnly(false, false);
    const memberWithMedia: AdaMember = {
      ...makeHeavyImageMember(5, 30),
      id: 'mem_media_keep',
      memberId: 'ADA-0055',
      photoDataUrl: 'data:image/jpeg;base64,FACE_55',
      signatureDataUrl: 'data:image/png;base64,SIG_55',
      spouse: {
        name: 'Spouse 55',
        age: 30,
        occupation: 'Teacher',
        phone: '+251911220055',
        photoDataUrl: 'data:image/jpeg;base64,SPOUSE_55',
      },
      children: [
        {
          id: 'ch_55',
          name: 'Child 55',
          gender: 'Female',
          dateOfBirth: '2019-05-01',
          age: 7,
          occupationOrGrade: 'Grade 1',
          photoDataUrl: 'data:image/jpeg;base64,CHILD_55',
        },
      ],
    };

    const strippedMember = stripMemberMedia(memberWithMedia);
    assert.equal(Object.prototype.hasOwnProperty.call(strippedMember, 'photoDataUrl'), false);
    assert.equal(Object.prototype.hasOwnProperty.call(strippedMember, 'signatureDataUrl'), false);
    assert.equal(Object.prototype.hasOwnProperty.call(strippedMember.spouse!, 'photoDataUrl'), false);
    assert.equal(Object.prototype.hasOwnProperty.call(strippedMember.children[0], 'photoDataUrl'), false);

    // Spreading or mergeDefinedFields with a stripped delta never clobbers hydrated images
    const mergedPreserved = mergeDefinedFields(memberWithMedia, {...strippedMember, phone: '+251911990055'});
    assert.equal(mergedPreserved.photoDataUrl, 'data:image/jpeg;base64,FACE_55');
    assert.equal(mergedPreserved.phone, '+251911990055');

    const strippedPayment = stripPaymentMedia({
      id: 'pay_55',
      reference: 'PAY-55',
      memberId: memberWithMedia.id,
      categoryId: 'cat_in_monthly',
      categoryName: 'Monthly dues',
      amount: 500,
      method: 'Telebirr',
      date: '2026-06-05',
      reviewerRole: 'Treasurer',
      status: 'Approved',
      recordedBy: 'Chairman',
      proofImageDataUrl: 'data:image/jpeg;base64,PROOF_55',
      createdAt: '2026-06-05T10:00:00.000Z',
    });
    assert.equal(Object.prototype.hasOwnProperty.call(strippedPayment, 'proofImageDataUrl'), false);
    assert.equal(strippedPayment.hasProofImage, true);

    const strippedSettings = stripSettingsMedia(
      makeConfiguredSettings({
        logoDataUrl: 'data:image/png;base64,LOGO_55',
        officialStampDataUrl: 'data:image/png;base64,STAMP_55',
        chairmanSignatureDataUrl: 'data:image/png;base64,CH_SIG_55',
      })
    );
    assert.equal(Object.prototype.hasOwnProperty.call(strippedSettings, 'logoDataUrl'), false);
    assert.equal(Object.prototype.hasOwnProperty.call(strippedSettings, 'officialStampDataUrl'), false);
    assert.equal(Object.prototype.hasOwnProperty.call(strippedSettings, 'chairmanSignatureDataUrl'), false);

    // Caching full hydrated member stores media, then strip-only role update keeps media intact
    await upsertCachedPortalRecord('members', memberWithMedia, {preserveExistingMedia: false});
    assert.equal(
      (await getCachedMediaRecord<{photoDataUrl?: string}>('members', memberWithMedia.id))?.photoDataUrl,
      'data:image/jpeg;base64,FACE_55'
    );

    await upsertCachedPortalRecord('members', {...strippedMember, role: 'Treasurer'});
    assert.equal(
      (await getCachedMediaRecord<{photoDataUrl?: string}>('members', memberWithMedia.id))?.photoDataUrl,
      'data:image/jpeg;base64,FACE_55'
    );

    // Explicit hydrated save with cleared media removes cached media
    await upsertCachedPortalRecord('members', strippedMember, {preserveExistingMedia: false});
    assert.equal(await getCachedMediaRecord('members', memberWithMedia.id), null);
  });

  it('portal stampRecordFieldTimestamps prevents stale Desktop records from reverting concurrent Committee edits during mergeRecordFields', () => {
    const baseMember: AdaMember = {
      ...makeHeavyImageMember(6, 10),
      id: 'mem_sync_race',
      memberId: 'ADA-0066',
      phone: '+251911000000',
      bloodType: 'O+',
      updatedAt: '2026-06-01T10:00:00.000Z',
      fieldTimestamps: {
        phone: '2026-06-01T10:00:00.000Z',
        bloodType: '2026-06-01T10:00:00.000Z',
      },
    };

    // Desktop concurrently changed ONLY bloodType at 11:00
    const desktopLocal: AdaMember = {
      ...baseMember,
      bloodType: 'A+',
      updatedAt: '2026-06-01T11:00:00.000Z',
      fieldTimestamps: {
        ...baseMember.fieldTimestamps,
        bloodType: '2026-06-01T11:00:00.000Z',
      },
    };

    // Committee portal edited ONLY phone at 12:00 using portal's stampRecordFieldTimestamps
    const portalEdited = stampRecordFieldTimestamps(
      {...baseMember, phone: '+251922334455'},
      baseMember,
      '2026-06-01T12:00:00.000Z'
    );

    // When Desktop merges cloud (portalEdited) with local (desktopLocal), BOTH edits survive
    const merged = mergeRecordFields(portalEdited, desktopLocal);
    assert.equal(merged.phone, '+251922334455');
    assert.equal(merged.bloodType, 'A+');
  });

  it('flushPortalOutbox drops permanent RPC validation errors without blocking valid mutations and halts on network errors', async () => {
    await clearPortalCacheDataOnly(false, false);
    assert.equal(isPermanentOutboxRpcError(new Error('Member not found')), true);
    assert.equal(isLikelyNetworkError(new Error('503 Service Unavailable')), true);

    await enqueuePortalOutbox({
      kind: 'resetPassword',
      targetMemberPk: 'deleted_member_1',
    });
    await enqueuePortalOutbox({
      kind: 'setPassword',
      targetMemberPk: 'mem_valid_1',
      newPassword: 'safe-password-1',
    });

    const called: string[] = [];
    const firstPass = await flushPortalOutbox('tok_1', {
      mutate: async () => {},
      resetPassword: async (_t, pk) => {
        called.push(`reset:${pk}`);
        throw new Error('Member not found');
      },
      setPassword: async (_t, pk) => {
        called.push(`set:${pk}`);
      },
    });

    assert.deepEqual(called, ['reset:deleted_member_1', 'set:mem_valid_1']);
    assert.equal(firstPass.dropped, 1);
    assert.equal(firstPass.flushed, 1);
    assert.equal(firstPass.remaining, 0);
    assert.equal(await getPortalOutboxCount(), 0);

    // Network outage preserves queued mutation cleanly
    const samplePay: AdaPayment = {
      id: 'pay_offline_1',
      reference: 'PAY-OFF-1',
      memberId: 'mem_valid_1',
      categoryId: 'cat_in_monthly',
      categoryName: 'Monthly dues',
      amount: 500,
      method: 'Cash',
      date: '2026-06-10',
      reviewerRole: 'Treasurer',
      status: 'Pending',
      recordedBy: 'Chairman',
      createdAt: '2026-06-10T09:00:00.000Z',
    };
    await enqueuePortalOutbox({
      kind: 'mutate',
      entity: 'payments',
      recordId: samplePay.id,
      record: samplePay,
    });
    const offlinePass = await flushPortalOutbox('tok_1', {
      mutate: async () => {
        throw new Error('Failed to fetch');
      },
      resetPassword: async () => {},
      setPassword: async () => {},
    });
    assert.equal(offlinePass.remaining, 1);
    assert.equal(await getPortalOutboxCount(), 1);
  });
});

