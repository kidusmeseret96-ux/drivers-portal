import React, {useEffect, useMemo, useState} from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  History,
  Receipt,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type {AdaMember, AdaPayment, AdaSettings, LanguageCode} from '../types/ada';
import {
  addMonthsIso,
  buildMemberYearCalendarCells,
  formatMonthKeyShort,
  getMemberCoverageSummary,
  normalizeMonthKey,
  type CalendarMonthCell,
} from '../utils/adaCalculations';
import {formatCurrency, formatDate} from '../utils/formatters';

interface MemberDuesCalendarProps {
  member: AdaMember;
  payments: AdaPayment[];
  settings: AdaSettings;
  mode?: 'ledger' | 'picker';
  readOnly?: boolean;
  selectedMonths?: string[];
  onChangeSelectedMonths?: (months: string[]) => void;
  onQuickPayMonths?: (memberId: string, months: string[]) => void;
  onOpenReceipt?: (payment: AdaPayment) => void;
}

function getStandingCopy(lang: LanguageCode) {
  switch (lang) {
    case 'am':
      return {
        calendarTitle: 'የወርሃዊ መዋጮ የቀን መቁጠሪያ (ያለፉ፣ የአሁን እና የቅድሚያ ወራት)',
        paidMonthsLabel: 'የተከፈሉ ወራት',
        advanceMonthsLabel: 'የቅድሚያ ወራት',
        missedPastLabel: 'ያለፉ ያልተከፈሉ',
        nextDueLabel: 'ቀጣይ የክፍያ ቀን',
        advanceProtected: 'በቅድሚያ ክፍያ ተጠብቋል · እስከ {month} ተከፍሏል (+{count} ወር)',
        advanceProtectedSub: 'ለመደበኛ ወርሃዊ ከፋዮች የሚላክ ማስጠንቀቂያ አይመለከትዎትም — ቀጣይ ክፍያ በ{days} ቀናት ({date})',
        dueSoonWarning: 'የግል የክፍያ ጊዜዎ ተቃርቧል · ቀጣይ ክፍያ በ{days} ቀናት ({date})',
        overdueBanner: 'የዚህ ወር መዋጮ በ{days} ቀናት ዘግይቷል — እባክዎ ክፍያ ይፈጽሙ',
        pendingBanner: 'የዚህ ወር ክፍያ የገንዘብ ያዥ ማረጋገጫ እየጠበቀ ነው',
        paidCurrentBanner: 'የዚህ ወር ክፍያ ተፈጽሟል · ቀጣይ ክፍያ {date} (በ{days} ቀናት)',
        dueThisMonthBanner: 'የዚህ ወር መዋጮ ክፍት ነው · የመጨረሻ ቀን {date}',
        tagPaid: 'ተከፍሏል',
        tagAdvance: 'ቅድሚያ',
        tagCurrentPaid: 'የአሁን ✓',
        tagPending: 'በሂደት ላይ',
        tagOverdue: 'ዘግይቷል',
        tagDueNow: 'የሚከፈል',
        tagMissed: 'ያልተከፈለ',
        tagPreJoin: 'ከመግባት በፊት',
        tagFuture: 'ወደፊት',
        quickThisMonth: 'ይህ ወር',
        quickCatchUp: 'ያለፉ ({count}) ይክፈሉ',
        quick3Mo: '+3 ወር ቅድሚያ',
        quick6Mo: '+6 ወር ቅድሚያ',
        quick12Mo: '+12 ወር (1 ዓመት)',
        paySelected: 'የተመረጡ {count} ወራትን ይክፈሉ',
        selectedSummary: 'የተመረጡ ወራት ({count})',
        clearSelection: 'አጽዳ',
        readOnlyHint: 'የግል የወራት መቁጠሪያ — ለንባብ ብቻ',
      };
    case 'om':
      return {
        calendarTitle: 'Kaaleendara Kaffaltii Ji’aa (Kan Darban, Ammaa fi Dursaa)',
        paidMonthsLabel: 'Ji’oota Kaffalaman',
        advanceMonthsLabel: 'Ji’oota Dursaa',
        missedPastLabel: 'Kan Darban Hin Kaffalamin',
        nextDueLabel: 'Guyyaa Kaffaltii Itti Aanu',
        advanceProtected: 'Kaffaltii dursaan eegameera · Hanga {month} kaffalameera (+ji’a {count})',
        advanceProtectedSub: 'Akeekkachiisni yeroo dhumaa isin hin ilaallatu — guyyaan itti aanu guyyaa {days} booda ({date})',
        dueSoonWarning: 'Yeroon kaffaltii dhuunfaa keessanii dhiyaateera · Guyyaa {days} hafe ({date})',
        overdueBanner: 'Kaffaltiin ji’a kanaa guyyaa {days} barfateera',
        pendingBanner: 'Kaffaltiin ji’a kanaa mirkaneessa eeggachaa jira',
        paidCurrentBanner: 'Ji’a kanaa kaffalameera · Itti aanu {date} (guyyaa {days})',
        dueThisMonthBanner: 'Kaffaltiin ji’a kanaa banaa dha · Guyyaa dhumaa {date}',
        tagPaid: 'Kaffalame',
        tagAdvance: 'Dursaa',
        tagCurrentPaid: 'Ammaa ✓',
        tagPending: 'Eegamaa',
        tagOverdue: 'Barfate',
        tagDueNow: 'Kaffalama',
        tagMissed: 'Darbe',
        tagPreJoin: 'Seensa Dura',
        tagFuture: 'Fuuldura',
        quickThisMonth: 'Ji’a Kana',
        quickCatchUp: 'Kan Darban ({count})',
        quick3Mo: '+Ji’a 3 Dursaa',
        quick6Mo: '+Ji’a 6 Dursaa',
        quick12Mo: '+Ji’a 12 (Waggaa 1)',
        paySelected: 'Ji’oota {count} Filataman Kaffali',
        selectedSummary: 'Ji’oota Filataman ({count})',
        clearSelection: 'Haqi',
        readOnlyHint: 'Kaaleendara dhuunfaa — dubbisuuf qofa',
      };
    default:
      return {
        calendarTitle: 'Monthly Dues Coverage Calendar (Past · Present · Advance)',
        paidMonthsLabel: 'Months Covered',
        advanceMonthsLabel: 'Advance Months',
        missedPastLabel: 'Past Missed',
        nextDueLabel: 'Personal Next Due',
        advanceProtected: 'Advance Protected · Paid through {month} (+{count} mo ahead)',
        advanceProtectedSub:
          'Exempt from monthly close-to-due warnings — personal deadline is {days} days away ({date})',
        dueSoonWarning: 'Personal Coverage Ending Soon · Next dues in {days} days ({date})',
        overdueBanner: 'Current month overdue by {days} days — attach payment to catch up',
        pendingBanner: 'Current month payment awaiting Treasurer approval',
        paidCurrentBanner: 'Current month paid · Next due {date} ({days}d away)',
        dueThisMonthBanner: 'Current month open · Due on {date}',
        tagPaid: 'Paid',
        tagAdvance: 'Advance',
        tagCurrentPaid: 'Paid ✓',
        tagPending: 'Pending',
        tagOverdue: 'Overdue',
        tagDueNow: 'Due Now',
        tagMissed: 'Missed',
        tagPreJoin: 'Pre-Join',
        tagFuture: 'Advance',
        quickThisMonth: 'This Month',
        quickCatchUp: 'Catch Up Past ({count})',
        quick3Mo: '+3 Mo Advance',
        quick6Mo: '+6 Mo Advance',
        quick12Mo: '+12 Mo (1 Year)',
        paySelected: 'Record for {count} Selected Months',
        selectedSummary: 'Attached Months ({count})',
        clearSelection: 'Clear',
        readOnlyHint: 'Read-only personal coverage calendar',
      };
  }
}

export const MemberDuesCalendar: React.FC<MemberDuesCalendarProps> = ({
  member,
  payments,
  settings,
  mode = 'ledger',
  readOnly = false,
  selectedMonths: controlledSelected,
  onChangeSelectedMonths,
  onQuickPayMonths,
  onOpenReceipt,
}) => {
  const now = useMemo(() => new Date(), []);
  const currentYear = now.getFullYear();
  const lang = settings.language;
  const copy = useMemo(() => getStandingCopy(lang), [lang]);

  const summary = useMemo(
    () => getMemberCoverageSummary(member, payments, settings, now),
    [member, payments, settings, now]
  );

  const minYear = useMemo(() => {
    const jy = Number(summary.joinMonth.slice(0, 4)) || currentYear;
    const earliestApproved = summary.approvedMonths[0]
      ? Number(summary.approvedMonths[0].slice(0, 4))
      : currentYear;
    return Math.min(jy, earliestApproved, currentYear - 2);
  }, [summary.joinMonth, summary.approvedMonths, currentYear]);

  const maxYear = currentYear + 3;

  const [displayYear, setDisplayYear] = useState<number>(currentYear);
  const [internalSelected, setInternalSelected] = useState<string[]>([]);
  const [inspectedCell, setInspectedCell] = useState<CalendarMonthCell | null>(null);

  const selectedMonths = controlledSelected ?? internalSelected;
  const setSelectedMonths = (next: string[]) => {
    const clean = Array.from(
      new Set(next.map((m) => normalizeMonthKey(m)).filter((m): m is string => Boolean(m)))
    ).sort();
    if (onChangeSelectedMonths) onChangeSelectedMonths(clean);
    else setInternalSelected(clean);
  };

  useEffect(() => {
    setInspectedCell(null);
    if (!controlledSelected) {
      setInternalSelected([]);
    }
  }, [member.id]);

  const yearOptions = useMemo(() => {
    const years: number[] = [];
    for (let y = minYear; y <= maxYear; y++) years.push(y);
    return years;
  }, [minYear, maxYear]);

  const cells = useMemo(
    () => buildMemberYearCalendarCells(member, payments, settings, displayYear, now),
    [member, payments, settings, displayYear, now]
  );

  const canSelect = mode === 'picker' || (!readOnly && Boolean(onQuickPayMonths));

  const toggleMonth = (cell: CalendarMonthCell) => {
    if (cell.payments.length > 0) {
      setInspectedCell(cell);
    }
    if (!canSelect) {
      setInspectedCell(cell);
      return;
    }
    const exists = selectedMonths.includes(cell.monthKey);
    if (exists) {
      setSelectedMonths(selectedMonths.filter((m) => m !== cell.monthKey));
    } else {
      setSelectedMonths([...selectedMonths, cell.monthKey]);
    }
  };

  const selectAdvanceBatch = (count: number) => {
    const startFrom = summary.currentMonthCovered
      ? addMonthsIso(summary.paidThroughMonth ?? summary.currentMonth, 1)
      : summary.currentMonth;
    const batch: string[] = [];
    let cursor = startFrom;
    let safety = 0;
    const approvedSet = new Set(summary.approvedMonths);
    while (batch.length < count && safety < 48) {
      if (!approvedSet.has(cursor)) {
        batch.push(cursor);
      }
      cursor = addMonthsIso(cursor, 1);
      safety++;
    }
    setSelectedMonths(batch);
    const firstYear = Number(batch[0]?.slice(0, 4)) || currentYear;
    setDisplayYear(Math.max(minYear, Math.min(maxYear, firstYear)));
  };

  const selectMissedPast = () => {
    if (summary.missedPastMonths.length === 0) return;
    setSelectedMonths(summary.missedPastMonths);
    const firstYear = Number(summary.missedPastMonths[0]?.slice(0, 4)) || currentYear;
    setDisplayYear(Math.max(minYear, Math.min(maxYear, firstYear)));
  };

  const standingTone =
    summary.standingState === 'advance_protected'
      ? 'border-emerald-300/80 bg-gradient-to-r from-emerald-50 via-teal-50/80 to-sky-50 text-emerald-950 dark:border-emerald-700/60 dark:from-emerald-950/50 dark:via-teal-950/40 dark:to-sky-950/30 dark:text-emerald-100'
      : summary.standingState === 'due_soon_warning'
        ? 'border-amber-300 bg-gradient-to-r from-amber-50 to-orange-50 text-amber-950 dark:border-amber-700/70 dark:from-amber-950/50 dark:to-orange-950/30 dark:text-amber-100'
        : summary.standingState === 'overdue'
          ? 'border-red-300 bg-gradient-to-r from-red-50 to-rose-50 text-red-950 dark:border-red-800/70 dark:from-red-950/50 dark:to-rose-950/30 dark:text-red-100'
          : summary.standingState === 'pending_review'
            ? 'border-amber-200 bg-amber-50/80 text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200'
            : summary.standingState === 'paid_current'
              ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/30 dark:text-emerald-100'
              : 'border-sky-200 bg-sky-50/80 text-sky-950 dark:border-sky-800/60 dark:bg-sky-950/30 dark:text-sky-100';

  const bannerTitle =
    summary.standingState === 'advance_protected'
      ? copy.advanceProtected
          .replace('{month}', formatMonthKeyShort(summary.paidThroughMonth ?? summary.currentMonth))
          .replace('{count}', String(summary.advanceMonthsRemaining))
      : summary.standingState === 'due_soon_warning'
        ? copy.dueSoonWarning
            .replace('{days}', String(summary.daysUntilNextDue))
            .replace('{date}', formatDate(summary.nextDueDateStr))
        : summary.standingState === 'overdue'
          ? copy.overdueBanner.replace('{days}', String(summary.daysLate))
          : summary.standingState === 'pending_review'
            ? copy.pendingBanner
            : summary.standingState === 'paid_current'
              ? copy.paidCurrentBanner
                  .replace('{date}', formatDate(summary.nextDueDateStr))
                  .replace('{days}', String(summary.daysUntilNextDue))
              : copy.dueThisMonthBanner.replace('{date}', formatDate(summary.nextDueDateStr));

  const isCompact = mode === 'picker';

  return (
    <div
      className={`overflow-hidden rounded-2xl border ${
        isCompact
          ? 'border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/60'
          : 'ada-surface border p-5 shadow-sm'
      } space-y-4`}
    >
      {/* Header & Member Standing Banner */}
      {!isCompact && (
        <div className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0B2C5D] to-[#034EA2] text-amber-300 shadow-xs">
                <Calendar className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  {copy.calendarTitle}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  <span className="font-mono font-semibold text-[#034EA2] dark:text-sky-400">
                    {member.memberId}
                  </span>{' '}
                  · {member.fullName} · Joined {formatDate(member.joinDate)}
                  {readOnly ? ` · ${copy.readOnlyHint}` : ''}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2 shrink-0">
              <div className="rounded-lg border border-slate-200 bg-white/90 px-2.5 py-1.5 text-center dark:border-slate-700 dark:bg-slate-900">
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  {copy.paidMonthsLabel}
                </p>
                <p className="font-mono text-xs font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {summary.approvedMonths.length}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white/90 px-2.5 py-1.5 text-center dark:border-slate-700 dark:bg-slate-900">
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  {copy.advanceMonthsLabel}
                </p>
                <p className="font-mono text-xs font-bold tabular-nums text-teal-700 dark:text-teal-300">
                  +{summary.advanceMonthsRemaining}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white/90 px-2.5 py-1.5 text-center dark:border-slate-700 dark:bg-slate-900">
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  {copy.missedPastLabel}
                </p>
                <p
                  className={`font-mono text-xs font-bold tabular-nums ${
                    summary.missedPastMonths.length > 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {summary.missedPastMonths.length}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white/90 px-2.5 py-1.5 text-center dark:border-slate-700 dark:bg-slate-900">
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  {copy.nextDueLabel}
                </p>
                <p className="font-mono text-[11px] font-bold tabular-nums text-[#0B2C5D] dark:text-sky-300 whitespace-nowrap">
                  {formatMonthKeyShort(summary.nextDueMonth)}
                </p>
              </div>
            </div>
          </div>

          <div className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs ${standingTone}`}>
            {summary.standingState === 'advance_protected' ? (
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-300" />
            ) : summary.standingState === 'due_soon_warning' ? (
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
            ) : summary.standingState === 'overdue' ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-300" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-sky-300" />
            )}
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{bannerTitle}</p>
              {summary.standingState === 'advance_protected' && (
                <p className="mt-0.5 text-[11px] opacity-85">
                  {copy.advanceProtectedSub
                    .replace('{days}', String(summary.daysUntilNextDue))
                    .replace('{date}', formatDate(summary.nextDueDateStr))}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Compact Picker Quick Controls + Year Selector */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        {/* Year Tabs Strip */}
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          <button
            type="button"
            disabled={displayYear <= minYear}
            onClick={() => setDisplayYear((y) => Math.max(minYear, y - 1))}
            aria-label="Previous year"
            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          {yearOptions.map((y) => {
            const active = y === displayYear;
            const hasPaidInYear = summary.approvedMonths.some((m) => m.startsWith(`${y}-`));
            return (
              <button
                key={y}
                type="button"
                onClick={() => setDisplayYear(y)}
                className={`relative rounded-lg px-2.5 py-1 font-mono text-xs font-bold transition-all whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#0B2C5D] text-white shadow-xs dark:bg-[#034EA2]'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {y}
                {y === currentYear && (
                  <span className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-amber-400 align-middle" />
                )}
                {!active && hasPaidInYear && (
                  <span className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-emerald-500 align-middle" />
                )}
              </button>
            );
          })}
          <button
            type="button"
            disabled={displayYear >= maxYear}
            onClick={() => setDisplayYear((y) => Math.min(maxYear, y + 1))}
            aria-label="Next year"
            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Quick Selectors for Advance / Past Catch-Up */}
        {canSelect && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setSelectedMonths([summary.currentMonth]);
                setDisplayYear(currentYear);
              }}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {copy.quickThisMonth}
            </button>
            {summary.missedPastMonths.length > 0 && (
              <button
                type="button"
                onClick={selectMissedPast}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-800 hover:bg-rose-100 whitespace-nowrap dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200"
              >
                <History className="h-3 w-3" />
                {copy.quickCatchUp.replace('{count}', String(summary.missedPastMonths.length))}
              </button>
            )}
            <button
              type="button"
              onClick={() => selectAdvanceBatch(3)}
              className="inline-flex items-center gap-1 rounded-lg border border-teal-300 bg-teal-50 px-2 py-1 text-[11px] font-semibold text-teal-800 hover:bg-teal-100 whitespace-nowrap dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-200"
            >
              <Sparkles className="h-3 w-3" />
              {copy.quick3Mo}
            </button>
            <button
              type="button"
              onClick={() => selectAdvanceBatch(6)}
              className="rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 whitespace-nowrap dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
            >
              {copy.quick6Mo}
            </button>
            <button
              type="button"
              onClick={() => selectAdvanceBatch(12)}
              className="rounded-lg border border-[#034EA2]/40 bg-sky-50 px-2 py-1 text-[11px] font-semibold text-[#0B2C5D] hover:bg-sky-100 whitespace-nowrap dark:border-sky-700 dark:bg-sky-950/50 dark:text-sky-200"
            >
              {copy.quick12Mo}
            </button>
          </div>
        )}
      </div>

      {/* 12-Month Creative Visual Calendar Grid */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
        {cells.map((cell) => {
          const isSelected = selectedMonths.includes(cell.monthKey);
          const firstPayment = cell.payments[0];

          let cardClass =
            'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300';
          let badgeText = copy.tagFuture;
          let badgeClass =
            'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400';

          if (cell.status === 'advance_paid') {
            cardClass =
              'border-teal-300/90 bg-gradient-to-br from-emerald-50 via-teal-50/90 to-cyan-50/70 text-emerald-950 shadow-xs dark:border-teal-700/70 dark:from-emerald-950/60 dark:via-teal-950/50 dark:to-cyan-950/40 dark:text-emerald-100';
            badgeText = copy.tagAdvance;
            badgeClass =
              'bg-teal-600 text-white dark:bg-teal-500 dark:text-slate-950';
          } else if (cell.status === 'paid_current') {
            cardClass =
              'border-emerald-400 bg-gradient-to-br from-emerald-50 to-green-50 text-emerald-950 shadow-xs dark:border-emerald-600 dark:from-emerald-950/70 dark:to-green-950/50 dark:text-emerald-100';
            badgeText = copy.tagCurrentPaid;
            badgeClass = 'bg-emerald-600 text-white';
          } else if (cell.status === 'paid_past') {
            cardClass =
              'border-emerald-200/90 bg-emerald-50/65 text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/35 dark:text-emerald-200';
            badgeText = copy.tagPaid;
            badgeClass =
              'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/70 dark:text-emerald-200';
          } else if (cell.status === 'pending') {
            cardClass =
              'border-amber-300 border-dashed bg-amber-50/80 text-amber-950 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100';
            badgeText = copy.tagPending;
            badgeClass =
              'bg-amber-200/90 text-amber-900 dark:bg-amber-900 dark:text-amber-200';
          } else if (cell.status === 'current_overdue') {
            cardClass =
              'border-red-300 bg-gradient-to-br from-red-50 to-rose-50 text-red-950 dark:border-red-700 dark:from-red-950/60 dark:to-rose-950/40 dark:text-red-100';
            badgeText = copy.tagOverdue;
            badgeClass = 'bg-red-600 text-white';
          } else if (cell.status === 'current_due') {
            cardClass =
              'border-sky-300 bg-sky-50/85 text-sky-950 dark:border-sky-700 dark:bg-sky-950/45 dark:text-sky-100';
            badgeText = copy.tagDueNow;
            badgeClass = 'bg-[#034EA2] text-white';
          } else if (cell.status === 'missed_past') {
            cardClass =
              'border-rose-200/90 bg-rose-50/60 text-rose-900 dark:border-rose-900/50 dark:bg-rose-950/25 dark:text-rose-200';
            badgeText = copy.tagMissed;
            badgeClass =
              'bg-rose-100 text-rose-700 dark:bg-rose-900/60 dark:text-rose-300';
          } else if (cell.status === 'before_join') {
            cardClass =
              'border-slate-200/60 bg-slate-100/60 text-slate-400 dark:border-slate-800/60 dark:bg-slate-900/40 dark:text-slate-600';
            badgeText = copy.tagPreJoin;
            badgeClass =
              'bg-slate-200/60 text-slate-500 dark:bg-slate-800 dark:text-slate-500';
          }

          return (
            <button
              key={cell.monthKey}
              type="button"
              onClick={() => toggleMonth(cell)}
              className={`group relative flex flex-col justify-between rounded-xl border p-3 text-left transition-all ${cardClass} ${
                isSelected
                  ? 'ring-2 ring-[#034EA2] ring-offset-1 shadow-md dark:ring-amber-400 dark:ring-offset-slate-950'
                  : canSelect
                    ? 'hover:-translate-y-0.5 hover:shadow-sm'
                    : ''
              } ${cell.isCurrentMonth ? 'ring-1 ring-amber-400/70' : ''}`}
            >
              <div className="flex items-start justify-between gap-1.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-display text-sm font-bold tracking-tight">
                      {cell.shortName}
                    </span>
                    <span className="font-mono text-[10px] opacity-65 tabular-nums">
                      {cell.monthKey.slice(0, 4)}
                    </span>
                  </div>
                  {settings.showEthiopianCalendar !== false && cell.ethiopianLabel && (
                    <p className="truncate text-[10px] font-medium opacity-75">
                      {cell.ethiopianLabel}
                    </p>
                  )}
                </div>

                {isSelected ? (
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0B2C5D] text-white shadow-xs dark:bg-amber-400 dark:text-slate-950">
                    <Check className="h-3 w-3" />
                  </span>
                ) : (
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold whitespace-nowrap ${badgeClass}`}
                  >
                    {badgeText}
                  </span>
                )}
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-1 text-[10px]">
                {firstPayment ? (
                  <span className="truncate font-mono font-semibold opacity-85">
                    {firstPayment.reference}
                  </span>
                ) : (
                  <span className="font-mono opacity-60 tabular-nums">
                    {formatCurrency(settings.monthlyDueAmount, settings.currency)}
                  </span>
                )}
                {cell.payments.length > 0 && (
                  <Receipt className="h-3 w-3 shrink-0 opacity-70" />
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Months Floating Summary / Quick Collect */}
      {canSelect && selectedMonths.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#034EA2]/35 bg-[#EFF6FF] px-3.5 py-2.5 text-xs dark:border-sky-800 dark:bg-sky-950/40">
          <div className="min-w-0 space-y-1">
            <p className="font-semibold text-[#0B2C5D] dark:text-sky-200">
              {copy.selectedSummary.replace('{count}', String(selectedMonths.length))} ·{' '}
              <span className="font-mono tabular-nums">
                {formatCurrency(
                  selectedMonths.length * settings.monthlyDueAmount,
                  settings.currency
                )}
              </span>
            </p>
            <div className="flex flex-wrap gap-1">
              {selectedMonths.slice(0, 8).map((mk) => (
                <span
                  key={mk}
                  className="rounded border border-[#034EA2]/30 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0B2C5D] dark:border-sky-700 dark:bg-slate-900 dark:text-sky-300"
                >
                  {formatMonthKeyShort(mk)}
                </span>
              ))}
              {selectedMonths.length > 8 && (
                <span className="rounded bg-[#0B2C5D] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                  +{selectedMonths.length - 8} more
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSelectedMonths([])}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {copy.clearSelection}
            </button>
            {mode === 'ledger' && onQuickPayMonths && (
              <button
                type="button"
                onClick={() => {
                  onQuickPayMonths(member.id, selectedMonths);
                  setSelectedMonths([]);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B2C5D] px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#034EA2] whitespace-nowrap dark:bg-[#034EA2]"
              >
                <CreditCard className="h-3.5 w-3.5 text-amber-300" />
                {copy.paySelected.replace('{count}', String(selectedMonths.length))}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Inspected Month Payment Drilldown */}
      {!isCompact && inspectedCell && inspectedCell.payments.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/90 px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-900/70">
          <div className="space-y-0.5">
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              {formatMonthKeyShort(inspectedCell.monthKey)} ·{' '}
              <span className="font-mono text-[#034EA2] dark:text-sky-400">
                {inspectedCell.payments[0].reference}
              </span>
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Paid {formatDate(inspectedCell.payments[0].date)} ·{' '}
              {inspectedCell.payments[0].method} ·{' '}
              <strong className="font-mono text-slate-800 dark:text-slate-200">
                {formatCurrency(inspectedCell.payments[0].amount, settings.currency)}
              </strong>{' '}
              ({inspectedCell.payments[0].status})
            </p>
          </div>
          {onOpenReceipt && (
            <button
              type="button"
              onClick={() => onOpenReceipt(inspectedCell.payments[0])}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#034EA2]/35 bg-white px-3 py-1.5 text-[11px] font-semibold text-[#034EA2] hover:bg-sky-50 dark:border-sky-800 dark:bg-slate-800 dark:text-sky-300"
            >
              <Receipt className="h-3.5 w-3.5" />
              View Receipt
            </button>
          )}
        </div>
      )}
    </div>
  );
};
