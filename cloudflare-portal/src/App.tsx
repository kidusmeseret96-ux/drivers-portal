import {lazy, Suspense, useCallback, useEffect, useRef, useState} from 'react';
import {AmharicTypingProvider} from './components/AmharicInput';
import {ChangePasswordModal} from './components/ChangePasswordModal';
import {
  applyThemeToDocument,
  getSavedHolidayTheme,
  isValidHolidayTheme,
  saveHolidayThemeToStorage,
} from './components/HolidayThemeSystem';
import {PortalLoginScreen} from './components/PortalLoginScreen';
import {translatePortal} from './i18n/portalCopy';
import {
  getNetworkOnlineStatus,
  hideNativeSplash,
  subscribeNetworkStatusChange,
  syncNativeStatusBar,
} from './lib/nativePlatform';
import {
  applyWorkspaceDeltaToCache,
  cacheLegacyWorkspaceAndStripMemory,
  clearSavedPortalSession,
  getCachedBranding,
  getPortalOutboxCount,
  getSavedPortalSession,
  getSavedPortalSessionSync,
  hydrateMemberWithMedia,
  hydrateSettingsWithMedia,
  loadCachedPortalWorkspace,
  saveBrandingToCache,
  savePortalSession,
  type PortalSyncMeta,
} from './lib/portalCacheDb';
import {
  fetchPortalBranding,
  flushPortalOutbox,
  isLikelyNetworkError,
  isMissingRpcError,
  isSessionAuthError,
  portalGetWorkspace,
  portalGetWorkspaceDelta,
  portalLogout,
  runBackgroundMediaSync,
  type MediaSyncProgress,
  type PortalBranding,
  type PortalSession,
  type PortalWorkspace,
} from './lib/supabasePortal';
import type {LanguageCode} from './types/ada';

const OfficePortalShell = lazy(() =>
  import('./components/OfficePortalShell').then((m) => ({default: m.OfficePortalShell}))
);
const MemberSelfPortal = lazy(() =>
  import('./components/MemberSelfPortal').then((m) => ({default: m.MemberSelfPortal}))
);

const PORTAL_LANG_STORAGE_KEY = 'routeledger_portal_lang';
const VALID_LANGS: LanguageCode[] = ['en', 'am', 'om', 'ti', 'so', 'aa'];

function getSavedPortalLanguage(): LanguageCode | null {
  try {
    const saved = window.localStorage.getItem(PORTAL_LANG_STORAGE_KEY);
    if (saved && VALID_LANGS.includes(saved as LanguageCode)) {
      return saved as LanguageCode;
    }
  } catch {
    // ignore storage access issues
  }
  return null;
}

export default function App() {
  const [branding, setBranding] = useState<PortalBranding>({
    associationName: 'ADAMA HEAVY TRUCK DRIVERS EDIR',
    language: 'en',
  });
  const [language, setLanguage] = useState<LanguageCode>(() => getSavedPortalLanguage() ?? 'en');
  const [session, setSession] = useState<PortalSession | null>(() => getSavedPortalSessionSync());
  const [workspace, setWorkspace] = useState<PortalWorkspace | null>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [syncingDelta, setSyncingDelta] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [pendingOutboxCount, setPendingOutboxCount] = useState(0);
  const [mediaSyncProgress, setMediaSyncProgress] = useState<MediaSyncProgress>({
    active: false,
    entity: null,
    batchesDone: 0,
    imagesCached: 0,
  });
  const [loadError, setLoadError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [showChangePassword, setShowChangePassword] = useState(false);

  const mediaAbortRef = useRef<AbortController | null>(null);
  const syncMetaRef = useRef<PortalSyncMeta | null>(null);
  const workspaceRef = useRef<PortalWorkspace | null>(null);
  const sessionRef = useRef<PortalSession | null>(session);
  const languageRef = useRef<LanguageCode>(language);
  const syncInFlightRef = useRef(false);

  useEffect(() => {
    workspaceRef.current = workspace;
  }, [workspace]);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  const refreshOutboxCount = useCallback(async () => {
    const count = await getPortalOutboxCount();
    setPendingOutboxCount(count);
    return count;
  }, []);

  const handleLanguageChange = useCallback((nextLang: LanguageCode) => {
    setLanguage(nextLang);
    try {
      window.localStorage.setItem(PORTAL_LANG_STORAGE_KEY, nextLang);
    } catch {
      // ignore storage access issues
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = language || 'en';
  }, [language]);

  const applyThemeAndBrandingFromWorkspace = useCallback((ws: PortalWorkspace) => {
    const nextHoliday = ws.settings?.holidayTheme;
    if (nextHoliday && isValidHolidayTheme(nextHoliday)) {
      saveHolidayThemeToStorage(nextHoliday);
      applyThemeToDocument(nextHoliday);
    }
    setBranding((prev) => {
      const next: PortalBranding = {
        ...prev,
        associationName: ws.settings?.associationName || prev.associationName,
        logoDataUrl: ws.settings?.logoDataUrl ?? prev.logoDataUrl,
        holidayTheme: ws.settings?.holidayTheme ?? prev.holidayTheme,
      };
      void saveBrandingToCache(next);
      return next;
    });
    if (!getSavedPortalLanguage() && ws.settings?.language) {
      setLanguage(ws.settings.language);
    }
  }, []);

  const startBackgroundMediaSync = useCallback((activeSession: PortalSession) => {
    mediaAbortRef.current?.abort();
    const controller = new AbortController();
    mediaAbortRef.current = controller;

    void runBackgroundMediaSync({
      token: activeSession.token,
      ownerMemberPk: activeSession.memberPk,
      signal: controller.signal,
      onProgress: (progress) => {
        if (!controller.signal.aborted) {
          setMediaSyncProgress(progress);
        }
      },
      onSettingsMedia: (settingsMedia) => {
        if (controller.signal.aborted) return;
        setWorkspace((prev) => {
          if (!prev) return prev;
          const hydratedSettings = hydrateSettingsWithMedia(prev.settings, settingsMedia);
          return {...prev, settings: hydratedSettings};
        });
        if (settingsMedia.logoDataUrl) {
          setBranding((prev) => {
            const next = {...prev, logoDataUrl: settingsMedia.logoDataUrl};
            void saveBrandingToCache(next);
            return next;
          });
        }
      },
      onSelfMedia: (selfMedia) => {
        if (controller.signal.aborted) return;
        setWorkspace((prev) => {
          if (!prev) return prev;
          const updatedCurrent = hydrateMemberWithMedia(prev.currentMember, selfMedia);
          const updatedMembers = prev.members.map((m) =>
            m.id === updatedCurrent.id ? hydrateMemberWithMedia(m, selfMedia) : m
          );
          return {
            ...prev,
            currentMember: updatedCurrent,
            members: updatedMembers,
          };
        });
      },
    }).catch(() => {
      if (!controller.signal.aborted) {
        setMediaSyncProgress((p) => ({...p, active: false}));
      }
    });
  }, []);

  const handleRevokedSession = useCallback(async () => {
    mediaAbortRef.current?.abort();
    await clearSavedPortalSession();
    setSession(null);
    setWorkspace(null);
    setShowChangePassword(false);
    setLoadError(null);
    setSyncingDelta(false);
    setAuthNotice(translatePortal(languageRef.current, 'sessionExpiredNotice'));
  }, []);

  const loadWorkspace = useCallback(
    async (activeSession: PortalSession, isManualRefresh = false) => {
      if (syncInFlightRef.current && !isManualRefresh) {
        return;
      }
      syncInFlightRef.current = true;
      setLoadError(null);

      try {
        const localSnapshot = !workspaceRef.current
          ? await loadCachedPortalWorkspace(activeSession.memberPk, activeSession.isFullAccess)
          : null;

        if (localSnapshot) {
          syncMetaRef.current = localSnapshot.meta;
          setWorkspace(localSnapshot.workspace);
          applyThemeAndBrandingFromWorkspace(localSnapshot.workspace);
          if (activeSession.mustChangePassword && localSnapshot.workspace.mustChangePassword) {
            setShowChangePassword(true);
          }
          setLoadingWorkspace(false);
        } else if (!workspaceRef.current) {
          setLoadingWorkspace(true);
        }

        await refreshOutboxCount();
        const online = await getNetworkOnlineStatus();
        setIsOffline(!online);

        const currentBaseWorkspace = localSnapshot?.workspace ?? workspaceRef.current;
        const currentMeta = localSnapshot?.meta ?? syncMetaRef.current;

        if (!online) {
          if (!currentBaseWorkspace) {
            setLoadError('Offline and no cached workspace found on this device.');
          }
          return;
        }

        setSyncingDelta(true);

        try {
          // Push any pending offline edits before pulling deltas
          const flushRes = await flushPortalOutbox(activeSession.token);
          await refreshOutboxCount();
          if (flushRes.remaining > 0) {
            setIsOffline(true);
            return;
          }

          const since = currentMeta?.lastTextSyncAt ?? null;
          const delta = await portalGetWorkspaceDelta(activeSession.token, since);
          const applied = await applyWorkspaceDeltaToCache(
            activeSession.memberPk,
            delta,
            currentBaseWorkspace,
            currentMeta
          );
          syncMetaRef.current = applied.meta;
          setWorkspace(applied.workspace);
          setIsOffline(false);
          applyThemeAndBrandingFromWorkspace(applied.workspace);
          if (applied.workspace.mustChangePassword) {
            setShowChangePassword(true);
          }
          startBackgroundMediaSync(activeSession);
        } catch (err) {
          if (isSessionAuthError(err)) {
            await handleRevokedSession();
            return;
          }
          if (isMissingRpcError(err)) {
            try {
              const legacyWs = await portalGetWorkspace(activeSession.token);
              const cachedLegacy = await cacheLegacyWorkspaceAndStripMemory(
                activeSession.memberPk,
                legacyWs
              );
              syncMetaRef.current = cachedLegacy.meta;
              setWorkspace(cachedLegacy.workspace);
              setIsOffline(false);
              applyThemeAndBrandingFromWorkspace(cachedLegacy.workspace);
              if (cachedLegacy.workspace.mustChangePassword) {
                setShowChangePassword(true);
              }
              return;
            } catch (legacyErr) {
              if (isSessionAuthError(legacyErr)) {
                await handleRevokedSession();
                return;
              }
              if (isLikelyNetworkError(legacyErr)) {
                setIsOffline(true);
              }
              if (!currentBaseWorkspace) {
                setLoadError(
                  legacyErr instanceof Error
                    ? legacyErr.message
                    : 'Unable to load portal workspace.'
                );
              }
              return;
            }
          }

          if (isLikelyNetworkError(err)) {
            setIsOffline(true);
          }
          // Keep cached workspace open offline instead of throwing an error screen
          if (!currentBaseWorkspace) {
            setLoadError(err instanceof Error ? err.message : 'Unable to load portal workspace.');
          }
        }
      } finally {
        syncInFlightRef.current = false;
        setLoadingWorkspace(false);
        setSyncingDelta(false);
      }
    },
    [applyThemeAndBrandingFromWorkspace, handleRevokedSession, refreshOutboxCount, startBackgroundMediaSync]
  );

  useEffect(() => {
    const initialTheme = getSavedHolidayTheme();
    applyThemeToDocument(initialTheme);
    void hideNativeSplash();
    void syncNativeStatusBar(document.documentElement.classList.contains('dark'));

    void getCachedBranding().then((cached) => {
      if (cached) {
        setBranding(cached);
        if (cached.holidayTheme && isValidHolidayTheme(cached.holidayTheme)) {
          saveHolidayThemeToStorage(cached.holidayTheme);
          applyThemeToDocument(cached.holidayTheme);
        }
      }
    });

    void getNetworkOnlineStatus().then((online) => {
      setIsOffline(!online);
      if (online) {
        void fetchPortalBranding().then((nextBranding) => {
          setBranding(nextBranding);
          void saveBrandingToCache(nextBranding);
          if (nextBranding.holidayTheme && isValidHolidayTheme(nextBranding.holidayTheme)) {
            saveHolidayThemeToStorage(nextBranding.holidayTheme);
            applyThemeToDocument(nextBranding.holidayTheme);
          }
          if (!getSavedPortalLanguage() && nextBranding.language) {
            setLanguage(nextBranding.language);
          }
        });
      }
    });

    const unsubNetwork = subscribeNetworkStatusChange((connected) => {
      setIsOffline(!connected);
      if (connected && sessionRef.current) {
        void loadWorkspace(sessionRef.current, false);
      }
    });

    const initialSession = sessionRef.current;
    if (initialSession) {
      void loadWorkspace(initialSession, false);
    } else {
      void getSavedPortalSession().then((restored) => {
        if (restored && !sessionRef.current) {
          setSession(restored);
          void loadWorkspace(restored, false);
        }
      });
    }

    return () => {
      unsubNetwork();
      mediaAbortRef.current?.abort();
    };
  }, [loadWorkspace]);

  const handleLoginSuccess = async (nextSession: PortalSession) => {
    setAuthNotice(null);
    await savePortalSession(nextSession);
    setSession(nextSession);
    await loadWorkspace(nextSession, false);
  };

  const handleLogout = async () => {
    // Explicit sign-out clears active session token ONLY; cached IndexedDB workspace & media stay intact
    mediaAbortRef.current?.abort();
    const token = session?.token;
    await clearSavedPortalSession();
    setSession(null);
    setWorkspace(null);
    setShowChangePassword(false);
    setLoadError(null);
    setAuthNotice(null);
    setSyncingDelta(false);
    setPendingOutboxCount(0);
    setMediaSyncProgress({active: false, entity: null, batchesDone: 0, imagesCached: 0});
    if (token) {
      await portalLogout(token).catch(() => {});
    }
  };

  if (!session) {
    return (
      <AmharicTypingProvider>
        <PortalLoginScreen
          branding={branding}
          language={language}
          initialNotice={authNotice}
          onLanguageChange={handleLanguageChange}
          onSuccess={handleLoginSuccess}
        />
      </AmharicTypingProvider>
    );
  }

  if (loadingWorkspace && !workspace) {
    const activeTheme = isValidHolidayTheme(branding.holidayTheme)
      ? branding.holidayTheme
      : getSavedHolidayTheme();
    return (
      <div
        data-holiday-theme={activeTheme}
        className="ada-canvas-bg flex min-h-screen items-center justify-center p-6"
      >
        <div className="ada-surface rounded-2xl border px-8 py-6 text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#0B2C5D] border-t-transparent" />
          <p className="mt-3 text-xs font-medium text-slate-600 dark:text-slate-300">
            {translatePortal(language, 'loadingWorkspace')}
          </p>
        </div>
      </div>
    );
  }

  if (loadError && !workspace) {
    const activeTheme = isValidHolidayTheme(branding.holidayTheme)
      ? branding.holidayTheme
      : getSavedHolidayTheme();
    return (
      <div
        data-holiday-theme={activeTheme}
        className="ada-canvas-bg flex min-h-screen items-center justify-center p-6"
      >
        <div className="ada-surface max-w-md space-y-4 rounded-2xl border p-6 text-center">
          <p className="text-sm font-semibold text-red-700 dark:text-red-400">{loadError}</p>
          <div className="flex justify-center gap-2">
            <button
              type="button"
              onClick={() => loadWorkspace(session, false)}
              className="rounded-lg bg-[#0B2C5D] px-4 py-2 text-xs font-semibold text-white"
            >
              {translatePortal(language, 'retryBtn')}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
            >
              {translatePortal(language, 'backToSignInBtn')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!workspace) return null;

  const fallbackLoader = (
    <div className="ada-canvas-bg flex min-h-screen items-center justify-center p-6">
      <div className="ada-surface rounded-2xl border px-8 py-6 text-center">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#0B2C5D] border-t-transparent" />
      </div>
    </div>
  );

  return (
    <AmharicTypingProvider>
      <Suspense fallback={fallbackLoader}>
        {workspace.isFullAccess ? (
          <OfficePortalShell
            token={session.token}
            initialWorkspace={workspace}
            language={language}
            isOffline={isOffline}
            pendingOutboxCount={pendingOutboxCount}
            syncingDelta={syncingDelta}
            mediaSyncProgress={mediaSyncProgress}
            onOutboxChange={refreshOutboxCount}
            onLanguageChange={handleLanguageChange}
            onRefresh={() => loadWorkspace(session, true)}
            onOpenChangePassword={() => setShowChangePassword(true)}
            onLogout={handleLogout}
          />
        ) : (
          <MemberSelfPortal
            token={session.token}
            workspace={workspace}
            language={language}
            isOffline={isOffline}
            syncingDelta={syncingDelta}
            mediaSyncProgress={mediaSyncProgress}
            onLanguageChange={handleLanguageChange}
            onRefresh={() => loadWorkspace(session, true)}
            onOpenChangePassword={() => setShowChangePassword(true)}
            onLogout={handleLogout}
          />
        )}
      </Suspense>

      <ChangePasswordModal
        isOpen={showChangePassword}
        token={session.token}
        memberId={session.memberId}
        language={language}
        forceDefaultNotice={workspace.mustChangePassword}
        onClose={() => setShowChangePassword(false)}
        onChanged={() => {
          const updatedSession = {...session, mustChangePassword: false};
          setSession(updatedSession);
          void savePortalSession(updatedSession);
          setWorkspace((prev) => (prev ? {...prev, mustChangePassword: false} : prev));
        }}
      />
    </AmharicTypingProvider>
  );
}
