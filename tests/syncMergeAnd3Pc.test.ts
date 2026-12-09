import assert from 'node:assert/strict';
import {beforeEach, describe, it} from 'node:test';
import {
  applyCloudSnapshotToLocal,
  enqueueSyncItem,
  initAndLoadAdaDb,
  putAda,
} from '../src/db/adaDb';
import {DEFAULT_ADA_SETTINGS} from '../src/db/adaSeed';
import {flushSyncQueueToSupabase, pullSnapshotFromSupabase} from '../src/db/supabaseSync';
import type {
  AdaExpense,
  AdaIncidentAdvance,
  AdaMember,
  AdaMutualAidPayout,
  AdaPayment,
  AdaPenalty,
  AdaTrip,
} from '../src/types/ada';
import {
  mergeRecordFields,
  mergeRecordLists,
  stampRecordFieldTimestamps,
} from '../src/utils/syncMerge';
import {
  createPcDatabaseState,
  createSimulatedSupabaseServer,
  installTestGlobals,
  restoreFetch,
  setNavigatorOnline,
  usePcDatabaseState,
} from './helpers/testEnv';

installTestGlobals();

function makeBaseMember(overrides: Partial<AdaMember> = {}): AdaMember {
  return {
    id: 'mem_001',
    memberId: 'ADA-0001',
    fullName: 'Kebede Tadesse',
    phone: '+251911000001',
    gender: 'Male',
    dateOfBirth: '1986-04-12',
    age: 40,
    bloodType: 'O+',
    vehiclePlate: 'ET-3-11111',
    vehicleMakeModel: 'Sinotruk HOWO',
    role: 'Member',
    employer: 'Self-Employed',
    location: 'Adama',
    joinDate: '2024-01-10',
    status: 'Active',
    emergencyContactName: 'Almaz Kebede',
    emergencyContactPhone: '+251911222333',
    licenseNumber: 'ETH-DL-1001',
    licenseExpiry: '2027-01-10',
    isMarried: true,
    spouse: {
      name: 'Almaz Kebede',
      age: 35,
      occupation: 'Merchant',
      phone: '+251911222333',
    },
    children: [
      {
        id: 'child_1',
        name: 'Biniyam Kebede',
        gender: 'Male',
        dateOfBirth: '2016-05-01',
        age: 10,
        occupationOrGrade: 'Grade 4',
      },
    ],
    createdAt: '2026-01-01T08:00:00.000Z',
    updatedAt: '2026-01-01T10:00:00.000Z',
    ...overrides,
  };
}

describe('syncMerge: field-level CRDT & merge engine', () => {
  it('stampRecordFieldTimestamps stamps only modified/added fields and skips system metadata keys', () => {
    const prev = makeBaseMember({
      updatedAt: '2026-01-01T10:00:00.000Z',
      fieldTimestamps: {fullName: '2026-01-01T09:00:00.000Z'},
    });
    const next: AdaMember = {
      ...prev,
      phone: '+251922000999', // changed
      bloodType: 'A+', // changed
      photoDataUrl: 'data:image/jpeg;base64,NEWPHOTO', // added
      vehiclePlate: '', // cleared
      spouse: {
        name: 'Almaz Kebede',
        age: 35,
        occupation: 'Merchant',
        phone: '+251933444555', // nested spouse changed
      },
    };

    const ts = '2026-02-01T12:00:00.000Z';
    const stamped = stampRecordFieldTimestamps(next, prev, ts);

    assert.equal(stamped.updatedAt, ts);
    assert.equal(stamped.fieldTimestamps?.phone, ts);
    assert.equal(stamped.fieldTimestamps?.bloodType, ts);
    assert.equal(stamped.fieldTimestamps?.photoDataUrl, ts);
    assert.equal(stamped.fieldTimestamps?.vehiclePlate, ts);
    assert.equal(stamped.fieldTimestamps?.spouse, ts);
    assert.equal(stamped.fieldTimestamps?.fullName, '2026-01-01T09:00:00.000Z');
    assert.equal(stamped.fieldTimestamps?.id, undefined);
    assert.equal(stamped.fieldTimestamps?.createdAt, undefined);

    // Brand new record marks all populated non-system fields
    const fresh = stampRecordFieldTimestamps(makeBaseMember(), undefined, ts);
    assert.equal(fresh.fieldTimestamps?.fullName, ts);
    assert.equal(fresh.fieldTimestamps?.phone, ts);
    assert.equal(fresh.fieldTimestamps?.spouse, ts);
  });

  it('mergeRecordFields preserves disjoint concurrent edits (phone on PC A + bloodType & Fayda on PC B)', () => {
    const base = makeBaseMember({bloodType: 'O+'});

    const pcA = stampRecordFieldTimestamps(
      {...base, phone: '+251911999888'},
      base,
      '2026-03-01T08:00:00.000Z'
    );
    const pcB = stampRecordFieldTimestamps(
      {...base, bloodType: 'AB+', faydaFrontDataUrl: 'data:image/jpeg;base64,FAYDA_B'},
      base,
      '2026-03-01T08:05:00.000Z'
    );

    const mergedAB = mergeRecordFields(pcA, pcB);
    const mergedBA = mergeRecordFields(pcB, pcA);

    for (const m of [mergedAB, mergedBA]) {
      assert.equal(m.phone, '+251911999888');
      assert.equal(m.bloodType, 'AB+');
      assert.equal(m.faydaFrontDataUrl, 'data:image/jpeg;base64,FAYDA_B');
      assert.equal(m.fieldTimestamps?.phone, '2026-03-01T08:00:00.000Z');
      assert.equal(m.fieldTimestamps?.bloodType, '2026-03-01T08:05:00.000Z');
    }
  });

  it('mergeRecordFields protects explicit bloodType against unedited O+ seed/creation default', () => {
    const existingExplicit = stampRecordFieldTimestamps(
      makeBaseMember({bloodType: 'B+'}),
      makeBaseMember({bloodType: 'O+'}),
      '2026-03-01T09:00:00.000Z'
    );
    // Remote record was created at 08:00 with unedited bloodType 'O+' stamped <= createdAt
    const uneditedCreatedAt = '2026-03-01T08:00:00.000Z';
    const remoteDefaultO: AdaMember = {
      ...makeBaseMember({bloodType: 'O+', createdAt: uneditedCreatedAt}),
      fieldTimestamps: {bloodType: uneditedCreatedAt},
    };
    // Compare when server has non-timestamped B+ vs incoming creation default O+
    const serverLegacyB = makeBaseMember({bloodType: 'B+', createdAt: '2026-01-01T00:00:00.000Z'});
    const merged = mergeRecordFields(serverLegacyB, remoteDefaultO);
    assert.equal(merged.bloodType, 'B+');

    // Explicit later edit back to O+ (timestamp > createdAt) updates cleanly
    const explicitBackToO = stampRecordFieldTimestamps(
      {...existingExplicit, bloodType: 'O+'},
      existingExplicit,
      '2026-03-01T10:00:00.000Z'
    );
    const mergedExplicit = mergeRecordFields(existingExplicit, explicitBackToO);
    assert.equal(mergedExplicit.bloodType, 'O+');
    assert.equal(mergedExplicit.fieldTimestamps?.bloodType, '2026-03-01T10:00:00.000Z');
  });

  it('mergeRecordFields merges spouse subfields, children union by id, and workflow status priorities', () => {
    const base = makeBaseMember();
    const pcA: AdaMember = {
      ...base,
      spouse: {
        name: 'Almaz Updated',
        age: 36,
        occupation: 'Merchant',
        phone: '',
        faydaFrontDataUrl: 'data:image/jpeg;base64,SPOUSE_F_A',
      },
      children: [
        {
          id: 'child_1',
          name: 'Biniyam Kebede',
          gender: 'Male',
          dateOfBirth: '2016-05-01',
          age: 10,
          occupationOrGrade: 'Grade 4',
        },
        {
          id: 'child_a',
          name: 'Hanna Kebede',
          gender: 'Female',
          dateOfBirth: '2020-01-01',
          age: 6,
          occupationOrGrade: 'KG',
        },
      ],
      fieldTimestamps: {spouse: '2026-04-01T10:00:00.000Z', children: '2026-04-01T10:00:00.000Z'},
    };
    const pcB: AdaMember = {
      ...base,
      spouse: {
        name: '',
        age: '',
        occupation: 'Shopkeeper',
        phone: '+251944555666',
        photoDataUrl: 'data:image/jpeg;base64,SPOUSE_PHOTO_B',
      },
      children: [
        {
          id: 'child_1',
          name: 'Biniyam Kebede',
          gender: 'Male',
          dateOfBirth: '2016-05-01',
          age: 10,
          occupationOrGrade: 'Grade 5',
          photoDataUrl: 'data:image/jpeg;base64,CHILD1_IMG',
        },
        {
          id: 'child_b',
          name: 'Dawit Kebede',
          gender: 'Male',
          dateOfBirth: '2022-03-03',
          age: 4,
          occupationOrGrade: '',
        },
      ],
      fieldTimestamps: {spouse: '2026-04-01T11:00:00.000Z', children: '2026-04-01T11:00:00.000Z'},
    };

    const merged = mergeRecordFields(pcA, pcB);
    // Spouse preserves name & faydaFrontDataUrl from A + phone, occupation & photoDataUrl from B
    assert.equal(merged.spouse?.name, 'Almaz Updated');
    assert.equal(merged.spouse?.phone, '+251944555666');
    assert.equal(merged.spouse?.photoDataUrl, 'data:image/jpeg;base64,SPOUSE_PHOTO_B');
    assert.equal(merged.spouse?.faydaFrontDataUrl, 'data:image/jpeg;base64,SPOUSE_F_A');

    // Children union includes child_1 (with photo from B), child_a, and child_b
    assert.equal(merged.children.length, 3);
    assert.equal(merged.children.find((c) => c.id === 'child_1')?.photoDataUrl, 'data:image/jpeg;base64,CHILD1_IMG');
    assert.ok(merged.children.some((c) => c.id === 'child_a'));
    assert.ok(merged.children.some((c) => c.id === 'child_b'));

    // Workflow status priority without timestamps prefers terminal Approved over Pending
    const pendingPay: AdaPayment = {
      id: 'p1',
      reference: 'PAY-1',
      memberId: 'mem_001',
      categoryId: 'cat_in_monthly',
      categoryName: 'Monthly dues',
      amount: 500,
      method: 'Cash',
      date: '2026-05-01',
      reviewerRole: 'Treasurer',
      status: 'Pending',
      recordedBy: 'Admin',
      createdAt: '2026-05-01T08:00:00.000Z',
    };
    const approvedPay: AdaPayment = {...pendingPay, status: 'Approved'};
    assert.equal(mergeRecordFields(approvedPay, pendingPay).status, 'Approved');
  });

  it('mergeRecordLists preserves local images, keeps local-only records, and computes toUpload delta', () => {
    const cloudList = [
      makeBaseMember({
        id: 'm1',
        phone: '+251955555555',
        updatedAt: '2026-05-01T09:00:00.000Z',
        fieldTimestamps: {phone: '2026-05-01T09:00:00.000Z'},
      }),
      makeBaseMember({id: 'm3', memberId: 'ADA-0003', fullName: 'Cloud Only'}),
    ];
    const localList = [
      makeBaseMember({
        id: 'm1',
        photoDataUrl: 'data:image/jpeg;base64,LOCAL_IMG',
        licenseImageDataUrl: 'data:image/jpeg;base64,LOCAL_LIC',
        updatedAt: '2026-05-01T08:00:00.000Z',
        fieldTimestamps: {photoDataUrl: '2026-05-01T08:00:00.000Z', licenseImageDataUrl: '2026-05-01T08:00:00.000Z'},
      }),
      makeBaseMember({id: 'm2', memberId: 'ADA-0002', fullName: 'Local Only'}),
    ];

    const {merged, toUpload} = mergeRecordLists(cloudList, localList, new Set(['m2']));
    assert.equal(merged.length, 3);
    const m1 = merged.find((m) => m.id === 'm1')!;
    assert.equal(m1.photoDataUrl, 'data:image/jpeg;base64,LOCAL_IMG');
    assert.equal(m1.licenseImageDataUrl, 'data:image/jpeg;base64,LOCAL_LIC');
    assert.equal(m1.phone, '+251955555555');
    // Both m1 (enriched with local photos vs cloud) and m2 (local-only) are flagged for upload
    assert.ok(toUpload.some((u) => u.id === 'm1'));
    assert.ok(toUpload.some((u) => u.id === 'm2'));
  });
});

describe('3-PC Concurrent Multi-Device Offline + Online Sync Simulation', () => {
  beforeEach(() => {
    setNavigatorOnline(true);
    restoreFetch();
  });

  it('3 independent PCs offline/online coalesce 100% of members, images, ADA-XXXX collisions, modal edits, and finances cleanly', async () => {
    const server = createSimulatedSupabaseServer({syncKey: 'ada-secret-999'});
    globalThis.fetch = server.fetchMock;

    const pc1 = createPcDatabaseState();
    const pc2 = createPcDatabaseState();
    const pc3 = createPcDatabaseState();

    const sharedSettings = {
      ...DEFAULT_ADA_SETTINGS,
      supabaseUrl: 'https://demo-project.supabase.co',
      supabaseAnonKey: 'anon-key-123',
      supabaseSyncKey: 'ada-secret-999',
      updatedAt: '2026-06-01T07:00:00.000Z',
    };

    const seedMember = makeBaseMember({
      id: 'mem_shared_1',
      memberId: 'ADA-0001',
      fullName: 'Abebe Bikila',
      phone: '+251911111111',
      bloodType: 'O+',
      createdAt: '2026-06-01T06:00:00.000Z',
      updatedAt: '2026-06-01T07:00:00.000Z',
    });

    server.db.members.set(seedMember.id, structuredClone(seedMember));
    server.db.settings = structuredClone(sharedSettings);

    for (const pc of [pc1, pc2, pc3]) {
      usePcDatabaseState(pc);
      await initAndLoadAdaDb();
      const cloud = await pullSnapshotFromSupabase(sharedSettings);
      await applyCloudSnapshotToLocal(cloud, sharedSettings);
    }

    // All 3 PCs go OFFLINE and work simultaneously!
    setNavigatorOnline(false);

    // --- PC 1: Uploads photoDataUrl on mem_shared_1 + creates ADA-0002 + creates Expense ---
    usePcDatabaseState(pc1);
    const pc1SharedAfter = stampRecordFieldTimestamps(
      {...seedMember, photoDataUrl: 'data:image/jpeg;base64,FACE_FROM_PC1'},
      seedMember,
      '2026-06-01T09:00:00.000Z'
    );
    const pc1NewMember = stampRecordFieldTimestamps(
      makeBaseMember({
        id: 'mem_pc1_new',
        memberId: 'ADA-0002',
        fullName: 'Chaltu Gemechu',
        phone: '+251911000002',
        vehiclePlate: 'ET-3-22222',
      }),
      undefined,
      '2026-06-01T09:05:00.000Z'
    );
    const pc1Expense: AdaExpense = {
      id: 'exp_pc1',
      categoryId: 'cat_out_rent',
      categoryName: 'Office rent',
      amount: 1450,
      method: 'Cash',
      date: '2026-06-01',
      description: 'Toner & Paper',
      recordedBy: 'Admin 1',
      createdAt: '2026-06-01T09:06:00.000Z',
      updatedAt: '2026-06-01T09:06:00.000Z',
    };
    await putAda('members', pc1SharedAfter);
    await enqueueSyncItem('members', pc1SharedAfter.id, pc1SharedAfter);
    await putAda('members', pc1NewMember);
    await enqueueSyncItem('members', pc1NewMember.id, pc1NewMember);
    await putAda('expenses', pc1Expense);
    await enqueueSyncItem('expenses', pc1Expense.id, pc1Expense);

    // --- PC 2: Also generates ADA-0002 (collision!) + adds Payment & Trip; keeps Edit Modal open ---
    usePcDatabaseState(pc2);
    const pc2ModalOpenedSnapshot = structuredClone(seedMember);
    const pc2NewMember = stampRecordFieldTimestamps(
      makeBaseMember({
        id: 'mem_pc2_new',
        memberId: 'ADA-0002', // Intentionally collides with PC 1!
        fullName: 'Dawit Haile',
        phone: '+251911000003',
        vehiclePlate: 'ET-3-33333',
      }),
      undefined,
      '2026-06-01T09:07:00.000Z'
    );
    const pc2Payment: AdaPayment = {
      id: 'pay_pc2',
      reference: 'PAY-2026-0099',
      memberId: 'mem_shared_1',
      categoryId: 'cat_in_monthly',
      categoryName: 'Monthly dues',
      amount: 500,
      method: 'Telebirr',
      date: '2026-06-01',
      reviewerRole: 'Treasurer',
      status: 'Approved',
      recordedBy: 'Admin 2',
      createdAt: '2026-06-01T09:08:00.000Z',
      updatedAt: '2026-06-01T09:08:00.000Z',
    };
    const pc2Trip: AdaTrip = {
      id: 'trip_pc2',
      waybillRef: 'WB-2026-0099',
      memberId: 'mem_shared_1',
      vehiclePlate: 'ET-3-11111',
      routeCorridor: 'Adama - Djibouti',
      cargoDescription: 'Cement',
      tonnage: 40,
      dispatchDate: '2026-06-01',
      status: 'Dispatched',
      recordedBy: 'Admin 2',
      createdAt: '2026-06-01T09:09:00.000Z',
      updatedAt: '2026-06-01T09:09:00.000Z',
    };
    await putAda('members', pc2NewMember);
    await enqueueSyncItem('members', pc2NewMember.id, pc2NewMember);
    await putAda('payments', pc2Payment);
    await enqueueSyncItem('payments', pc2Payment.id, pc2Payment);
    await putAda('trips', pc2Trip);
    await enqueueSyncItem('trips', pc2Trip.id, pc2Trip);

    // --- PC 3: Edits bloodType ('AB+') & faydaFrontDataUrl + adds MutualAid, Incident, Penalty & Settings ---
    usePcDatabaseState(pc3);
    const pc3SharedAfter = stampRecordFieldTimestamps(
      {
        ...seedMember,
        bloodType: 'AB+',
        faydaFrontDataUrl: 'data:image/jpeg;base64,FAYDA_FROM_PC3',
      },
      seedMember,
      '2026-06-01T09:10:00.000Z'
    );
    const pc3Aid: AdaMutualAidPayout = {
      id: 'aid_pc3',
      voucherRef: 'AID-2026-001',
      memberId: 'mem_shared_1',
      aidType: 'Medical Support',
      beneficiaryName: 'Abebe Bikila',
      amount: 5000,
      method: 'Cash',
      date: '2026-06-01',
      status: 'Paid',
      description: 'Hospital Assistance',
      recordedBy: 'Admin 3',
      createdAt: '2026-06-01T09:11:00.000Z',
      updatedAt: '2026-06-01T09:11:00.000Z',
    };
    const pc3Incident: AdaIncidentAdvance = {
      id: 'inc_pc3',
      refCode: 'INC-2026-001',
      memberId: 'mem_shared_1',
      vehiclePlate: 'ET-3-11111',
      kind: 'Roadside Repair',
      amount: 3200,
      date: '2026-06-01',
      locationOrCorridor: 'Modjo',
      description: 'Tire Blowout Support',
      status: 'Settled',
      recordedBy: 'Admin 3',
      createdAt: '2026-06-01T09:12:00.000Z',
      updatedAt: '2026-06-01T09:12:00.000Z',
    };
    const pc3Penalty: AdaPenalty = {
      id: 'pen_pc3',
      memberId: 'mem_shared_1',
      reason: 'Late payment',
      isCustom: false,
      amount: 200,
      date: '2026-06-01',
      status: 'Unpaid',
      recordedBy: 'Admin 3',
      createdAt: '2026-06-01T09:13:00.000Z',
      updatedAt: '2026-06-01T09:13:00.000Z',
    };
    const pc3Settings = stampRecordFieldTimestamps(
      {...sharedSettings, monthlyDueAmount: 750},
      sharedSettings,
      '2026-06-01T09:14:00.000Z'
    );
    await putAda('members', pc3SharedAfter);
    await enqueueSyncItem('members', pc3SharedAfter.id, pc3SharedAfter);
    await putAda('mutualAid', pc3Aid);
    await enqueueSyncItem('mutualAid', pc3Aid.id, pc3Aid);
    await putAda('incidents', pc3Incident);
    await enqueueSyncItem('incidents', pc3Incident.id, pc3Incident);
    await putAda('penalties', pc3Penalty);
    await enqueueSyncItem('penalties', pc3Penalty.id, pc3Penalty);
    await putAda('settings', pc3Settings);
    await enqueueSyncItem('settings', 'primary', pc3Settings);

    // --- All 3 PCs come back ONLINE ---
    setNavigatorOnline(true);

    // Step 1: PC 1 & PC 3 sync first
    usePcDatabaseState(pc1);
    await flushSyncQueueToSupabase(sharedSettings);
    usePcDatabaseState(pc3);
    await flushSyncQueueToSupabase(sharedSettings);

    // Step 2: PC 2 pulls in the background WHILE AddMemberModal is open!
    usePcDatabaseState(pc2);
    const bgPullOnPc2 = await pullSnapshotFromSupabase(sharedSettings);
    await applyCloudSnapshotToLocal(bgPullOnPc2, sharedSettings);

    // Step 3: User on PC 2 clicks Save in AddMemberModal (with stale base pc2ModalOpenedSnapshot)
    const pc2Draft = stampRecordFieldTimestamps(
      {
        ...pc2ModalOpenedSnapshot,
        phone: '+251922222222',
        licenseImageDataUrl: 'data:image/jpeg;base64,LIC_FROM_PC2',
      },
      pc2ModalOpenedSnapshot,
      '2026-06-01T09:15:00.000Z'
    );
    const loadedPc2BeforeSave = await initAndLoadAdaDb();
    const latestInPc2 = loadedPc2BeforeSave.members.find((m) => m.id === 'mem_shared_1')!;
    const pc2MergedUpdate = mergeRecordFields(latestInPc2, pc2Draft);
    await putAda('members', pc2MergedUpdate);
    await enqueueSyncItem('members', pc2MergedUpdate.id, pc2MergedUpdate);

    // PC 2 flushes (collision ADA-0002 -> server allocates ADA-0003) & pulls
    await flushSyncQueueToSupabase(sharedSettings);

    // Final pull reconciliation on all 3 PCs
    for (const pc of [pc1, pc2, pc3]) {
      usePcDatabaseState(pc);
      const snap = await pullSnapshotFromSupabase(sharedSettings);
      await applyCloudSnapshotToLocal(snap, sharedSettings);
    }

    // Assert complete 3-PC convergence with zero data or image loss
    for (const pc of [pc1, pc2, pc3]) {
      usePcDatabaseState(pc);
      const finalDb = await initAndLoadAdaDb();
      const activeMembers = finalDb.members.filter((m) => !m.deletedAt);
      const memIds = activeMembers.map((m) => m.id);
      assert.ok(memIds.includes('mem_shared_1'), 'mem_shared_1 present');
      assert.ok(memIds.includes('mem_pc1_new'), 'mem_pc1_new present');
      assert.ok(memIds.includes('mem_pc2_new'), 'mem_pc2_new present');

      // Ensure colliding ADA-0002 additions resulted in distinct active codes ADA-0001..0003
      const codes = activeMembers.map((m) => m.memberId);
      assert.equal(new Set(codes).size, codes.length, 'Member codes must all be unique');
      assert.ok(codes.includes('ADA-0001'));
      assert.ok(codes.includes('ADA-0002'));
      assert.ok(codes.includes('ADA-0003'));

      // Check 3-way edit convergence on mem_shared_1
      const sharedFinal = activeMembers.find((m) => m.id === 'mem_shared_1')!;
      assert.equal(sharedFinal.phone, '+251922222222', 'PC2 phone preserved');
      assert.equal(sharedFinal.bloodType, 'AB+', 'PC3 bloodType NOT overwritten by PC2 open modal');
      assert.equal(sharedFinal.photoDataUrl, 'data:image/jpeg;base64,FACE_FROM_PC1', 'PC1 face photo preserved');
      assert.equal(sharedFinal.licenseImageDataUrl, 'data:image/jpeg;base64,LIC_FROM_PC2', 'PC2 licence photo preserved');
      assert.equal(sharedFinal.faydaFrontDataUrl, 'data:image/jpeg;base64,FAYDA_FROM_PC3', 'PC3 Fayda ID photo preserved');

      // Check all finance/fleet entities converged across all 3 PCs
      assert.ok(finalDb.expenses.some((e) => e.id === 'exp_pc1' && e.amount === 1450));
      assert.ok(finalDb.payments.some((p) => p.id === 'pay_pc2' && p.amount === 500));
      assert.ok(finalDb.trips.some((t) => t.id === 'trip_pc2' && t.cargoDescription === 'Cement'));
      assert.ok(finalDb.mutualAid.some((a) => a.id === 'aid_pc3' && a.amount === 5000));
      assert.ok(finalDb.incidents.some((i) => i.id === 'inc_pc3' && i.locationOrCorridor === 'Modjo'));
      assert.ok(finalDb.penalties.some((p) => p.id === 'pen_pc3' && p.amount === 200));
      assert.equal(finalDb.settings.monthlyDueAmount, 750);
    }
  });
});
