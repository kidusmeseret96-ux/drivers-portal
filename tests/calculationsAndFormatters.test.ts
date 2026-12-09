import assert from 'node:assert/strict';
import {beforeEach, describe, it} from 'node:test';
import {DEFAULT_ADA_SETTINGS} from '../src/db/adaSeed';
import type {AdaExpense, AdaMember, AdaPayment, LanguageCode} from '../src/types/ada';
import {
  buildBarcodeBars,
  buildMonthlySeries,
  buildOverdueReminderText,
  calculateAgeFromDob as calcAge,
  calculateOverdueAccounts,
  getExpiringBolo,
  getExpiringDriverLicences,
  getExpiringHighwayClearance,
  getExpiringInsurance,
  getExpiringMedical,
} from '../src/utils/adaCalculations';
import {
  calculateAgeFromDob,
  compressImageToDataUrl,
  countBackupImages,
  createId,
  currentMonthIso,
  daysUntil,
  downloadCsv,
  downloadJson,
  downloadText,
  formatCurrency,
  formatDate,
  formatEtb,
  monthLabel,
  nextAdaMemberId,
  nextAvailableAdaMemberId,
  nextPaymentReference,
  nextSequentialCode,
  parseCsvText,
  todayIsoDate,
} from '../src/utils/formatters';
import {
  clearDownloadedFiles,
  getDownloadedFiles,
  installTestGlobals,
} from './helpers/testEnv';

installTestGlobals();

function offsetDaysIso(offsetDays: number): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function makeMember(overrides: Partial<AdaMember> = {}): AdaMember {
  return {
    id: 'm_1',
    memberId: 'ADA-0001',
    fullName: 'Abebe Bikila',
    phone: '+251911000001',
    gender: 'Male',
    dateOfBirth: '1988-01-01',
    age: 38,
    bloodType: 'O+',
    vehiclePlate: 'ET-3-10101',
    role: 'Member',
    employer: 'Self',
    location: 'Adama',
    joinDate: '2024-01-01',
    status: 'Active',
    emergencyContactName: 'Urgency',
    emergencyContactPhone: '+251911999999',
    licenseNumber: 'DL-101',
    licenseExpiry: offsetDaysIso(90),
    isMarried: false,
    children: [],
    createdAt: '2024-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('adaCalculations: financial calculations, overdue rules, expiry scanners & barcodes', () => {
  it('calculateAgeFromDob computes exact years or empty string for missing/invalid DOB', () => {
    const twentyYearsAgo = `${new Date().getFullYear() - 20}-01-01`;
    assert.equal(calcAge(twentyYearsAgo), 20);
    assert.equal(calcAge(''), '');
    assert.equal(calcAge('not-a-date'), '');
    // Verify future date returns '' instead of negative age
    assert.equal(calcAge(`${new Date().getFullYear() + 5}-06-01`), '');
  });

  it('calculateOverdueAccounts flags unpaid Active members after due day and exempts Approved monthly dues', () => {
    const todayDay = new Date().getDate();
    const curMonth = currentMonthIso();

    const unpaidMember = makeMember({id: 'm_unpaid', memberId: 'ADA-0001', status: 'Active'});
    const paidMember = makeMember({id: 'm_paid', memberId: 'ADA-0002', status: 'Active'});
    const pendingMember = makeMember({id: 'm_pending', memberId: 'ADA-0003', status: 'Active'});
    const deletedMember = makeMember({id: 'm_del', memberId: 'ADA-0004', deletedAt: '2026-01-01T00:00:00Z'});
    const removedMember = makeMember({id: 'm_rem', memberId: 'ADA-0005', status: 'Removed'});

    const payments: AdaPayment[] = [
      {
        id: 'p1',
        reference: 'PAY-1',
        memberId: 'm_paid',
        categoryId: 'cat_in_monthly',
        categoryName: 'Monthly dues',
        amount: 500,
        method: 'Cash',
        date: `${curMonth}-01`,
        reviewerRole: 'Treasurer',
        status: 'Approved',
        recordedBy: 'Admin',
        createdAt: `${curMonth}-01T00:00:00Z`,
      },
      {
        // Pending payment must NOT clear overdue status!
        id: 'p2',
        reference: 'PAY-2',
        memberId: 'm_pending',
        categoryId: 'cat_in_monthly',
        categoryName: 'Monthly dues',
        amount: 500,
        method: 'Telebirr',
        date: `${curMonth}-01`,
        reviewerRole: 'Treasurer',
        status: 'Pending',
        recordedBy: 'Admin',
        createdAt: `${curMonth}-01T00:00:00Z`,
      },
    ];

    if (todayDay > 1) {
      const settings = {...DEFAULT_ADA_SETTINGS, monthlyDueDay: 1, monthlyDueAmount: 500, dailyLateCharge: 15};
      const res = calculateOverdueAccounts(
        [unpaidMember, paidMember, pendingMember, deletedMember, removedMember],
        payments,
        settings
      );
      const flaggedIds = res.rows.map((r) => r.member.id);
      assert.deepEqual(flaggedIds, ['m_unpaid', 'm_pending']);
      assert.equal(res.rows[0].daysLate, todayDay - 1);
      assert.equal(res.rows[0].lateCharges, (todayDay - 1) * 15);
      assert.equal(res.rows[0].totalDue, 500 + (todayDay - 1) * 15);
      assert.equal(res.totalLateCharges, (todayDay - 1) * 15 * 2);
      assert.equal(res.totalOutstanding, (500 + (todayDay - 1) * 15) * 2);
    }

    // If dueDay is today or later (e.g. 28 when today <= 28), zero overdue rows
    if (todayDay <= 28) {
      const resFuture = calculateOverdueAccounts(
        [unpaidMember],
        payments,
        {...DEFAULT_ADA_SETTINGS, monthlyDueDay: 28}
      );
      assert.equal(resFuture.rows.length, 0);
      assert.equal(resFuture.totalOutstanding, 0);
    }
  });

  it('all 5 expiry scanners (DriverLicence, Insurance, Bolo, Medical, HighwayClearance) filter Active non-deleted within window and sort ascending', () => {
    const mUrgent = makeMember({
      id: 'm_urgent',
      licenseExpiry: offsetDaysIso(-2),
      insuranceExpiry: offsetDaysIso(3),
      boloExpiry: offsetDaysIso(5),
      medicalExpiry: offsetDaysIso(7),
      highwayClearanceExpiry: offsetDaysIso(1),
    });
    const mSoon = makeMember({
      id: 'm_soon',
      licenseExpiry: offsetDaysIso(20),
      insuranceExpiry: offsetDaysIso(25),
      boloExpiry: offsetDaysIso(28),
      medicalExpiry: offsetDaysIso(15),
      highwayClearanceExpiry: offsetDaysIso(18),
    });
    const mFar = makeMember({
      id: 'm_far',
      licenseExpiry: offsetDaysIso(120),
      insuranceExpiry: offsetDaysIso(120),
      boloExpiry: offsetDaysIso(120),
      medicalExpiry: offsetDaysIso(120),
      highwayClearanceExpiry: offsetDaysIso(120),
    });
    const mDeleted = makeMember({
      id: 'm_deleted',
      deletedAt: '2026-01-01T00:00:00Z',
      licenseExpiry: offsetDaysIso(2),
      insuranceExpiry: offsetDaysIso(2),
      boloExpiry: offsetDaysIso(2),
      medicalExpiry: offsetDaysIso(2),
      highwayClearanceExpiry: offsetDaysIso(2),
    });

    const list = [mSoon, mFar, mDeleted, mUrgent];

    const lics = getExpiringDriverLicences(list, 30);
    assert.deepEqual(lics.map((x) => x.member.id), ['m_urgent', 'm_soon']);

    const ins = getExpiringInsurance(list, 30);
    assert.deepEqual(ins.map((x) => x.member.id), ['m_urgent', 'm_soon']);

    const bolo = getExpiringBolo(list, 30);
    assert.deepEqual(bolo.map((x) => x.member.id), ['m_urgent', 'm_soon']);

    const med = getExpiringMedical(list, 30);
    assert.deepEqual(med.map((x) => x.member.id), ['m_urgent', 'm_soon']);

    const hwy = getExpiringHighwayClearance(list, 30);
    assert.deepEqual(hwy.map((x) => x.member.id), ['m_urgent', 'm_soon']);
  });

  it('buildOverdueReminderText formats localized messages across all 6 languages', () => {
    const row = {
      member: makeMember(),
      monthlyDues: 500,
      dueDate: '2026-06-05',
      daysLate: 4,
      dailyCharge: 10,
      lateCharges: 40,
      totalDue: 540,
    };

    const langs: LanguageCode[] = ['en', 'am', 'om', 'ti', 'so', 'aa'];
    for (const lang of langs) {
      const msg = buildOverdueReminderText(row, DEFAULT_ADA_SETTINGS, lang);
      assert.ok(msg.includes('Abebe Bikila'), `${lang} includes member name`);
      assert.ok(msg.includes('540.00'), `${lang} includes total due`);
      assert.ok(msg.includes('4'), `${lang} includes days late`);
    }
  });

  it('buildMonthlySeries aggregates Approved payments (income vs monthlyDues) and expenses per month', () => {
    const curMonth = currentMonthIso(0);
    const prevMonth = currentMonthIso(-1);

    const payments: AdaPayment[] = [
      {
        id: 'p1',
        reference: 'PAY-1',
        memberId: 'm1',
        categoryId: 'cat_in_monthly',
        categoryName: 'Monthly dues',
        amount: 500,
        method: 'Cash',
        date: `${curMonth}-03`,
        reviewerRole: 'Treasurer',
        status: 'Approved',
        recordedBy: 'Admin',
        createdAt: `${curMonth}-03T00:00:00Z`,
      },
      {
        id: 'p2',
        reference: 'PAY-2',
        memberId: 'm1',
        categoryId: 'cat_in_reg',
        categoryName: 'Registration fee',
        amount: 1500,
        method: 'Cash',
        date: `${curMonth}-04`,
        reviewerRole: 'Treasurer',
        status: 'Approved',
        recordedBy: 'Admin',
        createdAt: `${curMonth}-04T00:00:00Z`,
      },
      {
        id: 'p3',
        reference: 'PAY-3',
        memberId: 'm1',
        categoryId: 'cat_in_monthly',
        categoryName: 'Monthly dues',
        amount: 500,
        method: 'Cash',
        date: `${curMonth}-05`,
        reviewerRole: 'Treasurer',
        status: 'Pending', // must be excluded!
        recordedBy: 'Admin',
        createdAt: `${curMonth}-05T00:00:00Z`,
      },
      {
        id: 'p4',
        reference: 'PAY-4',
        memberId: 'm2',
        categoryId: 'cat_in_monthly',
        categoryName: 'Monthly dues',
        amount: 600,
        method: 'Telebirr',
        date: `${prevMonth}-10`,
        reviewerRole: 'Treasurer',
        status: 'Approved',
        recordedBy: 'Admin',
        createdAt: `${prevMonth}-10T00:00:00Z`,
      },
    ];
    const expenses: AdaExpense[] = [
      {
        id: 'e1',
        categoryId: 'cat_out_rent',
        categoryName: 'Office rent',
        amount: 800,
        method: 'Cash',
        date: `${curMonth}-06`,
        description: 'Rent',
        recordedBy: 'Admin',
        createdAt: `${curMonth}-06T00:00:00Z`,
      },
    ];

    const series = buildMonthlySeries(payments, expenses, 3);
    assert.equal(series.length, 3);
    const curPoint = series.find((p) => p.monthKey === curMonth)!;
    const prevPoint = series.find((p) => p.monthKey === prevMonth)!;
    assert.equal(curPoint.income, 2000);
    assert.equal(curPoint.monthlyDues, 500);
    assert.equal(curPoint.expenses, 800);
    assert.equal(prevPoint.income, 600);
    assert.equal(prevPoint.monthlyDues, 600);
    assert.equal(prevPoint.expenses, 0);
  });

  it('buildBarcodeBars produces deterministic non-overlapping vertical bar geometry', () => {
    const bars1 = buildBarcodeBars('ADA-0007');
    const bars2 = buildBarcodeBars('ADA-0007');
    assert.deepEqual(bars1, bars2);
    assert.ok(bars1.length > 10);
    for (let i = 1; i < bars1.length; i++) {
      assert.ok(bars1[i].x > bars1[i - 1].x, 'Bars advance monotonically along X');
      assert.ok(bars1[i].width >= 1);
    }
  });
});

describe('formatters: currency, dates, ID generators, CSV/JSON/Text downloads & image compression', () => {
  beforeEach(() => {
    clearDownloadedFiles();
  });

  it('formatCurrency, formatEtb, formatDate, todayIsoDate, currentMonthIso, monthLabel, calculateAgeFromDob, daysUntil', () => {
    assert.equal(formatCurrency(12500.5), 'ETB 12,500.50');
    assert.equal(formatCurrency(Number.NaN, 'USD'), 'USD 0.00');
    assert.equal(formatEtb(500), 'ETB 500.00');

    assert.equal(formatDate(undefined), '—');
    assert.equal(formatDate('invalid-string'), 'invalid-string');
    assert.ok(formatDate('2026-06-15').includes('2026'));

    assert.match(todayIsoDate(), /^\d{4}-\d{2}-\d{2}$/);
    assert.match(currentMonthIso(0), /^\d{4}-\d{2}$/);
    assert.ok(monthLabel('2026-06').includes('Jun'));

    assert.equal(calculateAgeFromDob(''), '');
    assert.ok((daysUntil(offsetDaysIso(10)) ?? 0) >= 9);
    assert.equal(daysUntil('bad'), null);
  });

  it('createId, nextSequentialCode, nextAdaMemberId, nextAvailableAdaMemberId & nextPaymentReference', () => {
    assert.match(createId('mem'), /^mem_/);
    assert.equal(nextSequentialCode('WB-', ['WB-0001', 'WB-0009', 'OTHER-50'], 4), 'WB-0010');
    assert.equal(nextAdaMemberId(['ADA-0001', 'ADA-0003']), 'ADA-0004');

    // nextAvailableAdaMemberId fills gaps left by deleted/inactive members and respects extraActiveCodes
    const nextCode = nextAvailableAdaMemberId(
      [
        {memberId: 'ADA-0001'},
        {memberId: 'ADA-0002', deletedAt: '2026-01-01T00:00:00Z'},
        {memberId: 'ADA-0003'},
      ],
      ['ADA-0002'] // Reserved on another offline device
    );
    assert.equal(nextCode, 'ADA-0004');

    const gapFill = nextAvailableAdaMemberId([
      {memberId: 'ADA-0001'},
      {memberId: 'ADA-0002', deletedAt: '2026-01-01T00:00:00Z'},
      {memberId: 'ADA-0003'},
    ]);
    assert.equal(gapFill, 'ADA-0002');

    const year = new Date().getFullYear();
    assert.equal(nextPaymentReference([`PAY-${year}-0007`]), `PAY-${year}-0008`);
  });

  it('compressImageToDataUrl compresses images (JPEG vs PNG transparency) and passes through non-images', async () => {
    const jpegFile = new File(['fake-jpg-bytes'], 'photo.jpg', {type: 'image/jpeg'});
    const resJpeg = await compressImageToDataUrl(jpegFile, 800, 0.8, false);
    assert.ok(resJpeg.dataUrl.startsWith('data:image/jpeg;base64,'));
    assert.ok(resJpeg.sizeBytes > 0);

    const pngFile = new File(['fake-png-bytes'], 'stamp.png', {type: 'image/png'});
    const resPng = await compressImageToDataUrl(pngFile, 800, 0.8, true);
    assert.ok(resPng.dataUrl.startsWith('data:image/png;base64,'));

    const textFile = new File(['hello-pdf'], 'doc.txt', {type: 'text/plain'});
    const resText = await compressImageToDataUrl(textFile);
    assert.ok(resText.dataUrl.startsWith('data:text/plain;base64,'));
  });

  it('parseCsvText, downloadCsv, downloadJson, downloadText & countBackupImages execute accurately', async () => {
    const parsed = parseCsvText('\uFEFFname,phone,note\r\n"Kebede, Tadesse",+251911,"Said ""OK"""\r\n');
    assert.deepEqual(parsed.headers, ['name', 'phone', 'note']);
    assert.deepEqual(parsed.rows, [['Kebede, Tadesse', '+251911', 'Said "OK"']]);
    assert.deepEqual(parseCsvText('   '), {headers: [], rows: []});

    downloadCsv('members.csv', ['Name', 'Notes'], [['Abebe', 'A, "B"']]);
    downloadJson('backup.json', {app: 'ADA-System', items: [1, 2, 3]});
    downloadText('summary.txt', 'Total Income: ETB 5,000.00');

    const files = getDownloadedFiles();
    assert.equal(files.length, 3);
    assert.equal(files[0].filename, 'members.csv');
    assert.ok((await files[0].text()).includes('"A, ""B"""'));
    assert.equal(files[1].filename, 'backup.json');
    assert.deepEqual(JSON.parse(await files[1].text()), {app: 'ADA-System', items: [1, 2, 3]});
    assert.equal(files[2].filename, 'summary.txt');
    assert.equal(await files[2].text(), 'Total Income: ETB 5,000.00');

    const imgCount = countBackupImages({
      settings: {
        logoDataUrl: 'data:image/png;base64,A',
        incomingCategories: [{attachmentDataUrl: 'data:image/png;base64,B'}],
      },
      members: [
        {
          photoDataUrl: 'data:image/jpeg;base64,C',
          spouse: {photoDataUrl: 'data:image/jpeg;base64,D'},
          children: [{photoDataUrl: 'data:image/jpeg;base64,E'}, {photoDataUrl: '   '}],
        },
      ],
      payments: [{proofImageDataUrl: 'data:image/jpeg;base64,F'}],
    });
    assert.equal(imgCount, 6);
  });
});
