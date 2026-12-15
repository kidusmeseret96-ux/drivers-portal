import type {AdaExpense, AdaMember, AdaPayment, AdaSettings, LanguageCode} from '../types/ada';
import {toEthiopianDate} from './ethiopianCalendar';
import {currentMonthIso, daysUntil, formatCurrency, formatDate} from './formatters';

export const DUE_SOON_WARNING_DAYS = 10;

const MONTH_KEY_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export function calculateAgeFromDob(dob: string): number | '' {
  if (!dob) return '';
  const birth = new Date(`${dob}T00:00:00`);
  if (Number.isNaN(birth.getTime())) return '';
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age >= 0 ? age : '';
}

export function isMonthlyDuesPayment(payment: AdaPayment): boolean {
  return (
    payment.categoryId === 'cat_in_monthly' ||
    payment.categoryName.trim().toLowerCase() === 'monthly dues'
  );
}

export function normalizeMonthKey(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().slice(0, 7);
  return MONTH_KEY_RE.test(trimmed) ? trimmed : null;
}

export function addMonthsIso(monthKey: string, delta: number): string {
  const norm = normalizeMonthKey(monthKey);
  if (!norm) return currentMonthIso();
  const [y, m] = norm.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function monthKeyFromDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function getMonthsDifference(fromMonth: string, toMonth: string): number {
  const a = normalizeMonthKey(fromMonth);
  const b = normalizeMonthKey(toMonth);
  if (!a || !b) return 0;
  const [ay, am] = a.split('-').map(Number);
  const [by, bm] = b.split('-').map(Number);
  return (by - ay) * 12 + (bm - am);
}

export function enumerateMonthsRange(startMonth: string, endMonth: string): string[] {
  const s = normalizeMonthKey(startMonth);
  const e = normalizeMonthKey(endMonth);
  if (!s || !e || s > e) return [];
  const diff = Math.min(240, getMonthsDifference(s, e));
  const out: string[] = [];
  for (let i = 0; i <= diff; i++) {
    out.push(addMonthsIso(s, i));
  }
  return out;
}

export function formatMonthKeyShort(monthKey: string): string {
  const norm = normalizeMonthKey(monthKey);
  if (!norm) return monthKey;
  const [y, m] = norm.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
  });
}

export function formatMonthShortName(monthKey: string): string {
  const norm = normalizeMonthKey(monthKey);
  if (!norm) return monthKey;
  const [y, m] = norm.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', {month: 'short'});
}

export function formatEthiopianMonthSubLabel(monthKey: string, lang: LanguageCode): string {
  const norm = normalizeMonthKey(monthKey);
  if (!norm) return '';
  const ec = toEthiopianDate(`${norm}-15`);
  if (!ec) return '';
  if (lang === 'am' || lang === 'ti') {
    return `${ec.monthNameGez} ${ec.year}`;
  }
  return `${ec.monthNameEn} ${ec.year}`;
}

export function getPaymentCoveredMonths(payment: AdaPayment): string[] {
  if (Array.isArray(payment.coveredMonths) && payment.coveredMonths.length > 0) {
    const uniq = new Set<string>();
    for (const raw of payment.coveredMonths) {
      const norm = normalizeMonthKey(raw);
      if (norm) uniq.add(norm);
    }
    return Array.from(uniq).sort();
  }
  if (isMonthlyDuesPayment(payment)) {
    const fallback = normalizeMonthKey(payment.date);
    return fallback ? [fallback] : [];
  }
  return [];
}

export type MemberStandingState =
  | 'advance_protected'
  | 'paid_current'
  | 'due_soon_warning'
  | 'due_this_month'
  | 'pending_review'
  | 'overdue';

export interface MemberCoverageSummary {
  memberId: string;
  joinMonth: string;
  currentMonth: string;
  currentMonthCovered: boolean;
  currentMonthPending: boolean;
  approvedMonths: string[];
  pendingMonths: string[];
  missedPastMonths: string[];
  paidThroughMonth: string | null;
  advanceMonthsRemaining: number;
  nextDueMonth: string;
  nextDueDateStr: string;
  daysUntilNextDue: number;
  daysLate: number;
  isOverdueNow: boolean;
  isDueSoonWarning: boolean;
  standingState: MemberStandingState;
  paymentsByMonth: Record<string, AdaPayment[]>;
}

function diffDaysLocal(fromDate: Date, toIsoDate: string): number {
  const [y, m, d] = toIsoDate.split('-').map(Number);
  const start = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  const target = new Date(y, m - 1, d);
  return Math.round((target.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
}

export function getMemberCoverageSummary(
  member: AdaMember,
  payments: AdaPayment[],
  settings: AdaSettings,
  nowOverride?: Date
): MemberCoverageSummary {
  const now = nowOverride ? new Date(nowOverride) : new Date();
  const currentMonth = monthKeyFromDate(now);
  const todayDay = now.getDate();
  const dueDay = Math.max(1, Math.min(28, settings.monthlyDueDay));
  const dueDayStr = String(dueDay).padStart(2, '0');

  const joinNorm = normalizeMonthKey(member.joinDate) ?? normalizeMonthKey(member.createdAt) ?? currentMonth;
  const joinMonth = joinNorm > currentMonth ? currentMonth : joinNorm;

  const approvedSet = new Set<string>();
  const pendingSet = new Set<string>();
  const paymentsByMonth: Record<string, AdaPayment[]> = {};

  for (const p of payments) {
    if (p.memberId !== member.id) continue;
    if (!isMonthlyDuesPayment(p) && (!Array.isArray(p.coveredMonths) || p.coveredMonths.length === 0)) {
      continue;
    }
    const months = getPaymentCoveredMonths(p);
    if (months.length === 0) continue;

    for (const mk of months) {
      if (!paymentsByMonth[mk]) paymentsByMonth[mk] = [];
      paymentsByMonth[mk].push(p);
      if (p.status === 'Approved') approvedSet.add(mk);
      else if (p.status === 'Pending') pendingSet.add(mk);
    }
  }

  for (const mk of Object.keys(paymentsByMonth)) {
    paymentsByMonth[mk].sort((a, b) => b.date.localeCompare(a.date));
  }

  const approvedMonths = Array.from(approvedSet).sort();
  const pendingMonths = Array.from(pendingSet).filter((m) => !approvedSet.has(m)).sort();

  const currentMonthCovered = approvedSet.has(currentMonth);
  const currentMonthPending = !currentMonthCovered && pendingSet.has(currentMonth);

  // Determine uninterrupted advance coverage starting from currentMonth
  let paidThroughMonth: string | null = null;
  let advanceMonthsRemaining = 0;

  if (currentMonthCovered) {
    let cursor = currentMonth;
    while (approvedSet.has(addMonthsIso(cursor, 1))) {
      cursor = addMonthsIso(cursor, 1);
      advanceMonthsRemaining++;
    }
    paidThroughMonth = cursor;
  } else if (approvedMonths.length > 0) {
    paidThroughMonth = approvedMonths[approvedMonths.length - 1];
  }

  // Next due month and personal countdown
  const nextDueMonth = currentMonthCovered
    ? addMonthsIso(paidThroughMonth ?? currentMonth, 1)
    : currentMonth;
  const nextDueDateStr = `${nextDueMonth}-${dueDayStr}`;
  const daysUntilNextDue = diffDaysLocal(now, nextDueDateStr);

  const isOverdueNow = !currentMonthCovered && todayDay > dueDay;
  const daysLate = isOverdueNow ? todayDay - dueDay : 0;

  // CRITICAL BUSINESS RULE:
  // Advance-paid members (advanceMonthsRemaining > 0) do NOT get close-to-due warnings when
  // single-month payers approach next month's deadline. A member ONLY receives a due-soon
  // warning when their own individual paid-through period is in its final stretch (<= 10 days before their personal nextDueDateStr).
  const isDueSoonWarning =
    currentMonthCovered &&
    advanceMonthsRemaining === 0 &&
    daysUntilNextDue >= 0 &&
    daysUntilNextDue <= DUE_SOON_WARNING_DAYS;

  // Missed past months from joinMonth up to the month before currentMonth
  const missedPastMonths: string[] = [];
  if (joinMonth < currentMonth) {
    const prevMonth = addMonthsIso(currentMonth, -1);
    for (const mk of enumerateMonthsRange(joinMonth, prevMonth)) {
      if (!approvedSet.has(mk) && !pendingSet.has(mk)) {
        missedPastMonths.push(mk);
      }
    }
  }

  let standingState: MemberStandingState;
  if (isOverdueNow) {
    standingState = 'overdue';
  } else if (currentMonthPending) {
    standingState = 'pending_review';
  } else if (!currentMonthCovered) {
    standingState = 'due_this_month';
  } else if (advanceMonthsRemaining > 0) {
    standingState = 'advance_protected';
  } else if (isDueSoonWarning) {
    standingState = 'due_soon_warning';
  } else {
    standingState = 'paid_current';
  }

  return {
    memberId: member.id,
    joinMonth,
    currentMonth,
    currentMonthCovered,
    currentMonthPending,
    approvedMonths,
    pendingMonths,
    missedPastMonths,
    paidThroughMonth,
    advanceMonthsRemaining,
    nextDueMonth,
    nextDueDateStr,
    daysUntilNextDue,
    daysLate,
    isOverdueNow,
    isDueSoonWarning,
    standingState,
    paymentsByMonth,
  };
}

export interface CalendarMonthCell {
  monthKey: string;
  monthIndex: number; // 0..11
  shortName: string;
  ethiopianLabel: string;
  status:
    | 'before_join'
    | 'missed_past'
    | 'paid_past'
    | 'paid_current'
    | 'advance_paid'
    | 'pending'
    | 'current_overdue'
    | 'current_due'
    | 'future_unpaid';
  isCurrentMonth: boolean;
  payments: AdaPayment[];
}

export function buildMemberYearCalendarCells(
  member: AdaMember,
  payments: AdaPayment[],
  settings: AdaSettings,
  year: number,
  nowOverride?: Date
): CalendarMonthCell[] {
  const now = nowOverride ? new Date(nowOverride) : new Date();
  const currentMonth = monthKeyFromDate(now);
  const dueDay = Math.max(1, Math.min(28, settings.monthlyDueDay));
  const summary = getMemberCoverageSummary(member, payments, settings, now);
  const approvedSet = new Set(summary.approvedMonths);
  const pendingSet = new Set(summary.pendingMonths);
  const lang = settings.language;

  const cells: CalendarMonthCell[] = [];
  for (let mIdx = 0; mIdx < 12; mIdx++) {
    const monthKey = `${year}-${String(mIdx + 1).padStart(2, '0')}`;
    const isCurrentMonth = monthKey === currentMonth;
    const isApproved = approvedSet.has(monthKey);
    const isPending = pendingSet.has(monthKey);
    const cellPayments = summary.paymentsByMonth[monthKey] ?? [];

    let status: CalendarMonthCell['status'];
    if (isApproved) {
      if (monthKey > currentMonth) status = 'advance_paid';
      else if (isCurrentMonth) status = 'paid_current';
      else status = 'paid_past';
    } else if (isPending) {
      status = 'pending';
    } else if (monthKey < summary.joinMonth) {
      status = 'before_join';
    } else if (isCurrentMonth) {
      status = now.getDate() > dueDay ? 'current_overdue' : 'current_due';
    } else if (monthKey < currentMonth) {
      status = 'missed_past';
    } else {
      status = 'future_unpaid';
    }

    cells.push({
      monthKey,
      monthIndex: mIdx,
      shortName: formatMonthShortName(monthKey),
      ethiopianLabel: formatEthiopianMonthSubLabel(monthKey, lang),
      status,
      isCurrentMonth,
      payments: cellPayments,
    });
  }
  return cells;
}

export interface OverdueAccountRow {
  member: AdaMember;
  monthlyDues: number;
  dueDate: string;
  daysLate: number;
  dailyCharge: number;
  lateCharges: number;
  totalDue: number;
  missedPastCount?: number;
}

export function calculateOverdueAccounts(
  members: AdaMember[],
  payments: AdaPayment[],
  settings: AdaSettings,
  nowOverride?: Date
): {
  rows: OverdueAccountRow[];
  totalLateCharges: number;
  totalOutstanding: number;
  currentDueDateStr: string;
  dueSoonMembers: MemberCoverageSummary[];
  advanceCoveredCount: number;
} {
  const now = nowOverride ? new Date(nowOverride) : new Date();
  const currentMonth = monthKeyFromDate(now);
  const dueDay = Math.max(1, Math.min(28, settings.monthlyDueDay));
  const dueDateStr = `${currentMonth}-${String(dueDay).padStart(2, '0')}`;
  const todayDay = now.getDate();
  const daysLate = todayDay > dueDay ? todayDay - dueDay : 0;

  const activeMembers = members.filter((m) => !m.deletedAt && m.status === 'Active');

  const rows: OverdueAccountRow[] = [];
  const dueSoonMembers: MemberCoverageSummary[] = [];
  let advanceCoveredCount = 0;

  for (const member of activeMembers) {
    const cov = getMemberCoverageSummary(member, payments, settings, now);
    if (cov.advanceMonthsRemaining > 0) {
      advanceCoveredCount++;
    }
    if (cov.isDueSoonWarning) {
      dueSoonMembers.push(cov);
    }
    if (daysLate > 0 && !cov.currentMonthCovered) {
      const lateCharges = daysLate * settings.dailyLateCharge;
      const totalDue = settings.monthlyDueAmount + lateCharges;
      rows.push({
        member,
        monthlyDues: settings.monthlyDueAmount,
        dueDate: dueDateStr,
        daysLate,
        dailyCharge: settings.dailyLateCharge,
        lateCharges,
        totalDue,
        missedPastCount: cov.missedPastMonths.length,
      });
    }
  }

  const totalLateCharges = rows.reduce((s, r) => s + r.lateCharges, 0);
  const totalOutstanding = rows.reduce((s, r) => s + r.totalDue, 0);

  return {
    rows,
    totalLateCharges,
    totalOutstanding,
    currentDueDateStr: dueDateStr,
    dueSoonMembers,
    advanceCoveredCount,
  };
}

export function getExpiringDriverLicences(
  members: AdaMember[],
  withinDays = 30
): {member: AdaMember; daysLeft: number}[] {
  const results: {member: AdaMember; daysLeft: number}[] = [];
  for (const m of members) {
    if (m.deletedAt || m.status !== 'Active' || !m.licenseExpiry) continue;
    const d = daysUntil(m.licenseExpiry);
    if (d !== null && d <= withinDays) {
      results.push({member: m, daysLeft: d});
    }
  }
  return results.sort((a, b) => a.daysLeft - b.daysLeft);
}

export function getExpiringInsurance(
  members: AdaMember[],
  withinDays = 30
): {member: AdaMember; daysLeft: number}[] {
  const results: {member: AdaMember; daysLeft: number}[] = [];
  for (const m of members) {
    if (m.deletedAt || m.status !== 'Active' || !m.insuranceExpiry) continue;
    const d = daysUntil(m.insuranceExpiry);
    if (d !== null && d <= withinDays) {
      results.push({member: m, daysLeft: d});
    }
  }
  return results.sort((a, b) => a.daysLeft - b.daysLeft);
}

export function getExpiringBolo(
  members: AdaMember[],
  withinDays = 30
): {member: AdaMember; daysLeft: number}[] {
  const results: {member: AdaMember; daysLeft: number}[] = [];
  for (const m of members) {
    if (m.deletedAt || m.status !== 'Active' || !m.boloExpiry) continue;
    const d = daysUntil(m.boloExpiry);
    if (d !== null && d <= withinDays) {
      results.push({member: m, daysLeft: d});
    }
  }
  return results.sort((a, b) => a.daysLeft - b.daysLeft);
}

export function getExpiringMedical(
  members: AdaMember[],
  withinDays = 30
): {member: AdaMember; daysLeft: number}[] {
  const results: {member: AdaMember; daysLeft: number}[] = [];
  for (const m of members) {
    if (m.deletedAt || m.status !== 'Active' || !m.medicalExpiry) continue;
    const d = daysUntil(m.medicalExpiry);
    if (d !== null && d <= withinDays) {
      results.push({member: m, daysLeft: d});
    }
  }
  return results.sort((a, b) => a.daysLeft - b.daysLeft);
}

export function getExpiringHighwayClearance(
  members: AdaMember[],
  withinDays = 30
): {member: AdaMember; daysLeft: number}[] {
  const results: {member: AdaMember; daysLeft: number}[] = [];
  for (const m of members) {
    if (m.deletedAt || m.status !== 'Active' || !m.highwayClearanceExpiry) continue;
    const d = daysUntil(m.highwayClearanceExpiry);
    if (d !== null && d <= withinDays) {
      results.push({member: m, daysLeft: d});
    }
  }
  return results.sort((a, b) => a.daysLeft - b.daysLeft);
}

export function buildOverdueReminderText(
  row: OverdueAccountRow,
  settings: AdaSettings,
  lang: LanguageCode
): string {
  const assoc = settings.associationName;
  const totalStr = formatCurrency(row.totalDue, settings.currency);
  const baseStr = formatCurrency(row.monthlyDues, settings.currency);
  const lateStr = formatCurrency(row.lateCharges, settings.currency);
  const plateStr = row.member.vehiclePlate || '—';
  const dueStr = formatDate(row.dueDate);

  switch (lang) {
    case 'am':
      return `ሰላም ${row.member.fullName} (${row.member.memberId} / ሰሌዳ ${plateStr})፡ የ${assoc} ወርሃዊ መዋጮ (${dueStr}) በ${row.daysLate} ቀናት ዘግይቷል። መደበኛ: ${baseStr} + የዘገየ ቅጣት: ${lateStr} = ጠቅላላ ${totalStr}። እባክዎ በአፋጣኝ ይክፈሉ።`;
    case 'om':
      return `Akkam ${row.member.fullName} (${row.member.memberId} / Gabatee ${plateStr}): Kaffaltiin ji'aa ${assoc} (${dueStr}) guyyaa ${row.daysLate} dabarsee jira. Idilee: ${baseStr} + adabbii: ${lateStr} = Waliigala ${totalStr}. Maaloo dafaa kaffalaa.`;
    case 'ti':
      return `ሰላም ${row.member.fullName} (${row.member.memberId} / ሰሌዳ ${plateStr})፡ ወርሓዊ ክፍሊት ${assoc} (${dueStr}) ብ${row.daysLate} መዓልታት ደንጒዩ። ስሩዕ: ${baseStr} + መቕጻዕቲ: ${lateStr} = ጠቕላላ ${totalStr}። በጃኹም ብቕልጡፍ ክፈሉ።`;
    case 'so':
      return `Salaan ${row.member.fullName} (${row.member.memberId} / Taargo ${plateStr}): Qaaraanka bisha ee ${assoc} (${dueStr}) waxa uu dib u dhacay ${row.daysLate} maalmood. Asal: ${baseStr} + ganaax: ${lateStr} = Wadarta ${totalStr}. Fadlan si degdeg ah u bixi.`;
    case 'aa':
      return `Salaam ${row.member.fullName} (${row.member.memberId} / Targa ${plateStr}): ${assoc} alsak mekla (${dueStr}) ${row.daysLate} ayro raagte. Madqa: ${baseStr} + digala: ${lateStr} = Inkih ${totalStr}. Sissikuk mekla aba.`;
    default:
      return `Hello ${row.member.fullName} (${row.member.memberId}, Plate ${plateStr}): Your ${assoc} monthly dues (due ${dueStr}) are ${row.daysLate} days overdue. Base: ${baseStr} + Late charges: ${lateStr} = Total due: ${totalStr}. Please settle via Cash, Telebirr, or Bank transfer.`;
  }
}

export interface MonthlyTrendPoint {
  monthKey: string;
  label: string;
  income: number;
  monthlyDues: number;
  expenses: number;
}

export function buildMonthlySeries(
  payments: AdaPayment[],
  expenses: AdaExpense[],
  monthsBack = 6
): MonthlyTrendPoint[] {
  const now = new Date();
  const points: MonthlyTrendPoint[] = [];

  for (let i = monthsBack - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const monthKey = `${y}-${m}`;
    const label = d.toLocaleDateString('en-US', {month: 'short', year: '2-digit'});

    const approvedInMonth = payments.filter(
      (p) => p.status === 'Approved' && p.date.startsWith(monthKey)
    );
    const income = approvedInMonth.reduce((sum, p) => sum + p.amount, 0);
    const monthlyDues = approvedInMonth
      .filter((p) => isMonthlyDuesPayment(p))
      .reduce((sum, p) => sum + p.amount, 0);

    const monthExpenses = expenses
      .filter((e) => e.date.startsWith(monthKey))
      .reduce((sum, e) => sum + e.amount, 0);

    points.push({monthKey, label, income, monthlyDues, expenses: monthExpenses});
  }

  return points;
}

export function buildBarcodeBars(value: string): {x: number; width: number}[] {
  const bars: {x: number; width: number}[] = [];
  let cursor = 2;
  const seed = value || 'ADA-0000';
  bars.push({x: cursor, width: 2});
  cursor += 4;
  bars.push({x: cursor, width: 1});
  cursor += 3;

  for (let i = 0; i < seed.length; i++) {
    const code = seed.charCodeAt(i);
    const w1 = (code % 3) + 1;
    const g1 = ((code >> 2) % 2) + 1;
    const w2 = ((code >> 4) % 2) + 1;
    bars.push({x: cursor, width: w1});
    cursor += w1 + g1;
    bars.push({x: cursor, width: w2});
    cursor += w2 + 2;
  }

  bars.push({x: cursor, width: 1});
  cursor += 3;
  bars.push({x: cursor, width: 2});
  return bars;
}
