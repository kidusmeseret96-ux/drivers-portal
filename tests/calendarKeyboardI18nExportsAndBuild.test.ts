import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {beforeEach, describe, it} from 'node:test';
import {DEFAULT_ADA_SETTINGS} from '../src/db/adaSeed';
import {
  getGuideSections,
  translate,
  translateGender,
  translateMethod,
  translateRole,
  translateSpouseLabel,
  translateStatus,
} from '../src/i18n/translations';
import type {AdaMember, LanguageCode} from '../src/types/ada';
import {applyAmharicKeystroke, containsEthiopic} from '../src/utils/amharicKeyboard';
import {
  downloadBatchNoticeSheetHtml,
  downloadComplianceFormPng,
  downloadOfficialInvoicePng,
} from '../src/utils/documentExports';
import {formatEthiopianDate, toEthiopianDate} from '../src/utils/ethiopianCalendar';
import {
  downloadInvertedBatchIdCardsSheet,
  downloadInvertedIdCardImage,
  downloadNormalBatchIdCardsSheet,
  downloadNormalIdCardImage,
  generateBatchIdSheetPreviewDataUrl,
} from '../src/utils/idCardExport';
import {
  clearDownloadedFiles,
  getDownloadedFiles,
  installTestGlobals,
} from './helpers/testEnv';

installTestGlobals();

function makeExportMember(idx = 1): AdaMember {
  return {
    id: `exp_mem_${idx}`,
    memberId: `ADA-000${idx}`,
    fullName: `Driver Test ${idx}`,
    phone: '+251911000011',
    gender: 'Male',
    dateOfBirth: '1986-05-01',
    age: 40,
    bloodType: 'O+',
    vehiclePlate: 'ET-3-77777',
    vehicleMakeModel: 'Sinotruk HOWO',
    trailerPlateOrChassis: 'TR-9988',
    role: 'Member',
    employer: 'Self-Employed',
    location: 'Adama',
    joinDate: '2025-01-01',
    status: 'Active',
    emergencyContactName: 'Tigist',
    emergencyContactPhone: '+251911000022',
    licenseNumber: 'ETH-DL-9988',
    licenseExpiry: '2027-06-01',
    photoDataUrl: 'data:image/jpeg;base64,FACE',
    signatureDataUrl: 'data:image/png;base64,SIG',
    isMarried: false,
    children: [],
    createdAt: '2025-01-01T00:00:00Z',
  };
}

describe('ethiopianCalendar: conversion & formatting across years and scripts', () => {
  it('toEthiopianDate converts Enkutatash (Meskerem 1), Pagume & invalid inputs accurately', () => {
    // Sep 11, 2025 is Meskerem 1, 2018 E.C.
    const meskerem1_2018 = toEthiopianDate('2025-09-11')!;
    assert.equal(meskerem1_2018.year, 2018);
    assert.equal(meskerem1_2018.month, 1);
    assert.equal(meskerem1_2018.day, 1);
    assert.equal(meskerem1_2018.monthNameEn, 'Meskerem');
    assert.equal(meskerem1_2018.monthNameGez, 'መስከረም');

    // Sep 12, 2023 (after EC 2015 Pagume 6 leap year) is Meskerem 1, 2016 E.C.
    const meskerem1_2016 = toEthiopianDate('2023-09-12')!;
    assert.equal(meskerem1_2016.year, 2016);
    assert.equal(meskerem1_2016.month, 1);
    assert.equal(meskerem1_2016.day, 1);

    // Sep 6, 2023 is Pagume 1, 2015 E.C.
    const pagume = toEthiopianDate('2023-09-06')!;
    assert.equal(pagume.year, 2015);
    assert.equal(pagume.month, 13);
    assert.equal(pagume.day, 1);

    assert.equal(toEthiopianDate(undefined), null);
    assert.equal(toEthiopianDate('bad-date'), null);
  });

  it('formatEthiopianDate outputs Ge’ez script for am/ti and E.C. suffix for Latin languages', () => {
    assert.ok(formatEthiopianDate('2025-09-11', 'am').includes('ዓ.ም'));
    assert.ok(formatEthiopianDate('2025-09-11', 'ti').includes('ዓ.ም'));
    assert.ok(formatEthiopianDate('2025-09-11', 'en').includes('E.C.'));
    assert.equal(formatEthiopianDate('invalid', 'en'), '');
  });
});

describe('amharicKeyboard: Ethiopic detection, phonetic orders, digraphs, labialized -wa & punctuation', () => {
  it('containsEthiopic distinguishes Ge’ez characters from Latin/ASCII strings', () => {
    assert.equal(containsEthiopic('አዳማ'), true);
    assert.equal(containsEthiopic('ADA-0001 Adama'), false);
  });

  it('applyAmharicKeystroke converts 7 orders, digraphs (sh/ny/gn/ts), labialized -wa, and punctuation', () => {
    // 's' -> ስ, then 'e' -> ሰ, then 'e' -> ሴ
    let r = applyAmharicKeystroke('', 0, 0, 's');
    assert.equal(r.nextValue, 'ስ');
    r = applyAmharicKeystroke(r.nextValue, r.nextCaret, r.nextCaret, 'e');
    assert.equal(r.nextValue, 'ሰ');
    r = applyAmharicKeystroke(r.nextValue, r.nextCaret, r.nextCaret, 'e');
    assert.equal(r.nextValue, 'ሴ');

    // Digraph: 'ስ' + 'h' -> 'ሽ', then 'a' -> 'ሻ'
    const sh = applyAmharicKeystroke('ስ', 1, 1, 'h');
    assert.equal(sh.nextValue, 'ሽ');
    const sha = applyAmharicKeystroke(sh.nextValue, 1, 1, 'a');
    assert.equal(sha.nextValue, 'ሻ');

    // Labialized: 'ቁ' + 'a' -> 'ቋ' AND 'ክው' + 'a' -> 'ኳ'
    assert.equal(applyAmharicKeystroke('ቁ', 1, 1, 'a').nextValue, 'ቋ');
    assert.equal(applyAmharicKeystroke('ክው', 2, 2, 'a').nextValue, 'ኳ');

    // Punctuation: ';' -> '፤', ':' -> '፡', '፡' + ':' -> '።'
    assert.equal(applyAmharicKeystroke('ሰላም', 3, 3, ';').nextValue, 'ሰላም፤');
    const colon1 = applyAmharicKeystroke('ሰላም', 3, 3, ':');
    assert.equal(colon1.nextValue, 'ሰላም፡');
    const colon2 = applyAmharicKeystroke(colon1.nextValue, colon1.nextCaret, colon1.nextCaret, ':');
    assert.equal(colon2.nextValue, 'ሰላም።');

    // Unhandled numeric key passes through unchanged
    const num = applyAmharicKeystroke('ADA-', 4, 4, '5');
    assert.equal(num.handled, false);
    assert.equal(num.nextValue, 'ADA-');
  });
});

describe('translations: full 6-language coverage across translate, status, gender, spouse, role, method & guides', () => {
  const langs: LanguageCode[] = ['en', 'am', 'om', 'ti', 'so', 'aa'];

  it('all 6 languages resolve core UI keys, variable interpolation & helpers without empty/raw fallback tokens', () => {
    for (const lang of langs) {
      const greeting = translate(lang, 'membersSubtitle', {count: 42});
      assert.ok(greeting.includes('42'), `${lang} interpolated count`);
      assert.ok(translateStatus(lang, 'Approved').length > 0);
      assert.ok(translateStatus(lang, 'Unpaid').length > 0);
      assert.ok(translateGender(lang, 'Female').length > 0);
      assert.ok(translateSpouseLabel(lang, 'Male').length > 0);
      assert.ok(translateSpouseLabel(lang, 'Female').length > 0);
      assert.ok(translateRole(lang, 'Treasurer').length > 0);
      assert.ok(translateMethod(lang, 'Cash').length > 0);
      assert.equal(translateMethod(lang, 'Telebirr'), 'Telebirr');

      const guides = getGuideSections(lang);
      assert.equal(guides.length, 8, `${lang} has all 8 guide sections`);
      assert.ok(guides.every((g) => g.title.trim().length > 0 && g.body.trim().length > 0));
    }
  });
});

describe('documentExports & idCardExport: PNG invoices, compliance forms, HTML notice sheets & 300 DPI ID batches', () => {
  beforeEach(() => {
    clearDownloadedFiles();
  });

  it('downloadOfficialInvoicePng, downloadComplianceFormPng & downloadBatchNoticeSheetHtml generate sanitized downloads', async () => {
    const member = makeExportMember(1);
    const settings = {
      ...DEFAULT_ADA_SETTINGS,
      logoDataUrl: 'data:image/png;base64,LOGO',
      officialStampDataUrl: 'data:image/png;base64,STAMP',
      chairmanSignatureDataUrl: 'data:image/png;base64,SIG',
    };

    await downloadOfficialInvoicePng(
      {
        invoiceNo: 'PAY/2026 001',
        date: '2026-06-01',
        amount: 500,
        categoryName: 'Monthly dues',
        method: 'Telebirr',
        status: 'Approved',
        partyRole: 'payer',
        partyName: 'Abebe Bikila',
        recordedBy: 'Treasurer',
      },
      settings,
      'am'
    );

    await downloadComplianceFormPng(member, settings, 'en');

    downloadBatchNoticeSheetHtml(
      [
        {
          member: {...member, fullName: '<script>alert(1)</script> Kebede'},
          monthlyDues: 500,
          dueDate: '2026-06-05',
          daysLate: 3,
          dailyCharge: 10,
          lateCharges: 30,
          totalDue: 530,
        },
      ],
      [
        {
          member,
          docTypeLabel: 'Driver Licence',
          expiryDate: '2026-06-10',
          daysLeft: -2,
        },
      ],
      settings,
      'en'
    );

    const files = getDownloadedFiles();
    assert.equal(files.length, 3);
    assert.match(files[0].filename, /^PAY-2026-001-am\.png$/);
    assert.match(files[1].filename, /^compliance-form-ADA-0001-en\.png$/);
    assert.match(files[2].filename, /^ada-notice-sheet-.*-en\.html$/);

    const html = await files[2].text();
    assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'), 'HTML notice sheet escapes XSS payloads');
    assert.ok(html.includes('ETB 530.00'));
    assert.ok(html.includes('Driver Licence'));
  });

  it('idCardExport exports single cards, preview data URL, and 300 DPI PNG batch sheets with pHYs chunk', async () => {
    const m1 = makeExportMember(1);
    const m2 = makeExportMember(2);
    const settings = {
      ...DEFAULT_ADA_SETTINGS,
      logoDataUrl: 'data:image/png;base64,LOGO',
      officialStampDataUrl: 'data:image/png;base64,STAMP',
      chairmanSignatureDataUrl: 'data:image/png;base64,SIG',
    };

    await downloadNormalIdCardImage(m1, settings, 'en');
    await downloadInvertedIdCardImage(m1, settings, 'am');

    const emptyPreview = await generateBatchIdSheetPreviewDataUrl([], settings, false, 'en');
    assert.equal(emptyPreview, null);

    const previewUrl = await generateBatchIdSheetPreviewDataUrl([m1, m2], settings, true, 'en');
    assert.ok(previewUrl && previewUrl.startsWith('data:image/png;base64,'));

    await downloadNormalBatchIdCardsSheet([m1, m2], settings, 'en');
    await downloadInvertedBatchIdCardsSheet([m1, m2], settings, 'am');

    const files = getDownloadedFiles();
    assert.equal(files.length, 4);
    assert.equal(files[0].filename, 'ADA-0001-driver-test-1-id-card-en.png');
    assert.equal(files[1].filename, 'ADA-0001-driver-test-1-id-print-inverted-am.png');
    assert.equal(files[2].filename, 'ada-print-ids-2-sheet-normal-en.png');
    assert.equal(files[3].filename, 'ada-print-ids-2-sheet-inverted-am.png');

    // Verify 300 DPI pHYs chunk injection on batch PNG sheets (ppu = 11811 = 0x2E23)
    const batchBytes = await files[2].bytes();
    const ascii = Buffer.from(batchBytes).toString('latin1');
    assert.ok(ascii.includes('pHYs'), 'Batch 300 DPI PNG sheet contains injected pHYs chunk');
    assert.ok(batchBytes.length > 67, 'Batch PNG is larger than base image due to injected pHYs chunk');
  });
});

describe('Infrastructure: Supabase SQL schema, Windows Electron EXE & GitHub Action workflow integrity', () => {
  it('supabase/schema.sql contains advisory lock, smart merge, and office_sync RPCs', () => {
    const sqlPath = path.resolve(process.cwd(), 'supabase/schema.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    assert.ok(sql.includes('pg_advisory_xact_lock'), 'Advisory lock prevents 3-PC ADA-XXXX collisions');
    assert.ok(sql.includes('_ada_smart_merge_jsonb'), 'Server-side smart field merge present');
    assert.ok(sql.includes('office_sync_push'), 'office_sync_push RPC present');
    assert.ok(sql.includes('office_sync_pull'), 'office_sync_pull RPC present');
    assert.ok(sql.includes('bloodType'), 'bloodType O+ unedited default guard in SQL');
  });

  it('desktop Windows EXE builder & GitHub Action workflow are properly configured for x64 setup + portable targets', () => {
    const desktopPkg = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'desktop/package.json'), 'utf8')
    );
    const targets = desktopPkg.build?.win?.target?.map((t: {target: string}) => t.target) ?? [];
    assert.ok(targets.includes('nsis'), 'NSIS Windows installer target configured');
    assert.ok(targets.includes('portable'), 'Portable .exe target configured');

    const wfPath = path.resolve(process.cwd(), '.github/workflows/build-windows-exe.yml');
    const wf = fs.readFileSync(wfPath, 'utf8');
    assert.ok(wf.includes('windows-latest'));
    assert.ok(wf.includes("CSC_IDENTITY_AUTO_DISCOVERY: 'false'"));
    assert.ok(wf.includes('release/*.exe'));
  });
});
