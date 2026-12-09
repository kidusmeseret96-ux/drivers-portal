import assert from 'node:assert/strict';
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
import type {AdaMember, AdaSettings} from '../src/types/ada';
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
});
