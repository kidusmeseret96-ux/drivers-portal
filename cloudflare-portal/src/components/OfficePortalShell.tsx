import React, {lazy, Suspense, useCallback, useEffect, useMemo, useState} from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  BookOpen,
  Clock,
  CloudUpload,
  CreditCard,
  Globe,
  HandHeart,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Receipt,
  RefreshCw,
  Route,
  Settings,
  ShieldCheck,
  Sun,
  UserMinus,
  Users,
  WifiOff,
  Wrench,
  X,
} from 'lucide-react';
import {PORTAL_LANGUAGE_OPTIONS, translatePortal} from '../i18n/portalCopy';
import {LANGUAGE_OPTIONS, translate, translateRole, type TranslationKey} from '../i18n/translations';
import {
  getNetworkOnlineStatus,
  registerNativeBackHandler,
  syncNativeStatusBar,
} from '../lib/nativePlatform';
import {
  enqueuePortalOutbox,
  getCachedMediaRecord,
  hydrateMemberWithMedia,
  hydrateSettingsWithMedia,
  stripMemberMedia,
  stripPaymentMedia,
  upsertCachedPortalRecord,
  type MemberMediaPayload,
  type SettingsMediaPayload,
} from '../lib/portalCacheDb';
import {
  ensureMemberHydrated,
  ensurePaymentHydrated,
  ensureSettingsHydrated,
  isLikelyNetworkError,
  portalAdminMutate,
  portalAdminResetMemberPassword,
  portalAdminSetMemberPassword,
  type MediaSyncProgress,
  type PortalEntity,
  type PortalWorkspace,
} from '../lib/supabasePortal';
import type {
  AdaExpense,
  AdaFullBackup,
  AdaIncidentAdvance,
  AdaMember,
  AdaMutualAidPayout,
  AdaPayment,
  AdaPenalty,
  AdaSettings,
  AdaTrip,
  AdaView,
  LanguageCode,
  PaymentApprovalStatus,
  TripStatus,
} from '../types/ada';
import {formatEthiopianDate} from '../utils/ethiopianCalendar';
import {currentMonthIso, nextAvailableAdaMemberId, todayIsoDate} from '../utils/formatters';
import {ASSOCIATION_LOGO_PATH} from '../utils/idCardExport';
import {stampRecordFieldTimestamps} from '../utils/syncMerge';
import {AdaOverviewView} from '../views/ada/AdaOverviewView';
import {AmharicKeyboardToggle} from './AmharicInput';
import {
  getSavedHolidayTheme,
  HolidayAtmosphereOverlay,
  HolidaySidebarCard,
  HolidayViewBanner,
  isValidHolidayTheme,
  saveHolidayThemeToStorage,
  ThemeSectionDivider,
} from './HolidayThemeSystem';

const AdaMembersView = lazy(() =>
  import('../views/ada/AdaMembersView').then((m) => ({default: m.AdaMembersView}))
);
const AdaFleetInsuranceView = lazy(() =>
  import('../views/ada/AdaFleetInsuranceView').then((m) => ({default: m.AdaFleetInsuranceView}))
);
const AdaTripsView = lazy(() =>
  import('../views/ada/AdaTripsView').then((m) => ({default: m.AdaTripsView}))
);
const AdaIncidentsView = lazy(() =>
  import('../views/ada/AdaIncidentsView').then((m) => ({default: m.AdaIncidentsView}))
);
const AdaMutualAidView = lazy(() =>
  import('../views/ada/AdaMutualAidView').then((m) => ({default: m.AdaMutualAidView}))
);
const AdaDeletedMembersView = lazy(() =>
  import('../views/ada/AdaDeletedMembersView').then((m) => ({default: m.AdaDeletedMembersView}))
);
const AdaPaymentsView = lazy(() =>
  import('../views/ada/AdaPaymentsView').then((m) => ({default: m.AdaPaymentsView}))
);
const AdaOverdueView = lazy(() =>
  import('../views/ada/AdaOverdueView').then((m) => ({default: m.AdaOverdueView}))
);
const AdaPenaltiesView = lazy(() =>
  import('../views/ada/AdaPenaltiesView').then((m) => ({default: m.AdaPenaltiesView}))
);
const AdaLedgerView = lazy(() =>
  import('../views/ada/AdaLedgerView').then((m) => ({default: m.AdaLedgerView}))
);
const AdaReportsView = lazy(() =>
  import('../views/ada/AdaReportsView').then((m) => ({default: m.AdaReportsView}))
);
const AdaHowToUseView = lazy(() =>
  import('../views/ada/AdaHowToUseView').then((m) => ({default: m.AdaHowToUseView}))
);
const AdaSettingsView = lazy(() =>
  import('../views/ada/AdaSettingsView').then((m) => ({default: m.AdaSettingsView}))
);

interface NavConfig {
  id: AdaView;
  labelKey: TranslationKey;
  icon: typeof LayoutDashboard;
}

const NAV_CONFIG: NavConfig[] = [
  {id: 'overview', labelKey: 'overview', icon: LayoutDashboard},
  {id: 'members', labelKey: 'members', icon: Users},
  {id: 'fleet', labelKey: 'fleetInsurance', icon: ShieldCheck},
  {id: 'trips', labelKey: 'tripDispatch', icon: Route},
  {id: 'incidents', labelKey: 'incidentsNav', icon: Wrench},
  {id: 'mutual-aid', labelKey: 'mutualAid', icon: HandHeart},
  {id: 'deleted-members', labelKey: 'deletedMembers', icon: UserMinus},
  {id: 'payments', labelKey: 'payments', icon: CreditCard},
  {id: 'overdue', labelKey: 'overdueDues', icon: Clock},
  {id: 'penalties', labelKey: 'penalties', icon: AlertTriangle},
  {id: 'ledger', labelKey: 'ledger', icon: Receipt},
  {id: 'reports', labelKey: 'reports', icon: BarChart3},
  {id: 'how-to-use', labelKey: 'howToUse', icon: BookOpen},
  {id: 'settings', labelKey: 'settings', icon: Settings},
];

interface OfficePortalShellProps {
  token: string;
  initialWorkspace: PortalWorkspace;
  language: LanguageCode;
  isOffline?: boolean;
  pendingOutboxCount?: number;
  syncingDelta?: boolean;
  mediaSyncProgress?: MediaSyncProgress;
  onOutboxChange?: () => Promise<number> | void;
  onLanguageChange: (lang: LanguageCode) => void;
  onRefresh: () => Promise<void>;
  onOpenChangePassword: () => void;
  onLogout: () => void;
}

export const OfficePortalShell: React.FC<OfficePortalShellProps> = ({
  token,
  initialWorkspace,
  language,
  isOffline = false,
  pendingOutboxCount = 0,
  syncingDelta = false,
  mediaSyncProgress,
  onOutboxChange,
  onLanguageChange,
  onRefresh,
  onOpenChangePassword,
  onLogout,
}) => {
  const [activeView, setActiveView] = useState<AdaView>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [settings, setSettings] = useState<AdaSettings>(initialWorkspace.settings);
  const [members, setMembers] = useState<AdaMember[]>(initialWorkspace.members);
  const [payments, setPayments] = useState<AdaPayment[]>(initialWorkspace.payments);
  const [penalties, setPenalties] = useState<AdaPenalty[]>(initialWorkspace.penalties);
  const [expenses, setExpenses] = useState<AdaExpense[]>(initialWorkspace.expenses);
  const [trips, setTrips] = useState<AdaTrip[]>(initialWorkspace.trips);
  const [mutualAid, setMutualAid] = useState<AdaMutualAidPayout[]>(initialWorkspace.mutualAid);
  const [incidents, setIncidents] = useState<AdaIncidentAdvance[]>(initialWorkspace.incidents);

  const [paymentsInitialFilter, setPaymentsInitialFilter] = useState<
    'All' | PaymentApprovalStatus
  >('All');
  const [openCreatePaymentOnMount, setOpenCreatePaymentOnMount] = useState(false);
  const [paymentPrefill, setPaymentPrefill] = useState<{
    memberId: string;
    amount: number;
    categoryId?: string;
    coveredMonths?: string[];
    note?: string;
  } | null>(null);

  useEffect(() => {
    setSettings(initialWorkspace.settings);
    setMembers(initialWorkspace.members);
    setPayments(initialWorkspace.payments);
    setPenalties(initialWorkspace.penalties);
    setExpenses(initialWorkspace.expenses);
    setTrips(initialWorkspace.trips);
    setMutualAid(initialWorkspace.mutualAid);
    setIncidents(initialWorkspace.incidents);
  }, [initialWorkspace]);

  useEffect(() => {
    const isDarkTheme = settings.theme === 'dark';
    if (isDarkTheme) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    void syncNativeStatusBar(isDarkTheme);
  }, [settings.theme]);

  useEffect(() => {
    return registerNativeBackHandler(() => {
      if (mobileMenuOpen) {
        setMobileMenuOpen(false);
        return true;
      }
      if (activeView !== 'overview') {
        setActiveView('overview');
        return true;
      }
      return false;
    });
  }, [mobileMenuOpen, activeView]);

  const activeSettings = useMemo(() => ({...settings, language}), [settings, language]);

  const pendingPaymentsCount = useMemo(
    () => payments.filter((p) => p.status === 'Pending').length,
    [payments]
  );

  const currentMember = initialWorkspace.currentMember;
  const userInitials = useMemo(
    () =>
      (currentMember?.fullName || 'AD')
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map((n) => Array.from(n)[0] || '')
        .slice(0, 2)
        .join('')
        .toUpperCase(),
    [currentMember?.fullName]
  );

  const handleHydrateMember = useCallback(
    (member: AdaMember) => ensureMemberHydrated(token, member),
    [token]
  );

  const handleHydratePayment = useCallback(
    (payment: AdaPayment) => ensurePaymentHydrated(token, payment),
    [token]
  );

  const handleHydrateSettings = useCallback(
    () => ensureSettingsHydrated(token, activeSettings),
    [token, activeSettings]
  );

  const persistMutation = useCallback(
    async <T extends {id?: string}>(
      entity: PortalEntity,
      record: T,
      recordId = record.id || 'primary',
      options?: {preserveExistingMedia?: boolean}
    ) => {
      await upsertCachedPortalRecord(entity, record, options);
      const online = await getNetworkOnlineStatus();
      if (!online) {
        await enqueuePortalOutbox({kind: 'mutate', entity, recordId, record});
        await onOutboxChange?.();
        return;
      }
      try {
        await portalAdminMutate(token, entity, record);
      } catch (err) {
        if (isLikelyNetworkError(err)) {
          await enqueuePortalOutbox({kind: 'mutate', entity, recordId, record});
          await onOutboxChange?.();
          return;
        }
        throw err;
      }
    },
    [onOutboxChange, token]
  );

  const handleAddMember = async (member: AdaMember) => {
    const stamped = stampRecordFieldTimestamps(
      member,
      undefined,
      member.createdAt || new Date().toISOString()
    );
    await persistMutation('members', stamped, stamped.id, {preserveExistingMedia: false});
    setMembers((prev) => [...prev, stripMemberMedia(stamped)]);
  };

  const handleBulkAddMembers = async (newMembers: AdaMember[]) => {
    const stampedMembers = newMembers.map((m) =>
      stampRecordFieldTimestamps(m, undefined, m.createdAt || new Date().toISOString())
    );
    for (const m of stampedMembers) {
      await persistMutation('members', m, m.id, {preserveExistingMedia: false});
    }
    setMembers((prev) => [...prev, ...stampedMembers.map(stripMemberMedia)]);
  };

  const handleUpdateMember = async (updated: AdaMember) => {
    const existing = members.find((m) => m.id === updated.id);
    let stamped: AdaMember;
    if (existing) {
      const localMedia = await getCachedMediaRecord<MemberMediaPayload>('members', updated.id);
      const hydratedExisting = hydrateMemberWithMedia(existing, localMedia);
      stamped = stampRecordFieldTimestamps(updated, hydratedExisting);
    } else {
      stamped = stampRecordFieldTimestamps(
        updated,
        undefined,
        updated.createdAt || new Date().toISOString()
      );
    }
    await persistMutation('members', stamped, stamped.id, {preserveExistingMedia: false});
    setMembers((prev) =>
      prev.map((m) => (m.id === stamped.id ? stripMemberMedia(stamped) : m))
    );
  };

  const handleArchiveMember = async (id: string) => {
    const existing = members.find((m) => m.id === id);
    if (!existing) return;
    const originalCode = existing.previousMemberId || existing.memberId;
    const archived: AdaMember = stampRecordFieldTimestamps(
      {
        ...existing,
        memberId: existing.deletedAt
          ? existing.memberId
          : `DEL-${originalCode}-${existing.id.slice(-4)}`,
        previousMemberId: originalCode,
        statusBeforeDelete: existing.status,
        deletedAt: todayIsoDate(),
      },
      existing
    );
    await persistMutation('members', archived, archived.id, {preserveExistingMedia: true});
    setMembers((prev) => prev.map((m) => (m.id === id ? stripMemberMedia(archived) : m)));
  };

  const handleRestoreMember = async (id: string) => {
    const existing = members.find((m) => m.id === id);
    if (!existing) return;
    const desiredId =
      existing.previousMemberId ||
      (existing.memberId.startsWith('DEL-')
        ? existing.memberId.replace(/^DEL-/, '').replace(/-[^-]+$/, '')
        : existing.memberId);
    const isDesiredTaken = members.some(
      (m) =>
        !m.deletedAt &&
        m.id !== existing.id &&
        m.memberId.trim().toUpperCase() === desiredId.trim().toUpperCase()
    );
    const restoredMemberId = isDesiredTaken ? nextAvailableAdaMemberId(members) : desiredId;
    const restored: AdaMember = stampRecordFieldTimestamps(
      {
        ...existing,
        memberId: restoredMemberId,
        status: existing.statusBeforeDelete ?? 'Active',
        deletedAt: undefined,
        statusBeforeDelete: undefined,
        previousMemberId: undefined,
      },
      existing
    );
    await persistMutation('members', restored, restored.id, {preserveExistingMedia: true});
    setMembers((prev) => prev.map((m) => (m.id === id ? stripMemberMedia(restored) : m)));
  };

  const handleUpdateMemberRole = async (memberId: string, nextRole: string) => {
    const existing = members.find((m) => m.id === memberId);
    if (!existing) return;
    const updated: AdaMember = stampRecordFieldTimestamps({...existing, role: nextRole}, existing);
    await persistMutation('members', updated, updated.id, {preserveExistingMedia: true});
    setMembers((prev) => prev.map((m) => (m.id === memberId ? stripMemberMedia(updated) : m)));
  };

  const handleResetPortalPin = async (memberId: string) => {
    const online = await getNetworkOnlineStatus();
    if (!online) {
      await enqueuePortalOutbox({kind: 'resetPassword', targetMemberPk: memberId});
      await onOutboxChange?.();
      return;
    }
    try {
      await portalAdminResetMemberPassword(token, memberId);
    } catch (err) {
      if (isLikelyNetworkError(err)) {
        await enqueuePortalOutbox({kind: 'resetPassword', targetMemberPk: memberId});
        await onOutboxChange?.();
        return;
      }
      throw err;
    }
  };

  const handleSetPortalPassword = async (memberId: string, newPassword: string) => {
    const online = await getNetworkOnlineStatus();
    if (!online) {
      await enqueuePortalOutbox({kind: 'setPassword', targetMemberPk: memberId, newPassword});
      await onOutboxChange?.();
      return;
    }
    try {
      await portalAdminSetMemberPassword(token, memberId, newPassword);
    } catch (err) {
      if (isLikelyNetworkError(err)) {
        await enqueuePortalOutbox({kind: 'setPassword', targetMemberPk: memberId, newPassword});
        await onOutboxChange?.();
        return;
      }
      throw err;
    }
  };

  const handleSavePayment = async (payment: AdaPayment) => {
    const stamped = stampRecordFieldTimestamps(
      payment,
      undefined,
      payment.createdAt || new Date().toISOString()
    );
    await persistMutation('payments', stamped, stamped.id, {preserveExistingMedia: false});
    setPayments((prev) => [stripPaymentMedia(stamped), ...prev]);
  };

  const handleUpdatePaymentStatus = async (
    paymentId: string,
    status: PaymentApprovalStatus,
    reviewerRole?: string
  ) => {
    const existing = payments.find((p) => p.id === paymentId);
    if (!existing) return;
    const updated: AdaPayment = stampRecordFieldTimestamps(
      {
        ...existing,
        status,
        reviewerRole: reviewerRole ?? existing.reviewerRole,
      },
      existing
    );
    await persistMutation('payments', updated, updated.id, {preserveExistingMedia: true});
    setPayments((prev) => prev.map((p) => (p.id === paymentId ? stripPaymentMedia(updated) : p)));
  };

  const handleSavePenalty = async (penalty: AdaPenalty) => {
    const stamped = stampRecordFieldTimestamps(
      penalty,
      undefined,
      penalty.createdAt || new Date().toISOString()
    );
    await persistMutation('penalties', stamped);
    setPenalties((prev) => [stamped, ...prev]);
  };

  const handleMarkPenaltyPaid = async (penaltyId: string) => {
    const existing = penalties.find((p) => p.id === penaltyId);
    if (!existing) return;
    const updated: AdaPenalty = stampRecordFieldTimestamps(
      {...existing, status: 'Paid', paidDate: todayIsoDate()},
      existing
    );
    await persistMutation('penalties', updated);
    setPenalties((prev) => prev.map((p) => (p.id === penaltyId ? updated : p)));
  };

  const handleSaveExpense = async (expense: AdaExpense) => {
    const stamped = stampRecordFieldTimestamps(
      expense,
      undefined,
      expense.createdAt || new Date().toISOString()
    );
    await persistMutation('expenses', stamped);
    setExpenses((prev) => [stamped, ...prev]);
  };

  const handleUpdateMemberCompliance = async (
    memberId: string,
    patch: Partial<AdaMember>
  ) => {
    const existing = members.find((m) => m.id === memberId);
    if (!existing) return;
    const updated: AdaMember = stampRecordFieldTimestamps({...existing, ...patch}, existing);
    await persistMutation('members', updated, updated.id, {preserveExistingMedia: true});
    setMembers((prev) =>
      prev.map((m) => (m.id === memberId ? stripMemberMedia(updated) : m))
    );
  };

  const handleSaveTrip = async (trip: AdaTrip) => {
    const stamped = stampRecordFieldTimestamps(
      trip,
      undefined,
      trip.createdAt || new Date().toISOString()
    );
    await persistMutation('trips', stamped);
    setTrips((prev) => [stamped, ...prev]);
  };

  const handleUpdateTripStatus = async (tripId: string, status: TripStatus) => {
    const existing = trips.find((t) => t.id === tripId);
    if (!existing) return;
    const updated: AdaTrip = stampRecordFieldTimestamps(
      {
        ...existing,
        status,
        completedDate: status === 'Completed' ? todayIsoDate() : existing.completedDate,
      },
      existing
    );
    await persistMutation('trips', updated);
    setTrips((prev) => prev.map((t) => (t.id === tripId ? updated : t)));
  };

  const handleSaveMutualAid = async (payout: AdaMutualAidPayout) => {
    const stamped = stampRecordFieldTimestamps(
      payout,
      undefined,
      payout.createdAt || new Date().toISOString()
    );
    await persistMutation('mutualAid', stamped);
    setMutualAid((prev) => [stamped, ...prev]);
  };

  const handleMarkMutualAidPaid = async (payoutId: string) => {
    const existing = mutualAid.find((p) => p.id === payoutId);
    if (!existing) return;
    const updated: AdaMutualAidPayout = stampRecordFieldTimestamps(
      {...existing, status: 'Paid', paidDate: todayIsoDate()},
      existing
    );
    await persistMutation('mutualAid', updated);
    setMutualAid((prev) => prev.map((p) => (p.id === payoutId ? updated : p)));
  };

  const handleSaveIncident = async (incident: AdaIncidentAdvance) => {
    const stamped = stampRecordFieldTimestamps(
      incident,
      undefined,
      incident.createdAt || new Date().toISOString()
    );
    await persistMutation('incidents', stamped);
    setIncidents((prev) => [stamped, ...prev]);
  };

  const handleMarkIncidentSettled = async (incidentId: string) => {
    const existing = incidents.find((i) => i.id === incidentId);
    if (!existing) return;
    const updated: AdaIncidentAdvance = stampRecordFieldTimestamps(
      {
        ...existing,
        status: 'Settled',
        settledDate: todayIsoDate(),
      },
      existing
    );
    await persistMutation('incidents', updated);
    setIncidents((prev) => prev.map((i) => (i.id === incidentId ? updated : i)));
  };

  const handleSaveSettings = async (next: AdaSettings, preserveExistingMedia = true) => {
    const localMedia = await getCachedMediaRecord<SettingsMediaPayload>('settings', 'primary');
    const hydratedPrev = hydrateSettingsWithMedia(settings, localMedia);
    const stamped = stampRecordFieldTimestamps(next, hydratedPrev);
    await persistMutation('settings', stamped, 'primary', {preserveExistingMedia});
    if (stamped.holidayTheme && isValidHolidayTheme(stamped.holidayTheme)) {
      saveHolidayThemeToStorage(stamped.holidayTheme);
    }
    setSettings(stamped);
  };

  const handleBuildBackup = (): AdaFullBackup => ({
    schemaVersion: 3,
    exportedAt: new Date().toISOString(),
    app: 'ADA-System',
    settings,
    members,
    payments,
    penalties,
    expenses,
    trips,
    mutualAid,
    incidents,
  });

  const handleRestoreBackup = async () => {
    throw new Error('Restore full backup from the offline desktop office application.');
  };

  const handleResetDemoData = async () => {
    throw new Error('Demo reset is only available from the offline desktop application.');
  };

  const navigate = (view: AdaView) => {
    if (view !== 'payments') setPaymentsInitialFilter('All');
    setActiveView(view);
    setMobileMenuOpen(false);
  };

  const currentNavTitle = useMemo(() => {
    const item = NAV_CONFIG.find((n) => n.id === activeView);
    return item ? translate(language, item.labelKey) : '';
  }, [activeView, language]);

  const isDark = settings.theme === 'dark';
  const holidayTheme = isValidHolidayTheme(settings.holidayTheme)
    ? settings.holidayTheme
    : getSavedHolidayTheme();
  const ecTodayLabel =
    settings.showEthiopianCalendar !== false
      ? formatEthiopianDate(todayIsoDate(), language)
      : '';

  const viewFallback = (
    <div className="ada-surface flex items-center justify-center rounded-xl border p-12">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#0B2C5D] border-t-transparent" />
    </div>
  );

  return (
    <div
      data-holiday-theme={holidayTheme}
      className="ada-canvas-bg relative flex min-h-screen"
    >
      <HolidayAtmosphereOverlay theme={holidayTheme} />
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/60 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside
        className={`ada-themed-sidebar no-print fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r transition-transform duration-150 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="grid h-1 shrink-0 grid-cols-3">
          <div className="bg-[#078930]" />
          <div className="bg-[#FCDD09]" />
          <div className="bg-[#DA121A]" />
        </div>

        <div className="ada-themed-brand flex items-center justify-between border-b border-white/15 px-4 py-3.5 text-white">
          <button
            type="button"
            onClick={() => navigate('overview')}
            className="flex items-center gap-3 text-left min-w-0"
          >
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full border-2 border-amber-300/80 bg-white shadow-xs">
              <img
                src={settings.logoDataUrl || ASSOCIATION_LOGO_PATH}
                alt={settings.associationName}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <p className="font-display text-[11px] font-bold uppercase leading-tight tracking-wide text-white">
                {settings.associationName}
              </p>
              <p className="truncate text-[10px] font-medium text-amber-200/90">
                {translatePortal(language, 'cloudOfficeSubtitle')}
              </p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="rounded-md p-1 text-amber-200 hover:bg-white/10 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_CONFIG.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-active={isActive ? 'true' : 'false'}
                onClick={() => navigate(item.id)}
                className="ada-themed-nav-item flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-xs font-medium whitespace-nowrap shrink-0"
              >
                <span className="inline-flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0 opacity-85" />
                  <span>{translate(language, item.labelKey)}</span>
                </span>
                {item.id === 'payments' && pendingPaymentsCount > 0 && (
                  <span
                    className={`font-mono text-[11px] font-bold tabular-nums ${
                      isActive ? 'text-amber-300' : 'text-amber-500'
                    }`}
                  >
                    {pendingPaymentsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <HolidaySidebarCard theme={holidayTheme} lang={language} />

        <div className="ada-themed-footer border-t p-4 text-xs">
          <div className="flex items-center gap-2.5">
            <div className="ada-themed-brand flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-amber-300">
              {userInitials}
            </div>
            <div className="min-w-0">
              <p className="truncate font-semibold">{currentMember.fullName}</p>
              <p className="truncate text-[11px] opacity-75">
                {currentMember.memberId} · {translateRole(language, currentMember.role)}
              </p>
            </div>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="ada-themed-header no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-1.5 opacity-80 hover:bg-black/10 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-xs truncate">
              <span className="font-display text-sm font-bold truncate">
                {currentNavTitle}
              </span>
              {ecTodayLabel && (
                <span className="hidden md:inline font-semibold text-[11px] opacity-90">
                  ({ecTodayLabel})
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isOffline && (
              <span className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-200">
                <WifiOff className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">
                  {translatePortal(language, 'offlineModeBadge')}
                </span>
              </span>
            )}
            {pendingOutboxCount > 0 && (
              <button
                type="button"
                disabled={refreshing}
                onClick={async () => {
                  setRefreshing(true);
                  try {
                    await onRefresh();
                  } finally {
                    setRefreshing(false);
                  }
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-sky-300 bg-sky-50 px-2.5 py-1.5 text-[11px] font-semibold text-[#0B2C5D] hover:bg-sky-100 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-200"
              >
                <CloudUpload className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {translatePortal(language, 'pendingSyncBadge', {count: pendingOutboxCount})}
                </span>
              </button>
            )}
            <AmharicKeyboardToggle compact />

            <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <Globe className="h-3.5 w-3.5 text-[#034EA2] dark:text-sky-400" />
              <select
                aria-label={translatePortal(language, 'languageLabel')}
                value={language}
                onChange={(e) => onLanguageChange(e.target.value as LanguageCode)}
                className="bg-transparent text-xs font-semibold text-slate-800 outline-none dark:text-slate-100"
              >
                {PORTAL_LANGUAGE_OPTIONS.map((opt) => (
                  <option
                    key={opt.code}
                    value={opt.code}
                    className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {opt.nativeLabel}
                  </option>
                ))}
                {LANGUAGE_OPTIONS.filter(
                  (o) => !PORTAL_LANGUAGE_OPTIONS.some((p) => p.code === o.code)
                ).map((opt) => (
                  <option
                    key={opt.code}
                    value={opt.code}
                    className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {opt.nativeLabel}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={() => handleSaveSettings({...settings, theme: isDark ? 'light' : 'dark'})}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300"
            >
              {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>

            <button
              type="button"
              disabled={refreshing}
              onClick={async () => {
                setRefreshing(true);
                try {
                  await onRefresh();
                } finally {
                  setRefreshing(false);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{translatePortal(language, 'refreshBtn')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPaymentsInitialFilter('Pending');
                setActiveView('payments');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Bell className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              <span className="font-mono font-semibold tabular-nums">{pendingPaymentsCount}</span>
            </button>

            <button
              type="button"
              onClick={onOpenChangePassword}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <KeyRound className="h-3.5 w-3.5 text-[#034EA2] dark:text-sky-400" />
              <span className="hidden xl:inline">
                {translatePortal(language, 'passwordShortBtn')}
              </span>
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-red-50 hover:text-red-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{translatePortal(language, 'signOutBtn')}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-[1320px] space-y-4">
            {initialWorkspace.mustChangePassword && (
              <div className="no-print flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200 sm:flex-row sm:items-center sm:justify-between">
                <span>{translatePortal(language, 'defaultPinOfficeBanner')}</span>
                <button
                  type="button"
                  onClick={onOpenChangePassword}
                  className="shrink-0 rounded-lg bg-[#0B2C5D] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  {translatePortal(language, 'changePasswordBtn')}
                </button>
              </div>
            )}

            <HolidayViewBanner
              theme={holidayTheme}
              context={activeView}
              lang={language}
            />

            {activeView === 'overview' && (
              <AdaOverviewView
                settings={activeSettings}
                members={members}
                payments={payments}
                expenses={expenses}
                onNavigate={navigate}
                onOpenRecordPayment={() => {
                  setPaymentsInitialFilter('All');
                  setPaymentPrefill(null);
                  setOpenCreatePaymentOnMount(true);
                  setActiveView('payments');
                }}
              />
            )}

            <Suspense fallback={viewFallback}>
              {activeView === 'members' && (
                <AdaMembersView
                  settings={activeSettings}
                  members={members}
                  payments={payments}
                  penalties={penalties}
                  onAddMember={handleAddMember}
                  onUpdateMember={handleUpdateMember}
                  onBulkAddMembers={handleBulkAddMembers}
                  onArchiveMember={handleArchiveMember}
                  onUpdateMemberRole={handleUpdateMemberRole}
                  onResetPortalPin={handleResetPortalPin}
                  onSetPortalPassword={handleSetPortalPassword}
                  onHydrateMember={handleHydrateMember}
                  onHydrateSettings={handleHydrateSettings}
                />
              )}

              {activeView === 'fleet' && (
                <AdaFleetInsuranceView
                  settings={activeSettings}
                  members={members}
                  payments={payments}
                  onUpdateMemberCompliance={handleUpdateMemberCompliance}
                />
              )}

              {activeView === 'trips' && (
                <AdaTripsView
                  settings={activeSettings}
                  trips={trips}
                  members={members}
                  onSaveTrip={handleSaveTrip}
                  onUpdateTripStatus={handleUpdateTripStatus}
                />
              )}

              {activeView === 'incidents' && (
                <AdaIncidentsView
                  settings={activeSettings}
                  incidents={incidents}
                  members={members}
                  onSaveIncident={handleSaveIncident}
                  onMarkSettled={handleMarkIncidentSettled}
                />
              )}

              {activeView === 'mutual-aid' && (
                <AdaMutualAidView
                  settings={activeSettings}
                  payouts={mutualAid}
                  members={members}
                  onSavePayout={handleSaveMutualAid}
                  onMarkPaid={handleMarkMutualAidPaid}
                />
              )}

              {activeView === 'deleted-members' && (
                <AdaDeletedMembersView
                  settings={activeSettings}
                  members={members}
                  onRestoreMember={handleRestoreMember}
                />
              )}

              {activeView === 'payments' && (
                <AdaPaymentsView
                  settings={activeSettings}
                  payments={payments}
                  members={members}
                  initialFilter={paymentsInitialFilter}
                  openCreateOnMount={openCreatePaymentOnMount}
                  prefill={paymentPrefill}
                  onConsumeCreateFlag={() => {
                    setOpenCreatePaymentOnMount(false);
                    setPaymentPrefill(null);
                  }}
                  onSavePayment={handleSavePayment}
                  onUpdateStatus={handleUpdatePaymentStatus}
                  onHydratePayment={handleHydratePayment}
                  onHydrateSettings={handleHydrateSettings}
                />
              )}

              {activeView === 'overdue' && (
                <AdaOverdueView
                  settings={activeSettings}
                  members={members}
                  payments={payments}
                  onCollectOverdue={(memberId, totalDue, daysLate) => {
                    setPaymentsInitialFilter('All');
                    setPaymentPrefill({
                      memberId,
                      amount: totalDue,
                      categoryId: 'cat_in_monthly',
                      coveredMonths: [currentMonthIso()],
                      note: `Monthly dues + ${daysLate}d late charge`,
                    });
                    setOpenCreatePaymentOnMount(true);
                    setActiveView('payments');
                  }}
                />
              )}

              {activeView === 'penalties' && (
                <AdaPenaltiesView
                  settings={activeSettings}
                  penalties={penalties}
                  members={members}
                  onSavePenalty={handleSavePenalty}
                  onMarkPaid={handleMarkPenaltyPaid}
                />
              )}

              {activeView === 'ledger' && (
                <AdaLedgerView
                  settings={activeSettings}
                  payments={payments}
                  expenses={expenses}
                  members={members}
                  onSaveExpense={handleSaveExpense}
                />
              )}

              {activeView === 'reports' && (
                <AdaReportsView
                  settings={activeSettings}
                  members={members}
                  payments={payments}
                  penalties={penalties}
                  expenses={expenses}
                />
              )}

              {activeView === 'how-to-use' && <AdaHowToUseView settings={activeSettings} />}

              {activeView === 'settings' && (
                <AdaSettingsView
                  settings={activeSettings}
                  onSaveSettings={async (next) => {
                    await handleSaveSettings(next, false);
                    if (next.language) {
                      onLanguageChange(next.language);
                    }
                  }}
                  onBuildBackup={handleBuildBackup}
                  onRestoreBackup={handleRestoreBackup}
                  onResetDemoData={handleResetDemoData}
                  onHydrateSettings={handleHydrateSettings}
                />
              )}
            </Suspense>

            <ThemeSectionDivider theme={holidayTheme} className="mt-6" />
          </div>
        </main>
      </div>

      {(syncingDelta || mediaSyncProgress?.active) && (
        <div className="no-print pointer-events-none fixed bottom-3 right-3 z-30 rounded-full border border-sky-200 bg-white/95 px-3 py-1 text-[11px] font-medium text-[#0B2C5D] shadow-md backdrop-blur dark:border-sky-800 dark:bg-slate-900/95 dark:text-sky-200">
          {mediaSyncProgress?.active
            ? `Syncing offline images (${mediaSyncProgress.imagesCached})...`
            : 'Checking for updates...'}
        </div>
      )}
    </div>
  );
};
