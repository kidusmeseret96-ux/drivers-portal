import assert from 'node:assert/strict';
import {beforeEach, describe, it} from 'node:test';
import {
  applyCloudSnapshotToLocal,
  bulkPutAda,
  enqueueBulkSyncItems,
  enqueueSyncItem,
  exportFullAdaBackupFromDb,
  getAllAda,
  getAllSyncQueue,
  getSyncQueueCount,
  importAdaBackup,
  initAndLoadAdaDb,
  putAda,
  removeSyncQueueKeys,
  resetAdaToDemo,
} from '../src/db/adaDb';
import {
  DEFAULT_ADA_SETTINGS,
  SEED_ADA_EXPENSES,
  SEED_ADA_INCIDENTS,
  SEED_ADA_MEMBERS,
  SEED_ADA_MUTUAL_AID,
  SEED_ADA_PAYMENTS,
  SEED_ADA_PENALTIES,
  SEED_ADA_TRIPS,
} from '../src/db/adaSeed';
import type {AdaFullBackup, AdaMember, AdaPayment, AdaSettings} from '../src/types/ada';
import {countBackupImages} from '../src/utils/formatters';
import {installTestGlobals, resetMockIndexedDb} from './helpers/testEnv';

installTestGlobals();

function makeFullImagesMember(idx: number): AdaMember {
  const num = String(idx + 1).padStart(4, '0');
  return {
    id: `office_mem_${idx}`,
    memberId: `ADA-${num}`,
    fullName: `Office Driver ${idx + 1}`,
    phone: `+251911${num}`,
    gender: 'Male',
    dateOfBirth: '1985-03-20',
    age: 41,
    bloodType: 'B+',
    vehiclePlate: `ET-3-${num}`,
    vehicleMakeModel: 'Sinotruk HOWO',
    role: 'Member',
    employer: 'Self-Employed',
    location: 'Adama',
    joinDate: '2025-01-15',
    status: 'Active',
    emergencyContactName: `Contact ${idx + 1}`,
    emergencyContactPhone: `+251922${num}`,
    licenseNumber: `DL-${num}`,
    licenseExpiry: '2028-01-15',
    photoDataUrl: `data:image/jpeg;base64,FACE_${idx}`,
    licenseImageDataUrl: `data:image/jpeg;base64,LIC_${idx}`,
    insuranceImageDataUrl: `data:image/jpeg;base64,INS_${idx}`,
    faydaFrontDataUrl: `data:image/jpeg;base64,FF_${idx}`,
    faydaBackDataUrl: `data:image/jpeg;base64,FB_${idx}`,
    signatureDataUrl: `data:image/png;base64,SIG_${idx}`,
    isMarried: true,
    spouse: {
      name: `Spouse ${idx + 1}`,
      age: 34,
      occupation: 'Merchant',
      phone: `+251933${num}`,
      photoDataUrl: `data:image/jpeg;base64,SPOUSE_${idx}`,
      faydaFrontDataUrl: `data:image/jpeg;base64,SF_${idx}`,
      faydaBackDataUrl: `data:image/jpeg;base64,SB_${idx}`,
    },
    children: [
      {
        id: `child_${idx}_1`,
        name: `Child ${idx + 1}`,
        gender: 'Female',
        dateOfBirth: '2018-02-01',
        age: 8,
        occupationOrGrade: 'Grade 2',
        photoDataUrl: `data:image/jpeg;base64,CHILD_${idx}`,
        faydaFrontDataUrl: `data:image/jpeg;base64,CF_${idx}`,
        faydaBackDataUrl: `data:image/jpeg;base64,CB_${idx}`,
      },
    ],
    createdAt: '2025-01-15T08:00:00.000Z',
    updatedAt: '2026-06-01T10:00:00.000Z',
  };
}

describe('adaDb: IndexedDB CRUD, sync queue, migrations, backups & cloud reconciliation', () => {
  beforeEach(() => {
    resetMockIndexedDb();
  });

  it('putAda, getAllAda, bulkPutAda and sync queue helpers operate reliably including deduplication and selective removal', async () => {
    await initAndLoadAdaDb();

    const m = makeFullImagesMember(899);
    await putAda('members', m);
    const allMembers = await getAllAda<AdaMember>('members');
    assert.ok(allMembers.some((x) => x.id === 'office_mem_899'));

    await bulkPutAda('payments', [
      {
        id: 'pay_bulk_1',
        reference: 'PAY-2026-8001',
        memberId: 'office_mem_899',
        categoryId: 'cat_in_monthly',
        categoryName: 'Monthly dues',
        amount: 400,
        method: 'Dashen Bank',
        date: '2026-06-02',
        reviewerRole: 'Treasurer',
        status: 'Approved',
        recordedBy: 'Admin',
        createdAt: '2026-06-02T08:00:00.000Z',
      },
      {
        id: 'pay_bulk_2',
        reference: 'PAY-2026-8002',
        memberId: 'office_mem_899',
        categoryId: 'cat_in_monthly',
        categoryName: 'Monthly dues',
        amount: 400,
        method: 'Cash',
        date: '2026-07-02',
        reviewerRole: 'Treasurer',
        status: 'Pending',
        recordedBy: 'Admin',
        createdAt: '2026-07-02T08:00:00.000Z',
      },
    ]);
    const payments = await getAllAda<AdaPayment>('payments');
    assert.ok(payments.some((p) => p.id === 'pay_bulk_1'));
    assert.ok(payments.some((p) => p.id === 'pay_bulk_2'));

    // Queue enqueue + overwrite deduplication + bulk enqueue + selective removal
    await enqueueSyncItem('members', 'office_mem_899', m);
    await enqueueSyncItem('members', 'office_mem_899', {...m, phone: '+251922000000'});
    assert.equal(await getSyncQueueCount(), 1);

    await enqueueBulkSyncItems('payments', [
      {id: 'pay_bulk_1', amount: 400},
      {id: 'pay_bulk_2', amount: 400},
    ]);
    assert.equal(await getSyncQueueCount(), 3);

    const items = await getAllSyncQueue();
    const updatedItem = items.find((i) => i.key === 'members:office_mem_899');
    assert.equal((updatedItem?.payload as AdaMember).phone, '+251922000000');

    await removeSyncQueueKeys(['payments:pay_bulk_1']);
    assert.equal(await getSyncQueueCount(), 2);
  });

  it('initAndLoadAdaDb migrates legacy roles, tig->ti language, rolesSeededV2, and respects lastImportedAt', async () => {
    const legacySettings = {
      ...DEFAULT_ADA_SETTINGS,
      id: 'primary' as const,
      language: 'tig' as unknown as AdaSettings['language'],
      rolesSeededV2: false,
      memberRoles: [] as string[],
      lastImportedAt: '2026-05-20T00:00:00.000Z',
    };
    const legacyMember = {
      ...makeFullImagesMember(1),
      id: 'mem_legacy_1',
      role: 'Driver',
      gender: 'Other' as unknown as AdaMember['gender'],
    };

    await putAda('settings', legacySettings);
    await putAda('members', legacyMember);

    const loaded = await initAndLoadAdaDb();
    assert.equal(loaded.settings.language, 'ti');
    assert.equal(loaded.settings.rolesSeededV2, true);
    assert.ok(Array.isArray(loaded.settings.memberRoles) && loaded.settings.memberRoles.length > 0);

    const migratedMem = loaded.members.find((m) => m.id === 'mem_legacy_1')!;
    assert.equal(migratedMem.role, 'Member');
    assert.equal(migratedMem.gender, 'Male');
    // Must NOT inject demo seeded mutualAid when lastImportedAt is set!
    assert.equal(loaded.mutualAid.length, 0);
  });

  it('exportFullAdaBackupFromDb & importAdaBackup (replace) preserve 100% of 70 chunked members and every image slot', async () => {
    await initAndLoadAdaDb();
    const customSettings: AdaSettings = {
      ...DEFAULT_ADA_SETTINGS,
      supabaseUrl: 'https://office.supabase.co',
      supabaseAnonKey: 'existing-anon-key',
      supabaseSyncKey: 'existing-secret',
      logoDataUrl: 'data:image/png;base64,LOGO_IMG',
      officialStampDataUrl: 'data:image/png;base64,STAMP_IMG',
      chairmanSignatureDataUrl: 'data:image/png;base64,SIG_IMG',
    };
    await putAda('settings', customSettings);

    const seventyMembers = Array.from({length: 70}, (_, i) => makeFullImagesMember(i));
    await bulkPutAda('members', seventyMembers);
    await putAda('payments', {
      id: 'pay_img_1',
      reference: 'PAY-2026-0100',
      memberId: 'office_mem_0',
      categoryId: 'cat_in_monthly',
      categoryName: 'Monthly dues',
      amount: 1200,
      method: 'Abyssinia Bank',
      date: '2026-06-01',
      reviewerRole: 'Treasurer',
      status: 'Approved',
      proofImageDataUrl: 'data:image/jpeg;base64,PROOF_1',
      recordedBy: 'Admin',
      createdAt: '2026-06-01T08:00:00.000Z',
    });

    const exported = await exportFullAdaBackupFromDb();
    assert.equal(exported.schemaVersion, 3);
    assert.equal(exported.app, 'ADA-System');
    assert.ok(exported.members.length >= 70);

    const totalImages = countBackupImages(exported);
    // 70 members * 12 image fields each + 1 proof + 3 settings = 844+
    assert.ok(totalImages >= 840);

    // Import onto a new PC whose Supabase config exists while backup omits Supabase keys
    resetMockIndexedDb();
    await initAndLoadAdaDb();
    await putAda('settings', {
      ...DEFAULT_ADA_SETTINGS,
      supabaseUrl: 'https://new-pc.supabase.co',
      supabaseAnonKey: 'new-pc-key',
      supabaseSyncKey: 'new-pc-secret',
    });

    const sanitizedBackup: AdaFullBackup = {
      ...exported,
      settings: {
        ...exported.settings!,
        supabaseUrl: '',
        supabaseAnonKey: '',
        supabaseSyncKey: '',
      },
      // Inject one corrupt member record that must be ignored cleanly
      members: [...exported.members, {bad: true} as unknown as AdaMember],
    };

    const progressMsgs: string[] = [];
    const imported = await importAdaBackup(sanitizedBackup, {
      mode: 'replace',
      onProgress: (msg) => progressMsgs.push(msg),
    });

    assert.ok(
      progressMsgs.filter((m) => m.includes('members & photos')).length >= 3,
      '70 members triggers chunked progress updates'
    );

    const m55 = imported.members.find((m) => m.id === 'office_mem_55')!;
    assert.equal(m55.photoDataUrl, 'data:image/jpeg;base64,FACE_55');
    assert.equal(m55.licenseImageDataUrl, 'data:image/jpeg;base64,LIC_55');
    assert.equal(m55.insuranceImageDataUrl, 'data:image/jpeg;base64,INS_55');
    assert.equal(m55.faydaFrontDataUrl, 'data:image/jpeg;base64,FF_55');
    assert.equal(m55.faydaBackDataUrl, 'data:image/jpeg;base64,FB_55');
    assert.equal(m55.signatureDataUrl, 'data:image/png;base64,SIG_55');
    assert.equal(m55.spouse?.photoDataUrl, 'data:image/jpeg;base64,SPOUSE_55');
    assert.equal(m55.children?.[0]?.photoDataUrl, 'data:image/jpeg;base64,CHILD_55');
    assert.equal(imported.settings.logoDataUrl, 'data:image/png;base64,LOGO_IMG');
    assert.equal(imported.settings.officialStampDataUrl, 'data:image/png;base64,STAMP_IMG');
    assert.equal(imported.settings.chairmanSignatureDataUrl, 'data:image/png;base64,SIG_IMG');
    assert.equal(imported.settings.supabaseUrl, 'https://new-pc.supabase.co');
    assert.equal(imported.settings.supabaseSyncKey, 'new-pc-secret');
    assert.ok(imported.settings.lastImportedAt);
  });

  it('importAdaBackup (merge) strips untouched seeded demo data and safely imports legacy backups missing arrays', async () => {
    const seeded = await initAndLoadAdaDb();
    assert.ok(seeded.members.length > 0);
    assert.ok(seeded.mutualAid.length > 0);

    const legacyBackup = {
      schemaVersion: 2,
      exportedAt: '2026-02-01T00:00:00.000Z',
      app: 'ADA-System',
      members: [makeFullImagesMember(0)],
      payments: [],
      penalties: [],
      expenses: [
        {
          id: 'exp_legacy_office',
          categoryId: 'cat_out_rent',
          categoryName: 'Office rent',
          amount: 850,
          method: 'Cash',
          date: '2026-02-01',
          description: 'Legacy Receipt',
          recordedBy: 'Treasurer',
          createdAt: '2026-02-01T08:00:00.000Z',
        },
      ],
      settings: {
        ...DEFAULT_ADA_SETTINGS,
        language: 'am',
      },
    } as unknown as AdaFullBackup;

    const merged = await importAdaBackup(legacyBackup, {mode: 'merge'});
    assert.equal(merged.members.filter((m) => m.id === 'office_mem_0').length, 1);
    assert.ok(
      !merged.members.some((m) => m.id === 'mem_1' && m.fullName === 'Dawit Tadesse Gebre'),
      'Untouched demo member stripped'
    );
    assert.equal(merged.mutualAid.length, 0, 'Untouched demo mutualAid stripped');
    assert.equal(merged.expenses.length, 1);
    assert.equal(merged.expenses[0].id, 'exp_legacy_office');
    assert.equal(merged.settings.language, 'am');
  });

  it('applyCloudSnapshotToLocal merges remote records while protecting pending local offline queue items & credentials', async () => {
    await initAndLoadAdaDb();
    const localOfflineMember: AdaMember = makeFullImagesMember(99);
    await putAda('members', localOfflineMember);
    await enqueueSyncItem('members', localOfflineMember.id, localOfflineMember);

    const localSettings: AdaSettings = {
      ...DEFAULT_ADA_SETTINGS,
      supabaseUrl: 'https://local.supabase.co',
      supabaseAnonKey: 'local-anon',
      supabaseSyncKey: 'local-secret',
    };

    const cloudSnapshot = {
      members: [...SEED_ADA_MEMBERS, makeFullImagesMember(50)],
      payments: SEED_ADA_PAYMENTS,
      penalties: SEED_ADA_PENALTIES,
      expenses: SEED_ADA_EXPENSES,
      trips: SEED_ADA_TRIPS,
      mutualAid: SEED_ADA_MUTUAL_AID,
      incidents: SEED_ADA_INCIDENTS,
      settings: {
        ...DEFAULT_ADA_SETTINGS,
        associationName: 'OROMIA FREIGHT COOP',
        fieldTimestamps: {associationName: '2026-06-05T12:00:00.000Z'},
        updatedAt: '2026-06-05T12:00:00.000Z',
        supabaseUrl: '',
        supabaseAnonKey: '',
        supabaseSyncKey: '',
      },
    };

    const applied = await applyCloudSnapshotToLocal(cloudSnapshot, localSettings);
    assert.ok(applied.members.some((m) => m.id === 'office_mem_99'), 'Unsynced local member preserved');
    assert.ok(applied.members.some((m) => m.id === 'office_mem_50'), 'Cloud member pulled');
    assert.equal(applied.settings.associationName, 'OROMIA FREIGHT COOP');
    assert.equal(applied.settings.supabaseSyncKey, 'local-secret');

    const reset = await resetAdaToDemo();
    assert.ok(!reset.members.some((m) => m.id === 'office_mem_99'));
    assert.equal(reset.members.length, SEED_ADA_MEMBERS.length);
  });
});
