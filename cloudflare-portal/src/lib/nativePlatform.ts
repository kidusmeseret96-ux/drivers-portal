import {App as CapacitorApp} from '@capacitor/app';
import {Capacitor} from '@capacitor/core';
import {Directory, Filesystem} from '@capacitor/filesystem';
import {Network} from '@capacitor/network';
import {Share} from '@capacitor/share';
import {SplashScreen} from '@capacitor/splash-screen';
import {StatusBar, Style} from '@capacitor/status-bar';

export function isNativeAndroid(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export function isNativePlatform(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to encode file for device export.'));
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.readAsDataURL(blob);
  });
}

function sanitizeFilename(filename: string): string {
  const cleaned = filename.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
  return cleaned || `ada-export-${Date.now()}`;
}

export async function saveOrShareBlob(blob: Blob, filename: string): Promise<void> {
  const safeName = sanitizeFilename(filename);

  if (isNativePlatform()) {
    try {
      const base64 = await blobToBase64(blob);
      const cachePath = `exports/${safeName}`;
      const written = await Filesystem.writeFile({
        path: cachePath,
        data: base64,
        directory: Directory.Cache,
        recursive: true,
      });
      await Share.share({
        title: safeName,
        text: safeName,
        url: written.uri,
        dialogTitle: safeName,
      });
      return;
    } catch (shareErr) {
      // If user dismissed share sheet, do not error out; otherwise try Documents fallback
      const msg = shareErr instanceof Error ? shareErr.message : String(shareErr ?? '');
      if (msg.toLowerCase().includes('cancel')) {
        return;
      }
      try {
        const base64 = await blobToBase64(blob);
        await Filesystem.writeFile({
          path: `AdamaDriversPortal/${safeName}`,
          data: base64,
          directory: Directory.Documents,
          recursive: true,
        });
        return;
      } catch {
        // Fall through to browser download fallback below
      }
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function hideNativeSplash(): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    await SplashScreen.hide({fadeOutDuration: 200});
  } catch {
    // Ignore on platforms without splash screen plugin
  }
}

export async function syncNativeStatusBar(isDark: boolean): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    await StatusBar.setOverlaysWebView({overlay: false});
    await StatusBar.setStyle({style: Style.Dark});
    await StatusBar.setBackgroundColor({color: isDark ? '#0B162B' : '#0B2C5D'});
  } catch {
    // Ignore status bar plugin unavailability
  }
}

export function registerNativeBackHandler(onBack: () => boolean): () => void {
  if (!isNativePlatform()) return () => {};
  let removed = false;
  const listenerPromise = CapacitorApp.addListener('backButton', ({canGoBack}) => {
    const handled = onBack();
    if (!handled && !canGoBack) {
      void CapacitorApp.minimizeApp();
    }
  });
  return () => {
    if (removed) return;
    removed = true;
    void listenerPromise.then((handle) => handle.remove()).catch(() => {});
  };
}

export async function getNetworkOnlineStatus(): Promise<boolean> {
  if (isNativePlatform()) {
    try {
      const status = await Network.getStatus();
      return Boolean(status.connected);
    } catch {
      // Fallback to browser navigator.onLine
    }
  }
  return typeof navigator !== 'undefined' ? navigator.onLine !== false : true;
}

export function subscribeNetworkStatusChange(
  onChange: (connected: boolean) => void
): () => void {
  const onOnline = () => onChange(true);
  const onOffline = () => onChange(false);

  if (typeof window !== 'undefined') {
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
  }

  let capHandle: {remove: () => Promise<void>} | null = null;
  let removed = false;

  if (isNativePlatform()) {
    void Network.addListener('networkStatusChange', (status) => {
      if (!removed) {
        onChange(Boolean(status.connected));
      }
    })
      .then((handle) => {
        if (removed) {
          void handle.remove().catch(() => {});
        } else {
          capHandle = handle;
        }
      })
      .catch(() => {});
  }

  return () => {
    removed = true;
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    }
    if (capHandle) {
      void capHandle.remove().catch(() => {});
    }
  };
}
