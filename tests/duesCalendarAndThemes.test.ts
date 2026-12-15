import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {describe, it} from 'node:test';
import {
  ALL_HOLIDAY_THEMES,
  getThemeBannerMeta,
  resolveHolidayTheme,
} from '../src/components/HolidayThemeSystem';
import {
  buildGoogleFontsUrl,
  getSavedHolidayTheme,
  getSavedThemeAnimationsPaused,
  saveHolidayThemeToStorage,
  saveThemeAnimationsPaused,
  THEME_ARTWORK,
  THEME_DEFINITIONS,
} from '../src/themes/themes';
import {DEFAULT_ADA_SETTINGS} from '../src/db/adaSeed';
import type {AdaMember, AdaPayment, AdaSettings} from '../src/types/ada';
import {
  addMonthsIso,
  buildMemberYearCalendarCells,
  calculateOverdueAccounts,
  enumerateMonthsRange,
  formatEthiopianMonthSubLabel,
  formatMonthKeyShort,
  getMemberCoverageSummary,
  getMonthsDifference,
  getPaymentCoveredMonths,
  isMonthlyDuesPayment,
  normalizeMonthKey,
} from '../src/utils/adaCalculations';
import {mergeRecordFields, stampRecordFieldTimestamps} from '../src/utils/syncMerge';
import {installTestGlobals} from './helpers/testEnv';

installTestGlobals();

function makeMember(overrides: Partial<AdaMember> = {}): AdaMember {
  return {
    id: 'mem_cal_1',
    memberId: 'ADA-0101',
    fullName: 'Tadesse Bekele',
    phone: '+251911555101',
    gender: 'Male',
    dateOfBirth: '1987-05-12',
    age: 39,
    bloodType: 'A+',
    vehiclePlate: 'ET-3-77881',
    role: 'Member',
    employer: 'Self',
    location: 'Adama',
    joinDate: '2026-01-05',
    status: 'Active',
    emergencyContactName: 'Sara Tadesse',
    emergencyContactPhone: '+251911555102',
    licenseNumber: 'DL-77881',
    licenseExpiry: '2028-01-01',
    isMarried: false,
    children: [],
    createdAt: '2026-01-05T08:00:00.000Z',
    ...overrides,
  };
}

function makeDuesPayment(overrides: Partial<AdaPayment> = {}): AdaPayment {
  return {
    id: 'pay_cal_1',
    reference: 'PAY-2026-0001',
    memberId: 'mem_cal_1',
    categoryId: 'cat_in_monthly',
    categoryName: 'Monthly Dues',
    amount: 500,
    date: '2026-05-03',
    method: 'CBE Birr',
    reviewerRole: 'Accountant',
    status: 'Approved',
    recordedBy: 'Office',
    createdAt: '2026-05-03T10:00:00.000Z',
    ...overrides,
  };
}

function makeSettings(overrides: Partial<AdaSettings> = {}): AdaSettings {
  return {
    ...DEFAULT_ADA_SETTINGS,
    monthlyDueAmount: 500,
    monthlyDueDay: 10,
    dailyLateCharge: 50,
    ...overrides,
  };
}

describe('Per-Member Monthly Dues Calendar & Advance Protection', () => {
  it('normalizes, increments, enumerates, and formats month keys cleanly', () => {
    assert.equal(normalizeMonthKey('2026-06'), '2026-06');
    assert.equal(normalizeMonthKey('2026-06-19'), '2026-06');
    assert.equal(normalizeMonthKey('2026-13'), null);
    assert.equal(addMonthsIso('2026-11', 3), '2027-02');
    assert.equal(addMonthsIso('2026-02', -3), '2025-11');
    assert.equal(getMonthsDifference('2026-02', '2026-06'), 4);
    assert.deepEqual(enumerateMonthsRange('2026-11', '2027-02'), [
      '2026-11',
      '2026-12',
      '2027-01',
      '2027-02',
    ]);
    assert.match(formatMonthKeyShort('2026-05'), /May\s+2026/);
    assert.ok(formatEthiopianMonthSubLabel('2026-05', 'en').length > 0);
    assert.ok(formatEthiopianMonthSubLabel('2026-05', 'am').length > 0);
  });

  it('deduplicates and sorts coveredMonths and preserves legacy single-month fallback', () => {
    const explicit = makeDuesPayment({
      coveredMonths: ['2026-08', '2026-06-02', '2026-08', '2026-07', 'bad'],
    });
    assert.deepEqual(getPaymentCoveredMonths(explicit), ['2026-06', '2026-07', '2026-08']);
    assert.equal(isMonthlyDuesPayment(explicit), true);

    const legacy = makeDuesPayment({
      date: '2026-04-12',
      coveredMonths: undefined,
    });
    assert.deepEqual(getPaymentCoveredMonths(legacy), ['2026-04']);
  });

  it('protects advance-paid members from single-month due-soon warnings until their own individual time is up', () => {
    const settings = makeSettings({monthlyDueDay: 10});
    const advanceMember = makeMember({id: 'mem_adv', memberId: 'ADA-0102', fullName: 'Dawit Advance'});
    const singleMonthMember = makeMember({id: 'mem_single', memberId: 'ADA-0103', fullName: 'Hanna Single'});

    // Paid May + 4 advance months (May through September 2026)
    const advancePayment = makeDuesPayment({
      id: 'pay_adv',
      memberId: 'mem_adv',
      amount: 2500,
      date: '2026-05-02',
      coveredMonths: ['2026-05', '2026-06', '2026-07', '2026-08', '2026-09'],
    });

    // Single-month payer paid May 2026 ONLY
    const singlePayment = makeDuesPayment({
      id: 'pay_single',
      memberId: 'mem_single',
      amount: 500,
      date: '2026-05-02',
      coveredMonths: ['2026-05'],
    });

    // Evaluate on June 4, 2026 (6 days before monthlyDueDay=10 -> inside 10-day warning window for May-only payer!)
    // Actually for May-only payer evaluated in LATE May (e.g., May 31 -> 10 days before 2026-06-10):
    const lateMay = new Date(2026, 4, 31, 12, 0, 0); // May 31, 2026

    const advAtLateMay = getMemberCoverageSummary(advanceMember, [advancePayment], settings, lateMay);
    const singleAtLateMay = getMemberCoverageSummary(singleMonthMember, [singlePayment], settings, lateMay);

    assert.equal(advAtLateMay.standingState, 'advance_protected');
    assert.equal(advAtLateMay.advanceMonthsRemaining, 4); // Jun, Jul, Aug, Sep
    assert.equal(advAtLateMay.paidThroughMonth, '2026-09');
    assert.equal(advAtLateMay.nextDueMonth, '2026-10');
    assert.equal(advAtLateMay.nextDueDateStr, '2026-10-10');
    assert.equal(advAtLateMay.isDueSoonWarning, false, 'Advance payer must NOT receive due-soon warning in May');
    assert.equal(advAtLateMay.isOverdueNow, false);

    assert.equal(singleAtLateMay.standingState, 'due_soon_warning');
    assert.equal(singleAtLateMay.advanceMonthsRemaining, 0);
    assert.equal(singleAtLateMay.nextDueMonth, '2026-06');
    assert.equal(singleAtLateMay.daysUntilNextDue, 10);
    assert.equal(singleAtLateMay.isDueSoonWarning, true, 'Single-month payer within 10 days of June 10 receives warning');

    // Now fast-forward to October 2, 2026: Dawit's own individual paid-through month (Sept) has 0 advance months left
    // and October 10 is 8 days away -> NOW Dawit's individual warning activates!
    const earlyOct = new Date(2026, 9, 2, 12, 0, 0); // Oct 2, 2026
    const advPayThruOct = makeDuesPayment({
      ...advancePayment,
      coveredMonths: ['2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10'],
    });
    const advFinalStretch = getMemberCoverageSummary(advanceMember, [advPayThruOct], settings, earlyOct);
    // Actually when Sept ends and Oct is paid through Oct, Nov 10 is 39 days away; check Oct 31 when Nov 10 is 10 days away!
    assert.equal(advFinalStretch.isDueSoonWarning, false);

    const lateOct = new Date(2026, 9, 31, 12, 0, 0); // Oct 31, 2026 (10 days before 2026-11-10)
    const advWhenTimeIsUp = getMemberCoverageSummary(advanceMember, [advPayThruOct], settings, lateOct);
    assert.equal(advWhenTimeIsUp.advanceMonthsRemaining, 0);
    assert.equal(advWhenTimeIsUp.nextDueDateStr, '2026-11-10');
    assert.equal(advWhenTimeIsUp.daysUntilNextDue, 10);
    assert.equal(advWhenTimeIsUp.isDueSoonWarning, true);
    assert.equal(advWhenTimeIsUp.standingState, 'due_soon_warning');
  });

  it('supports attaching payments to past missed months without falsely marking unpaid current month paid', () => {
    const settings = makeSettings({monthlyDueDay: 10});
    const member = makeMember({joinDate: '2026-01-10'});
    const now = new Date(2026, 4, 18, 12, 0, 0); // May 18, 2026 (current month = 2026-05, past due)

    const beforeCatchup = getMemberCoverageSummary(member, [], settings, now);
    assert.deepEqual(beforeCatchup.missedPastMonths, ['2026-01', '2026-02', '2026-03', '2026-04']);
    assert.equal(beforeCatchup.isOverdueNow, true);
    assert.equal(beforeCatchup.daysLate, 8);

    // Pay past catch-up for Feb & Mar ONLY
    const catchupPayment = makeDuesPayment({
      id: 'pay_past',
      amount: 1000,
      date: '2026-05-18',
      coveredMonths: ['2026-02', '2026-03'],
    });

    const afterCatchup = getMemberCoverageSummary(member, [catchupPayment], settings, now);
    assert.deepEqual(afterCatchup.approvedMonths, ['2026-02', '2026-03']);
    assert.deepEqual(afterCatchup.missedPastMonths, ['2026-01', '2026-04']);
    assert.equal(afterCatchup.currentMonthCovered, false);
    assert.equal(afterCatchup.isOverdueNow, true);

    // Now pay remaining missed (Jan, Apr) + May + 2 advance months (Jun, Jul)
    const fullPayment = makeDuesPayment({
      id: 'pay_full',
      amount: 2500,
      date: '2026-05-18',
      coveredMonths: ['2026-01', '2026-04', '2026-05', '2026-06', '2026-07'],
    });

    const fullSummary = getMemberCoverageSummary(member, [catchupPayment, fullPayment], settings, now);
    assert.deepEqual(fullSummary.missedPastMonths, []);
    assert.equal(fullSummary.currentMonthCovered, true);
    assert.equal(fullSummary.advanceMonthsRemaining, 2);
    assert.equal(fullSummary.paidThroughMonth, '2026-07');
    assert.equal(fullSummary.standingState, 'advance_protected');
    assert.equal(fullSummary.isOverdueNow, false);
  });

  it('tracks pending payments cleanly without granting approved coverage until approved', () => {
    const settings = makeSettings({monthlyDueDay: 10});
    const member = makeMember({joinDate: '2026-04-01'});
    const now = new Date(2026, 4, 6, 12, 0, 0); // May 6, 2026 (before May 10 due day)

    const pendingPay = makeDuesPayment({
      status: 'Pending',
      coveredMonths: ['2026-05', '2026-06'],
    });

    const summary = getMemberCoverageSummary(member, [pendingPay], settings, now);
    assert.equal(summary.currentMonthCovered, false);
    assert.equal(summary.currentMonthPending, true);
    assert.deepEqual(summary.pendingMonths, ['2026-05', '2026-06']);
    assert.equal(summary.standingState, 'pending_review');
  });

  it('calculateOverdueAccounts aggregates advanceCoveredCount, dueSoonMembers, and missedPastCount accurately', () => {
    const settings = makeSettings({monthlyDueDay: 10, monthlyDueAmount: 500, dailyLateCharge: 25});
    const mAdv = makeMember({id: 'm_adv', memberId: 'ADA-1', joinDate: '2026-01-01'});
    const mWarn = makeMember({id: 'm_warn', memberId: 'ADA-2', joinDate: '2026-01-01'});
    const mLate = makeMember({id: 'm_late', memberId: 'ADA-3', joinDate: '2026-01-01'});

    const payments: AdaPayment[] = [
      makeDuesPayment({
        id: 'p1',
        memberId: 'm_adv',
        coveredMonths: ['2026-05', '2026-06', '2026-07'],
      }),
      makeDuesPayment({
        id: 'p2',
        memberId: 'm_warn',
        coveredMonths: ['2026-05'],
      }),
      // m_late has paid Jan only -> missed Feb, Mar, Apr (3 past missed months) + May
      makeDuesPayment({
        id: 'p3',
        memberId: 'm_late',
        coveredMonths: ['2026-01'],
      }),
    ];

    // Evaluate May 31 -> 21 days late for May unpaid (m_late), 10 days until June 10 for May-only payer (m_warn)
    const evalDate = new Date(2026, 4, 31, 10, 0, 0);
    const res = calculateOverdueAccounts([mAdv, mWarn, mLate], payments, settings, evalDate);

    assert.equal(res.advanceCoveredCount, 1);
    assert.equal(res.dueSoonMembers.length, 1);
    assert.equal(res.dueSoonMembers[0].memberId, 'm_warn');
    assert.equal(res.rows.length, 1);
    assert.equal(res.rows[0].member.id, 'm_late');
    assert.equal(res.rows[0].daysLate, 21);
    assert.equal(res.rows[0].lateCharges, 21 * 25);
    assert.equal(res.rows[0].totalDue, 500 + 21 * 25);
    assert.equal(res.rows[0].missedPastCount, 3);
  });

  it('buildMemberYearCalendarCells renders all 12 calendar cells with accurate status classification', () => {
    const settings = makeSettings({monthlyDueDay: 10});
    const member = makeMember({joinDate: '2026-03-01'});
    const now = new Date(2026, 5, 15, 12, 0, 0); // June 15, 2026 (past due day 10)

    const payments: AdaPayment[] = [
      makeDuesPayment({
        id: 'p_mar_jun_jul',
        coveredMonths: ['2026-03', '2026-06', '2026-07'],
        status: 'Approved',
      }),
      makeDuesPayment({
        id: 'p_may_pending',
        coveredMonths: ['2026-05'],
        status: 'Pending',
      }),
    ];

    const cells = buildMemberYearCalendarCells(member, payments, settings, 2026, now);
    assert.equal(cells.length, 12);
    assert.equal(cells[0].status, 'before_join'); // Jan
    assert.equal(cells[1].status, 'before_join'); // Feb
    assert.equal(cells[2].status, 'paid_past'); // Mar
    assert.equal(cells[3].status, 'missed_past'); // Apr
    assert.equal(cells[4].status, 'pending'); // May
    assert.equal(cells[5].status, 'paid_current'); // Jun
    assert.equal(cells[5].isCurrentMonth, true);
    assert.equal(cells[5].payments.length, 1);
    assert.equal(cells[6].status, 'advance_paid'); // Jul
    assert.equal(cells[7].status, 'future_unpaid'); // Aug
  });
});

describe('Holiday & Sacred Themes + Multi-PC Sync + Parity', () => {
  it('resolveHolidayTheme selects all 9 Ethiopian & festive themes and handles defaults safely', () => {
    assert.equal(resolveHolidayTheme('christmas', 'none'), 'christmas');
    assert.equal(resolveHolidayTheme('resurrection', 'christmas'), 'resurrection');
    assert.equal(resolveHolidayTheme('none', 'christmas'), 'christmas');
    assert.equal(resolveHolidayTheme(undefined, undefined), 'none');
    assert.equal(ALL_HOLIDAY_THEMES.length, 10);
    for (const theme of ALL_HOLIDAY_THEMES) {
      assert.equal(resolveHolidayTheme(theme, 'none'), theme);
      if (theme !== 'none') {
        const en = getThemeBannerMeta(theme, 'overview', 'en');
        const am = getThemeBannerMeta(theme, 'overview', 'am');
        const om = getThemeBannerMeta(theme, 'overview', 'om');
        assert.ok(en.bannerTitle.length > 0 && en.gradientClass.length > 0);
        assert.ok(am.bannerTitle.length > 0 && am.bannerTitle !== en.bannerTitle);
        assert.ok(om.bannerTitle.length > 0 && om.bannerTitle !== en.bannerTitle);
      }
    }
  });

  it('preserves coveredMonths arrays and holidayTheme setting across multi-PC CRDT field merge', () => {
    const basePay = stampRecordFieldTimestamps(
      makeDuesPayment({
        id: 'pay_sync_1',
        coveredMonths: ['2026-05'],
        note: 'Initial note',
      }),
      undefined,
      '2026-05-01T08:00:00.000Z'
    );

    const pcA = stampRecordFieldTimestamps(
      {...basePay, coveredMonths: ['2026-05', '2026-06', '2026-07'], amount: 1500},
      basePay,
      '2026-05-01T09:00:00.000Z'
    );
    const pcB = stampRecordFieldTimestamps(
      {...basePay, note: 'Verified bank slip #442'},
      basePay,
      '2026-05-01T09:05:00.000Z'
    );

    const mergedPay = mergeRecordFields(pcA, pcB);
    assert.deepEqual(mergedPay.coveredMonths, ['2026-05', '2026-06', '2026-07']);
    assert.equal(mergedPay.amount, 1500);
    assert.equal(mergedPay.note, 'Verified bank slip #442');

    const baseSettings: AdaSettings = stampRecordFieldTimestamps(
      {...DEFAULT_ADA_SETTINGS, holidayTheme: 'none'},
      undefined,
      '2026-05-01T08:00:00.000Z'
    );
    const settingsPcA: AdaSettings = stampRecordFieldTimestamps(
      {...baseSettings, holidayTheme: 'christmas'},
      baseSettings,
      '2026-05-01T10:00:00.000Z'
    );
    const settingsPcB: AdaSettings = stampRecordFieldTimestamps(
      {...baseSettings, monthlyDueAmount: 650},
      baseSettings,
      '2026-05-01T10:05:00.000Z'
    );

    const mergedSettings = mergeRecordFields(settingsPcA, settingsPcB);
    assert.equal(mergedSettings.holidayTheme, 'christmas');
    assert.equal(mergedSettings.monthlyDueAmount, 650);
  });

  it('ships all theme artwork assets and portal SQL RPC support in both main app and cloudflare-portal', () => {
    const root = process.cwd();
    const themeFiles = [
      'christmas_hero.jpg',
      'christmas_emblem.jpg',
      'resurrection_calvary.jpg',
      'resurrection_supper.jpg',
      'enkutatash_hero.jpg',
      'irreecha_hero.jpg',
      'meskel_hero.jpg',
      'timket_hero.jpg',
      'genna_hero.jpg',
      'eid_hero.jpg',
      'adwa_hero.jpg',
    ];

    for (const file of themeFiles) {
      const mainAsset = path.join(root, 'public', 'themes', file);
      const portalAsset = path.join(root, 'cloudflare-portal', 'public', 'themes', file);
      assert.equal(fs.existsSync(mainAsset), true, `Missing main theme asset: ${file}`);
      assert.equal(fs.existsSync(portalAsset), true, `Missing portal theme asset: ${file}`);
      assert.ok(fs.statSync(mainAsset).size > 10_000, `Main theme asset looks empty: ${file}`);
      assert.ok(fs.statSync(portalAsset).size > 10_000, `Portal theme asset looks empty: ${file}`);
    }

    const jpgThemes = [
      'christmas',
      'resurrection',
      'enkutatash',
      'irreecha',
      'meskel',
      'timket',
      'genna',
      'eid',
      'adwa',
    ] as const;
    for (const id of jpgThemes) {
      const heroPath = THEME_ARTWORK[id].heroImage;
      assert.ok(heroPath && heroPath.startsWith('/themes/'), `Missing heroImage path for ${id}`);
      const rel = heroPath.replace(/^\/+/, '');
      assert.equal(fs.existsSync(path.join(root, 'public', rel)), true, `Missing public/${rel}`);
      assert.equal(
        fs.existsSync(path.join(root, 'cloudflare-portal', 'public', rel)),
        true,
        `Missing cloudflare-portal/public/${rel}`
      );
    }

    assert.equal(
      fs.existsSync(path.join(root, 'src', 'components', 'MemberDuesCalendar.tsx')),
      true
    );
    assert.equal(
      fs.existsSync(path.join(root, 'cloudflare-portal', 'src', 'components', 'MemberDuesCalendar.tsx')),
      true
    );
    assert.equal(
      fs.existsSync(path.join(root, 'src', 'components', 'HolidayThemeSystem.tsx')),
      true
    );
    assert.equal(
      fs.existsSync(path.join(root, 'cloudflare-portal', 'src', 'components', 'HolidayThemeSystem.tsx')),
      true
    );
    for (const rel of [
      path.join('themes', 'themes.ts'),
      path.join('themes', 'themes.css'),
      path.join('components', 'ThemeAtmosphere.tsx'),
      path.join('components', 'HolidayThemeSystem.tsx'),
    ]) {
      assert.equal(
        fs.existsSync(path.join(root, 'src', rel)),
        true,
        `Missing main theme module: ${rel}`
      );
      assert.equal(
        fs.existsSync(path.join(root, 'cloudflare-portal', 'src', rel)),
        true,
        `Missing portal theme module: ${rel}`
      );
    }

    const schemaSql = fs.readFileSync(path.join(root, 'supabase', 'schema.sql'), 'utf8');
    assert.match(schemaSql, /portal_public_branding/i);
    assert.match(schemaSql, /'holidayTheme'/);
  });

  it('defines complete CSS variable tokens, Latin+Ethiopic fonts, and localStorage persistence for all 10 themes', () => {
    const requiredTokens = [
      '--bg-main',
      '--bg-card',
      '--bg-infobox',
      '--card-top-accent',
      '--bg-sidebar',
      '--bg-header',
      '--text-primary',
      '--text-muted',
      '--canvas-text',
      '--canvas-muted',
      '--accent-primary',
      '--accent-secondary',
      '--font-heading',
      '--font-body',
      '--font-ethiopic',
      '--card-border',
    ] as const;

    const expectedFontPairings = {
      none: {heading: 'Inter', ethiopic: 'Noto Sans Ethiopic'},
      christmas: {heading: 'Playfair Display', ethiopic: 'Noto Serif Ethiopic'},
      resurrection: {heading: 'Cormorant Garamond', ethiopic: 'Noto Serif Ethiopic'},
      enkutatash: {heading: 'Plus Jakarta Sans', ethiopic: 'Noto Sans Ethiopic'},
      irreecha: {heading: 'Montserrat', ethiopic: 'Noto Sans Ethiopic'},
      meskel: {heading: 'Lora', ethiopic: 'Noto Serif Ethiopic'},
      timket: {heading: 'Cinzel', ethiopic: 'Noto Serif Ethiopic'},
      genna: {heading: 'Crimson Pro', ethiopic: 'Noto Serif Ethiopic'},
      eid: {heading: 'Playfair Display', ethiopic: 'Noto Sans Ethiopic'},
      adwa: {heading: 'Oswald', ethiopic: 'Noto Serif Ethiopic'},
    } as const;

    for (const id of ALL_HOLIDAY_THEMES) {
      const def = THEME_DEFINITIONS[id];
      assert.ok(def, `Missing definition for theme ${id}`);
      assert.equal(def.previewSwatches.length, 4, `${id} should define 4 preview swatches`);
      for (const token of requiredTokens) {
        assert.ok(def.tokens[token]?.trim().length > 0, `Missing ${token} on ${id}`);
      }
      if (id !== 'none') {
        const paleBgs = new Set(['#FAF8F5', '#FEFCE8', '#F0FDFA', '#F0F9FF', '#FAF7F2', '#FDF8F0', '#F8FAFC']);
        assert.equal(
          paleBgs.has(def.tokens['--bg-main'].toUpperCase()),
          false,
          `${id} should use a rich cultural background instead of plain white`
        );
      }
      assert.equal(def.fonts.headingLabel, expectedFontPairings[id].heading);
      assert.equal(def.fonts.ethiopicLabel, expectedFontPairings[id].ethiopic);

      const url = buildGoogleFontsUrl(id);
      assert.match(url, /^https:\/\/fonts\.googleapis\.com\/css2\?/);
      assert.ok(
        url.includes(encodeURIComponent(def.fonts.headingLabel).replace(/%20/g, '+')),
        `Font URL missing heading font for ${id}`
      );
      assert.ok(
        url.includes(def.fonts.ethiopicLabel.replace(/ /g, '+')),
        `Font URL missing Ethiopic font for ${id}`
      );
    }

    window.localStorage.clear();
    try {
      for (const id of ALL_HOLIDAY_THEMES) {
        saveHolidayThemeToStorage(id);
        assert.equal(getSavedHolidayTheme(), id);
      }
      saveThemeAnimationsPaused(true);
      assert.equal(getSavedThemeAnimationsPaused(), true);
      saveThemeAnimationsPaused(false);
      assert.equal(getSavedThemeAnimationsPaused(), false);
    } finally {
      window.localStorage.clear();
    }
  });
});
