import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import type {AdaMember} from '../src/types/ada';
import {
  buildMembersCsvPayload,
  hydrateMembersForCsvExport,
} from '../src/utils/memberCsvExport';
import {
  buildMembersCsvPayload as buildPortalMembersCsvPayload,
  hydrateMembersForCsvExport as hydratePortalMembersForCsvExport,
} from '../cloudflare-portal/src/utils/memberCsvExport';

function makeMember(overrides: Partial<AdaMember> = {}): AdaMember {
  return {
    id: 'm_1',
    memberId: 'ADA-0001',
    fullName: 'Kebede Tesfaye',
    phone: '+251911223344',
    gender: 'Male',
    dateOfBirth: '1988-02-14',
    age: 38,
    bloodType: 'O+',
    vehiclePlate: 'ET-3-12345',
    role: 'Member',
    employer: 'Self',
    location: 'Adama',
    joinDate: '2025-01-10',
    status: 'Active',
    emergencyContactName: 'Tigist',
    emergencyContactPhone: '+251922334455',
    licenseNumber: 'ETH-100',
    licenseExpiry: '2028-01-01',
    isMarried: false,
    children: [],
    createdAt: '2025-01-10T00:00:00Z',
    ...overrides,
  };
}

describe('memberCsvExport: selective columns, sparse fields, spouse info, photo & hydration', () => {
  it('exports all available requested fields including photo and wife/spouse details', () => {
    const m1 = makeMember({
      id: 'm1',
      memberId: 'ADA-0001',
      fullName: 'Abebe Kebede',
      phone: '+251911000001',
      role: 'Chairman',
      bloodType: 'A+',
      photoDataUrl: 'data:image/jpeg;base64,ABC123',
      isMarried: true,
      spouse: {
        name: 'Almaz Tadesse',
        age: 33,
        occupation: 'Teacher',
        phone: '+251911999888',
      },
    });
    const m2 = makeMember({
      id: 'm2',
      memberId: 'ADA-0002',
      fullName: 'Chala Gemechu',
      phone: '',
      role: 'Member',
      bloodType: '',
      photoDataUrl: undefined,
      isMarried: false,
      spouse: undefined,
    });

    const payload = buildMembersCsvPayload([m1, m2]);
    assert.deepEqual(payload.headers, [
      'Member ID',
      'Name',
      'Phone Number',
      'Role',
      'Blood Type',
      'Photo',
      'Wife / Spouse Name',
      'Wife / Spouse Contact',
    ]);
    assert.deepEqual(payload.rows[0], [
      'ADA-0001',
      'Abebe Kebede',
      '+251911000001',
      'Chairman',
      'A+',
      'data:image/jpeg;base64,ABC123',
      'Almaz Tadesse',
      '+251911999888',
    ]);
    assert.deepEqual(payload.rows[1], [
      'ADA-0002',
      'Chala Gemechu',
      '',
      'Member',
      '',
      '',
      '',
      '',
    ]);
  });

  it('omits columns that have no filled values across selected members ("only pull out the available")', () => {
    const sparse = makeMember({
      id: 'm_sparse',
      memberId: 'ADA-0010',
      fullName: 'Dawit Bekele',
      phone: '',
      role: 'Driver',
      bloodType: '',
      photoDataUrl: undefined,
      isMarried: false,
      spouse: {
        name: 'Should Not Export When Unmarried',
        age: 30,
        occupation: '',
        phone: '+251900000000',
      },
    });

    const payload = buildMembersCsvPayload([sparse]);
    assert.deepEqual(payload.headers, ['Member ID', 'Name', 'Role']);
    assert.deepEqual(payload.rows, [['ADA-0010', 'Dawit Bekele', 'Driver']]);

    const portalPayload = buildPortalMembersCsvPayload([sparse]);
    assert.deepEqual(portalPayload, payload);
  });

  it('respects includePhoto=false even when photos exist', () => {
    const m = makeMember({
      photoDataUrl: 'data:image/jpeg;base64,SECRETPHOTO',
    });
    const payload = buildMembersCsvPayload([m], {includePhoto: false});
    assert.equal(payload.headers.includes('Photo'), false);
    assert.equal(payload.rows[0].includes('data:image/jpeg;base64,SECRETPHOTO'), false);
  });

  it('hydrateMembersForCsvExport loads missing photos cleanly and tolerates offline errors', async () => {
    const members = [
      makeMember({id: 'm1', photoDataUrl: 'data:image/jpeg;base64,ALREADY'}),
      makeMember({id: 'm2', photoDataUrl: undefined}),
      makeMember({id: 'm3', photoDataUrl: undefined}),
    ];

    let hydrateCalls = 0;
    const hydrated = await hydrateMembersForCsvExport(members, async (m) => {
      hydrateCalls += 1;
      if (m.id === 'm3') throw new Error('Offline');
      return {...m, photoDataUrl: 'data:image/jpeg;base64,HYDRATED_M2'};
    });

    assert.equal(hydrateCalls, 2);
    assert.equal(hydrated[0].photoDataUrl, 'data:image/jpeg;base64,ALREADY');
    assert.equal(hydrated[1].photoDataUrl, 'data:image/jpeg;base64,HYDRATED_M2');
    assert.equal(hydrated[2].photoDataUrl, undefined);

    const portalHydrated = await hydratePortalMembersForCsvExport(members, async (m) => ({
      ...m,
      photoDataUrl: `data:image/jpeg;base64,${m.id}`,
    }));
    assert.equal(portalHydrated[1].photoDataUrl, 'data:image/jpeg;base64,m2');
  });
});
