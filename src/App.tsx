import {useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  BookOpen,
  Clock,
  CreditCard,
  HandHeart,
  LayoutDashboard,
  Lock,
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
import {AmharicKeyboardToggle, AmharicTypingProvider} from './components/AmharicInput';
import {
  HolidayAtmosphereOverlay,
  HolidaySidebarCard,
  HolidayViewBanner,
  resolveHolidayTheme,
} from './components/HolidayThemeSystem';
import {LoginScreen} from './components/LoginScreen';
import {PWAInstallButton} from './components/PWAInstallButton';
import {
  applyCloudSnapshotToLocal,
  bulkPutAda,
  enqueueBulkSyncItems,
  enqueueSyncItem,
  exportFullAdaBackupFromDb,
  getSyncQueueCount,
  importAdaBackup,
  initAndLoadAdaDb,
  putAda,
  resetAdaToDemo,
  type ImportAdaBackupOptions,
  type LoadedAdaState,
} from './db/adaDb';
import {DEFAULT_ADA_SETTINGS} from './db/adaSeed';
import {
  flushSyncQueueToSupabase,
  isSupabaseSyncConfigured,
  pullSnapshotFromSupabase,
  pushFullSnapshotToSupabase,
} from './db/supabaseSync';
import {useOnlineStatus} from './hooks/useOnlineStatus';
import {translate, type TranslationKey} from './i18n/translations';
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
  PaymentApprovalStatus,
  TripStatus,
} from './types/ada';
import {formatEthiopianDate} from './utils/ethiopianCalendar';
import {currentMonthIso, nextAvailableAdaMemberId, todayIsoDate} from './utils/formatters';
import {ASSOCIATION_LOGO_PATH} from './utils/idCardExport';
import {mergeRecordFields, stampRecordFieldTimestamps} from './utils/syncMerge';
import {AdaDeletedMembersView} from './views/ada/AdaDeletedMembersView';
import {AdaFleetInsuranceView} from './views/ada/AdaFleetInsuranceView';
import {AdaHowToUseView} from './views/ada/AdaHowToUseView';
import {AdaIncidentsView} from './views/ada/AdaIncidentsView';
import {AdaLedgerView} from './views/ada/AdaLedgerView';
import {AdaMembersView} from './views/ada/AdaMembersView';
import {AdaMutualAidView} from './views/ada/AdaMutualAidView';
import {AdaOverdueView} from './views/ada/AdaOverdueView';
import {AdaOverviewView} from './views/ada/AdaOverviewView';
import {AdaPaymentsView} from './views/ada/AdaPaymentsView';
import {AdaPenaltiesView} from './views/ada/AdaPenaltiesView';
import {AdaReportsView} from './views/ada/AdaReportsView';
import {AdaSettingsView} from './views/ada/AdaSettingsView';
import {AdaTripsView} from './views/ada/AdaTripsView';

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

export default function App() {
  const isOnline = useOnlineStatus();
  const [isLoading, setIsLoading] = useState(true);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [activeView, setActiveView] = useState<AdaView>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [settings, setSettings] = useState<AdaSettings>(DEFAULT_ADA_SETTINGS);
  const [members, setMembers] = useState<AdaMember[]>([]);
  const [payments, setPayments] = useState<AdaPayment[]>([]);
  const [penalties, setPenalties] = useState<AdaPenalty[]>([]);
  const [expenses, setExpenses] = useState<AdaExpense[]>([]);
  const [trips, setTrips] = useState<AdaTrip[]>([]);
  const [mutualAid, setMutualAid] = useState<AdaMutualAidPayout[]>([]);
  const [incidents, setIncidents] = useState<AdaIncidentAdvance[]>([]);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [isHeaderSyncing, setIsHeaderSyncing] = useState(false);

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
    if (settings.theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [settings.theme]);

  useEffect(() => {
    document.documentElement.lang = settings.language || 'en';
  }, [settings.language]);

  const refreshPendingSyncCount = async () => {
    try {
      const count = await getSyncQueueCount();
      setPendingSyncCount(count);
    } catch {
      // ignore IndexedDB count read failures
    }
  };

  useEffect(() => {
    let active = true;
    initAndLoadAdaDb().then(async (state) => {
      if (!active) return;
      setSettings(state.settings);
      setMembers(state.members);
      setPayments(state.payments);
      setPenalties(state.penalties);
      setExpenses(state.expenses);
      setTrips(state.trips);
      setMutualAid(state.mutualAid);
      setIncidents(state.incidents);
      await refreshPendingSyncCount();
      if (active) setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const syncInFlightRef = useRef(false);
  const lastBgPullAtRef = useRef(0);

  const applyMergedState = (mergedState: LoadedAdaState) => {
    setSettings(mergedState.settings);
    setMembers(mergedState.members);
    setPayments(mergedState.payments);
    setPenalties(mergedState.penalties);
    setExpenses(mergedState.expenses);
    setTrips(mergedState.trips);
    setMutualAid(mergedState.mutualAid);
    setIncidents(mergedState.incidents);
  };

  const triggerBackgroundSync = async (activeSettings: AdaSettings) => {
    await refreshPendingSyncCount();
    if (!isOnline || activeSettings.autoSyncOnline === false) return;
    if (!isSupabaseSyncConfigured(activeSettings)) return;
    if (syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    try {
      await flushSyncQueueToSupabase(activeSettings);
    } catch (err) {
      console.warn('Background Supabase sync deferred:', err);
    } finally {
      syncInFlightRef.current = false;
      await refreshPendingSyncCount();
    }
  };

  useEffect(() => {
    if (
      isLoading ||
      !isOnline ||
      settings.autoSyncOnline === false ||
      !isSupabaseSyncConfigured(settings)
    ) {
      return;
    }

    const runAutoSync = async () => {
      if (syncInFlightRef.current) return;
      syncInFlightRef.current = true;
      try {
        await flushSyncQueueToSupabase(settings);
        const nowMs = Date.now();
        if (nowMs - lastBgPullAtRef.current >= 30_000) {
          lastBgPullAtRef.current = nowMs;
          const snapshot = await pullSnapshotFromSupabase(settings);
          const mergedState = await applyCloudSnapshotToLocal(snapshot, settings);
          applyMergedState(mergedState);
          await flushSyncQueueToSupabase(mergedState.settings);
        }
      } catch (err) {
        console.warn('Online sync flush deferred:', err);
      } finally {
        syncInFlightRef.current = false;
        await refreshPendingSyncCount();
      }
    };

    void runAutoSync();
    const intervalId = window.setInterval(() => {
      void runAutoSync();
    }, 45_000);
    const handleOnlineOrFocus = () => {
      void runAutoSync();
    };
    window.addEventListener('online', handleOnlineOrFocus);
    window.addEventListener('focus', handleOnlineOrFocus);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('online', handleOnlineOrFocus);
      window.removeEventListener('focus', handleOnlineOrFocus);
    };
  }, [
    isLoading,
    isOnline,
    settings.autoSyncOnline,
    settings.supabaseUrl,
    settings.supabaseAnonKey,
    settings.supabaseSyncKey,
  ]);

  const pendingPaymentsCount = useMemo(
    () => payments.filter((p) => p.status === 'Pending').length,
    [payments]
  );

  const currentDateLabel = useMemo(
    () =>
      new Date().toLocaleDateString('en-US', {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }),
    []
  );

  const userInitials = useMemo(
    () =>
      settings.currentUserName
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map((n) => Array.from(n)[0] || '')
        .slice(0, 2)
        .join('')
        .toUpperCase() || 'AD',
    [settings.currentUserName]
  );

  // Handlers (always persist offline first with field-level timestamps, queue for Supabase upload, flush when online)
  const handleAddMember = async (member: AdaMember) => {
    const stamped = stampRecordFieldTimestamps(
      member,
      undefined,
      member.createdAt || new Date().toISOString()
    );
    await putAda('members', stamped);
    await enqueueSyncItem('members', stamped.id, stamped);
    setMembers((prev) => [...prev, stamped]);
    void triggerBackgroundSync(settings);
  };

  const handleBulkAddMembers = async (newMembers: AdaMember[]) => {
    const stampedMembers = newMembers.map((m) =>
      stampRecordFieldTimestamps(m, undefined, m.createdAt || new Date().toISOString())
    );
    await bulkPutAda('members', stampedMembers);
    await enqueueBulkSyncItems('members', stampedMembers);
    setMembers((prev) => [...prev, ...stampedMembers]);
    void triggerBackgroundSync(settings);
  };

  const handleUpdateMember = async (updated: AdaMember) => {
    const existing = members.find((m) => m.id === updated.id);
    const stamped = existing
      ? updated.fieldTimestamps
        ? mergeRecordFields(existing, updated)
        : stampRecordFieldTimestamps(updated, existing)
      : stampRecordFieldTimestamps(
          updated,
          undefined,
          updated.createdAt || new Date().toISOString()
        );
    await putAda('members', stamped);
    await enqueueSyncItem('members', stamped.id, stamped);
    setMembers((prev) => prev.map((m) => (m.id === stamped.id ? stamped : m)));
    void triggerBackgroundSync(settings);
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
    await putAda('members', archived);
    await enqueueSyncItem('members', archived.id, archived);
    setMembers((prev) => prev.map((m) => (m.id === id ? archived : m)));
    void triggerBackgroundSync(settings);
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
    await putAda('members', restored);
    await enqueueSyncItem('members', restored.id, restored);
    setMembers((prev) => prev.map((m) => (m.id === id ? restored : m)));
    void triggerBackgroundSync(settings);
  };

  const handleUpdateMemberRole = async (memberId: string, nextRole: string) => {
    const existing = members.find((m) => m.id === memberId);
    if (!existing) return;
    const updated: AdaMember = stampRecordFieldTimestamps(
      {...existing, role: nextRole},
      existing
    );
    await putAda('members', updated);
    await enqueueSyncItem('members', updated.id, updated);
    setMembers((prev) => prev.map((m) => (m.id === memberId ? updated : m)));
    void triggerBackgroundSync(settings);
  };

  const handleResetPortalPin = async (memberId: string) => {
    await enqueueSyncItem('resetPin', memberId, {memberId});
    void triggerBackgroundSync(settings);
  };

  const handleSavePayment = async (payment: AdaPayment) => {
    const stamped = stampRecordFieldTimestamps(
      payment,
      undefined,
      payment.createdAt || new Date().toISOString()
    );
    await putAda('payments', stamped);
    await enqueueSyncItem('payments', stamped.id, stamped);
    setPayments((prev) => [stamped, ...prev]);
    void triggerBackgroundSync(settings);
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
    await putAda('payments', updated);
    await enqueueSyncItem('payments', updated.id, updated);
    setPayments((prev) => prev.map((p) => (p.id === paymentId ? updated : p)));
    void triggerBackgroundSync(settings);
  };

  const handleSavePenalty = async (penalty: AdaPenalty) => {
    const stamped = stampRecordFieldTimestamps(
      penalty,
      undefined,
      penalty.createdAt || new Date().toISOString()
    );
    await putAda('penalties', stamped);
    await enqueueSyncItem('penalties', stamped.id, stamped);
    setPenalties((prev) => [stamped, ...prev]);
    void triggerBackgroundSync(settings);
  };

  const handleMarkPenaltyPaid = async (penaltyId: string) => {
    const existing = penalties.find((p) => p.id === penaltyId);
    if (!existing) return;
    const updated: AdaPenalty = stampRecordFieldTimestamps(
      {
        ...existing,
        status: 'Paid',
        paidDate: todayIsoDate(),
      },
      existing
    );
    await putAda('penalties', updated);
    await enqueueSyncItem('penalties', updated.id, updated);
    setPenalties((prev) => prev.map((p) => (p.id === penaltyId ? updated : p)));
    void triggerBackgroundSync(settings);
  };

  const handleSaveExpense = async (expense: AdaExpense) => {
    const stamped = stampRecordFieldTimestamps(
      expense,
      undefined,
      expense.createdAt || new Date().toISOString()
    );
    await putAda('expenses', stamped);
    await enqueueSyncItem('expenses', stamped.id, stamped);
    setExpenses((prev) => [stamped, ...prev]);
    void triggerBackgroundSync(settings);
  };

  const handleUpdateMemberCompliance = async (
    memberId: string,
    patch: Partial<AdaMember>
  ) => {
    const existing = members.find((m) => m.id === memberId);
    if (!existing) return;
    const updated: AdaMember = stampRecordFieldTimestamps({...existing, ...patch}, existing);
    await putAda('members', updated);
    await enqueueSyncItem('members', updated.id, updated);
    setMembers((prev) => prev.map((m) => (m.id === memberId ? updated : m)));
    void triggerBackgroundSync(settings);
  };

  const handleSaveTrip = async (trip: AdaTrip) => {
    const stamped = stampRecordFieldTimestamps(
      trip,
      undefined,
      trip.createdAt || new Date().toISOString()
    );
    await putAda('trips', stamped);
    await enqueueSyncItem('trips', stamped.id, stamped);
    setTrips((prev) => [stamped, ...prev]);
    void triggerBackgroundSync(settings);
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
    await putAda('trips', updated);
    await enqueueSyncItem('trips', updated.id, updated);
    setTrips((prev) => prev.map((t) => (t.id === tripId ? updated : t)));
    void triggerBackgroundSync(settings);
  };

  const handleSaveMutualAid = async (payout: AdaMutualAidPayout) => {
    const stamped = stampRecordFieldTimestamps(
      payout,
      undefined,
      payout.createdAt || new Date().toISOString()
    );
    await putAda('mutualAid', stamped);
    await enqueueSyncItem('mutualAid', stamped.id, stamped);
    setMutualAid((prev) => [stamped, ...prev]);
    void triggerBackgroundSync(settings);
  };

  const handleMarkMutualAidPaid = async (payoutId: string) => {
    const existing = mutualAid.find((p) => p.id === payoutId);
    if (!existing) return;
    const updated: AdaMutualAidPayout = stampRecordFieldTimestamps(
      {
        ...existing,
        status: 'Paid',
        paidDate: todayIsoDate(),
      },
      existing
    );
    await putAda('mutualAid', updated);
    await enqueueSyncItem('mutualAid', updated.id, updated);
    setMutualAid((prev) => prev.map((p) => (p.id === payoutId ? updated : p)));
    void triggerBackgroundSync(settings);
  };

  const handleSaveIncident = async (incident: AdaIncidentAdvance) => {
    const stamped = stampRecordFieldTimestamps(
      incident,
      undefined,
      incident.createdAt || new Date().toISOString()
    );
    await putAda('incidents', stamped);
    await enqueueSyncItem('incidents', stamped.id, stamped);
    setIncidents((prev) => [stamped, ...prev]);
    void triggerBackgroundSync(settings);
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
    await putAda('incidents', updated);
    await enqueueSyncItem('incidents', updated.id, updated);
    setIncidents((prev) => prev.map((i) => (i.id === incidentId ? updated : i)));
    void triggerBackgroundSync(settings);
  };

  const handlePushAllToSupabase = async (
    settingsOverride?: AdaSettings,
    onProgress?: (msg: string) => void
  ) => {
    const activeSettings = settingsOverride
      ? stampRecordFieldTimestamps(settingsOverride, settings)
      : settings;
    syncInFlightRef.current = true;
    try {
      const res = await pushFullSnapshotToSupabase(
        {
          settings: activeSettings,
          members,
          payments,
          penalties,
          expenses,
          trips,
          mutualAid,
          incidents,
        },
        onProgress
      );
      onProgress?.('Merging latest updates from other devices...');
      const snapshot = await pullSnapshotFromSupabase(activeSettings);
      const mergedState = await applyCloudSnapshotToLocal(snapshot, {
        ...activeSettings,
        lastSyncedAt: res.syncedAt,
      });
      applyMergedState(mergedState);
      await flushSyncQueueToSupabase(mergedState.settings);
      return res;
    } finally {
      syncInFlightRef.current = false;
      await refreshPendingSyncCount();
    }
  };

  const handleSaveSettings = async (next: AdaSettings, skipSync = false) => {
    const configChanged =
      next.supabaseUrl !== settings.supabaseUrl ||
      next.supabaseAnonKey !== settings.supabaseAnonKey ||
      next.supabaseSyncKey !== settings.supabaseSyncKey;
    const needsInitialFullPush =
      !skipSync &&
      isSupabaseSyncConfigured(next) &&
      isOnline &&
      next.autoSyncOnline !== false &&
      (!next.lastSyncedAt || configChanged);

    const stampedSettings = stampRecordFieldTimestamps(next, settings);

    await putAda('settings', stampedSettings);
    await enqueueSyncItem('settings', 'primary', stampedSettings);
    await refreshPendingSyncCount();
    setSettings(stampedSettings);

    if (skipSync) return;

    if (needsInitialFullPush) {
      void handlePushAllToSupabase(stampedSettings).catch((err) => {
        console.warn('Initial Supabase full push deferred:', err);
      });
    } else {
      void triggerBackgroundSync(stampedSettings);
    }
  };

  const handlePullFromSupabase = async (settingsOverride?: AdaSettings) => {
    const activeSettings = settingsOverride ?? settings;
    syncInFlightRef.current = true;
    try {
      const snapshot = await pullSnapshotFromSupabase(activeSettings);
      const mergedState = await applyCloudSnapshotToLocal(snapshot, activeSettings);
      applyMergedState(mergedState);
      await flushSyncQueueToSupabase(mergedState.settings);
    } finally {
      syncInFlightRef.current = false;
      await refreshPendingSyncCount();
    }
  };

  const handleQuickHeaderSync = async () => {
    if (!isOnline || !isSupabaseSyncConfigured(settings) || syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    setIsHeaderSyncing(true);
    try {
      await flushSyncQueueToSupabase(settings);
      const snapshot = await pullSnapshotFromSupabase(settings);
      const mergedState = await applyCloudSnapshotToLocal(snapshot, settings);
      applyMergedState(mergedState);
      await flushSyncQueueToSupabase(mergedState.settings);
      lastBgPullAtRef.current = Date.now();
    } catch (err) {
      console.warn('Header quick sync deferred:', err);
    } finally {
      syncInFlightRef.current = false;
      setIsHeaderSyncing(false);
      await refreshPendingSyncCount();
    }
  };

  const handleToggleTheme = async () => {
    const nextTheme = settings.theme === 'dark' ? 'light' : 'dark';
    await handleSaveSettings({...settings, theme: nextTheme});
  };

  const handleBuildBackup = async (): Promise<AdaFullBackup> =>
    exportFullAdaBackupFromDb();

  const handleRestoreBackup = async (
    backup: AdaFullBackup,
    options?: ImportAdaBackupOptions
  ): Promise<LoadedAdaState> => {
    const state = await importAdaBackup(backup, options);
    applyMergedState(state);
    await refreshPendingSyncCount();
    return state;
  };

  const handleResetDemoData = async () => {
    const state = await resetAdaToDemo();
    applyMergedState(state);
    await refreshPendingSyncCount();
  };

  const navigate = (view: AdaView) => {
    if (view !== 'payments') {
      setPaymentsInitialFilter('All');
    }
    setActiveView(view);
    setMobileMenuOpen(false);
  };

  const openPendingPaymentsShortcut = () => {
    setPaymentsInitialFilter('Pending');
    setActiveView('payments');
    setMobileMenuOpen(false);
  };

  const handleCollectOverduePayment = (memberId: string, totalDue: number, daysLate: number) => {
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
  };

  const currentNavTitle = useMemo(() => {
    const item = NAV_CONFIG.find((n) => n.id === activeView);
    return item ? translate(settings.language, item.labelKey) : '';
  }, [activeView, settings.language]);

  const isDark = settings.theme === 'dark';
  const holidayTheme = resolveHolidayTheme(settings.holidayTheme);
  const ecTodayLabel =
    settings.showEthiopianCalendar !== false
      ? formatEthiopianDate(todayIsoDate(), settings.language)
      : '';

  if (!isLoading && settings.requireLogin !== false && !isUnlocked) {
    return (
      <AmharicTypingProvider>
        <LoginScreen settings={settings} onUnlock={() => setIsUnlocked(true)} />
      </AmharicTypingProvider>
    );
  }

  return (
    <AmharicTypingProvider>
    <div
      data-holiday-theme={holidayTheme}
      className="ada-canvas-bg relative flex min-h-screen text-slate-900 dark:text-slate-100"
    >
      <HolidayAtmosphereOverlay theme={holidayTheme} />
      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/60 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-300/80 bg-[#F3F6FB] transition-transform duration-150 dark:border-slate-800 dark:bg-[#0B1220] lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Ethiopian tri-color accent hairline */}
        <div className="grid h-1 shrink-0 grid-cols-3">
          <div className="bg-[#078930]" />
          <div className="bg-[#FCDD09]" />
          <div className="bg-[#DA121A]" />
        </div>

        {/* Brand Lockup with Association Emblem */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-[#0B2C5D] px-4 py-3.5 text-white dark:border-slate-800 dark:bg-[#0B172B]">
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
              <p className="truncate text-[10px] font-medium text-sky-200/90">
                {translate(settings.language, 'heavyTransportDesk')}
              </p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="rounded-md p-1 text-sky-200 hover:bg-white/10 lg:hidden"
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
                onClick={() => navigate(item.id)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-[#0B2C5D] text-white shadow-xs dark:bg-[#034EA2] dark:text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/80 dark:hover:text-slate-100'
                }`}
              >
                <span className="inline-flex items-center gap-3">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-amber-300' : 'text-slate-400 dark:text-slate-500'
                    }`}
                  />
                  <span>{translate(settings.language, item.labelKey)}</span>
                </span>
                {item.id === 'payments' && pendingPaymentsCount > 0 && (
                  <span
                    className={`font-mono text-[11px] font-bold tabular-nums ${
                      isActive ? 'text-amber-300' : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {pendingPaymentsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <HolidaySidebarCard theme={holidayTheme} lang={settings.language} />

        <div className="border-t border-slate-300/70 bg-[#E8EEF7] p-4 text-xs dark:border-slate-800 dark:bg-[#080E1A]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0B2C5D] text-xs font-bold text-amber-300 dark:bg-[#034EA2]">
              {userInitials}
            </div>
            <div className="min-w-0">
              <p className="truncate font-semibold text-slate-900 dark:text-slate-100">
                {settings.currentUserName}
              </p>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {translate(settings.language, 'offlineReady')}
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header with current date, Day/Night mode toggle, notification shortcut, current-user avatar */}
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-300/80 bg-[#F6F9FD]/95 px-4 backdrop-blur sm:px-6 dark:border-slate-800 dark:bg-[#0F172A]/95">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 truncate">
              <span className="font-display text-sm font-bold text-[#0B2C5D] dark:text-slate-100 truncate">
                {currentNavTitle}
              </span>
              <span className="hidden sm:inline" aria-hidden="true">
                ·
              </span>
              <span className="hidden sm:inline font-mono text-[11px]">{currentDateLabel}</span>
              {ecTodayLabel && (
                <span className="hidden md:inline font-semibold text-[11px] text-[#034EA2] dark:text-sky-400">
                  ({ecTodayLabel})
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={
                isDark ? translate(settings.language, 'lightModeBtn') : translate(settings.language, 'darkModeBtn')
              }
              title={
                isDark ? translate(settings.language, 'lightModeBtn') : translate(settings.language, 'darkModeBtn')
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300 dark:hover:bg-slate-700"
            >
              {isDark ? (
                <Sun className="h-3.5 w-3.5 text-amber-400" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-[#0B2C5D]" />
              )}
              <span className="hidden sm:inline">
                {isDark
                  ? translate(settings.language, 'dayModeShort')
                  : translate(settings.language, 'nightModeShort')}
              </span>
            </button>

            {isSupabaseSyncConfigured(settings) && (
              <button
                type="button"
                onClick={handleQuickHeaderSync}
                disabled={!isOnline || isHeaderSyncing}
                title={
                  !isOnline
                    ? 'Offline — changes stay queued and sync when back online'
                    : pendingSyncCount > 0
                      ? `Sync ${pendingSyncCount} pending change(s) with Supabase`
                      : 'Sync & merge latest updates with Supabase'
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 text-[#034EA2] dark:text-sky-400 ${
                    isHeaderSyncing ? 'animate-spin' : ''
                  }`}
                />
                <span className="hidden sm:inline">
                  {isHeaderSyncing ? 'Syncing' : 'Sync'}
                </span>
                {pendingSyncCount > 0 && (
                  <span className="font-mono text-[11px] font-bold tabular-nums text-amber-600 dark:text-amber-400">
                    {pendingSyncCount}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={openPendingPaymentsShortcut}
              title="Open pending payments awaiting approval"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Bell className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              <span className="font-mono font-semibold tabular-nums">
                {pendingPaymentsCount}
              </span>
              <span className="hidden sm:inline">
                {translate(settings.language, 'pendingLabel')}
              </span>
            </button>

            <AmharicKeyboardToggle compact />

            <PWAInstallButton language={settings.language} />

            {settings.requireLogin !== false && (
              <button
                type="button"
                onClick={() => setIsUnlocked(false)}
                title={translate(settings.language, 'lockAppBtn')}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Lock className="h-3.5 w-3.5 text-[#034EA2] dark:text-sky-400" />
                <span className="hidden xl:inline">{translate(settings.language, 'lockAppBtn')}</span>
              </button>
            )}

            <div
              className="flex items-center gap-2 pl-1"
              title={`Current office user: ${settings.currentUserName}`}
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0B2C5D] text-xs font-bold text-amber-300 dark:bg-[#034EA2]">
                {userInitials}
              </div>
              <span className="hidden md:inline text-xs font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                {settings.currentUserName}
              </span>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-[1320px]">
            {isLoading ? (
              <div className="space-y-4">
                <div className="h-8 w-64 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div
                      key={i}
                      className="h-24 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800"
                    />
                  ))}
                </div>
              </div>
            ) : (
              <>
                <HolidayViewBanner
                  theme={holidayTheme}
                  context={activeView}
                  lang={settings.language}
                />
                {activeView === 'overview' && (
                  <AdaOverviewView
                    settings={settings}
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

                {activeView === 'members' && (
                  <AdaMembersView
                    settings={settings}
                    members={members}
                    payments={payments}
                    penalties={penalties}
                    onAddMember={handleAddMember}
                    onUpdateMember={handleUpdateMember}
                    onBulkAddMembers={handleBulkAddMembers}
                    onArchiveMember={handleArchiveMember}
                    onUpdateMemberRole={handleUpdateMemberRole}
                    onResetPortalPin={handleResetPortalPin}
                  />
                )}

                {activeView === 'fleet' && (
                  <AdaFleetInsuranceView
                    settings={settings}
                    members={members}
                    payments={payments}
                    onUpdateMemberCompliance={handleUpdateMemberCompliance}
                  />
                )}

                {activeView === 'trips' && (
                  <AdaTripsView
                    settings={settings}
                    trips={trips}
                    members={members}
                    onSaveTrip={handleSaveTrip}
                    onUpdateTripStatus={handleUpdateTripStatus}
                  />
                )}

                {activeView === 'incidents' && (
                  <AdaIncidentsView
                    settings={settings}
                    incidents={incidents}
                    members={members}
                    onSaveIncident={handleSaveIncident}
                    onMarkSettled={handleMarkIncidentSettled}
                  />
                )}

                {activeView === 'mutual-aid' && (
                  <AdaMutualAidView
                    settings={settings}
                    payouts={mutualAid}
                    members={members}
                    onSavePayout={handleSaveMutualAid}
                    onMarkPaid={handleMarkMutualAidPaid}
                  />
                )}

                {activeView === 'deleted-members' && (
                  <AdaDeletedMembersView
                    settings={settings}
                    members={members}
                    onRestoreMember={handleRestoreMember}
                  />
                )}

                {activeView === 'payments' && (
                  <AdaPaymentsView
                    settings={settings}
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
                  />
                )}

                {activeView === 'overdue' && (
                  <AdaOverdueView
                    settings={settings}
                    members={members}
                    payments={payments}
                    onCollectOverdue={handleCollectOverduePayment}
                  />
                )}

                {activeView === 'penalties' && (
                  <AdaPenaltiesView
                    settings={settings}
                    penalties={penalties}
                    members={members}
                    onSavePenalty={handleSavePenalty}
                    onMarkPaid={handleMarkPenaltyPaid}
                  />
                )}

                {activeView === 'ledger' && (
                  <AdaLedgerView
                    settings={settings}
                    payments={payments}
                    expenses={expenses}
                    members={members}
                    onSaveExpense={handleSaveExpense}
                  />
                )}

                {activeView === 'reports' && (
                  <AdaReportsView
                    settings={settings}
                    members={members}
                    payments={payments}
                    penalties={penalties}
                    expenses={expenses}
                  />
                )}

                {activeView === 'how-to-use' && <AdaHowToUseView settings={settings} />}

                {activeView === 'settings' && (
                  <AdaSettingsView
                    settings={settings}
                    members={members}
                    onSaveSettings={handleSaveSettings}
                    onBuildBackup={handleBuildBackup}
                    onRestoreBackup={handleRestoreBackup}
                    onResetDemoData={handleResetDemoData}
                    onPushAllToSupabase={handlePushAllToSupabase}
                    onPullFromSupabase={handlePullFromSupabase}
                  />
                )}
              </>
            )}
          </div>
        </main>
      </div>

      {!isOnline && (
        <div className="no-print fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 shadow-sm dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>{translate(settings.language, 'offlineBanner')}</span>
        </div>
      )}
    </div>
    </AmharicTypingProvider>
  );
}
