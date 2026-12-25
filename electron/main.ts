import { app, BrowserWindow, ipcMain, session, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { isCategoryBlocked, matchTracker, ORBITS, stripTrackingParams } from '../src/core/blocklist';
import { fetchReaderArticle, getAetherSuggestions, runAetherSearch, setNativeDomExtractor } from '../src/core/search/engine';
import type { BookmarkItem, HistoryEntry, OrbitId, SearchLens, ShieldEvent, VantaSettings } from '../src/core/types';
import { uid } from '../src/core/utils';
import { VantaVault } from './vault';

const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);
let mainWindow: BrowserWindow | null = null;
let scraperWindow: BrowserWindow | null = null;
let scraperChain: Promise<unknown> = Promise.resolve();
let vault: VantaVault;

const SEARCH_SCRAPER_PARTITION = 'persist:aether-search';
const SEARCH_DESKTOP_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

function ensureScraperWindow(): BrowserWindow {
  if (scraperWindow && !scraperWindow.isDestroyed()) return scraperWindow;

  const ses = session.fromPartition(SEARCH_SCRAPER_PARTITION, { cache: true });
  ses.setUserAgent(SEARCH_DESKTOP_UA);
  ses.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (details, callback) => {
    // Skip images, fonts, and media during headless search extraction -> blazing fast!
    if (details.resourceType === 'image' || details.resourceType === 'media' || details.resourceType === 'font') {
      callback({ cancel: true });
      return;
    }
    callback({ cancel: false });
  });

  scraperWindow = new BrowserWindow({
    show: false,
    width: 1280,
    height: 900,
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      partition: SEARCH_SCRAPER_PARTITION,
      backgroundThrottling: false,
    },
  });
  scraperWindow.webContents.setAudioMuted(true);
  scraperWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  return scraperWindow;
}

function runDesktopDomScrape(options: {
  url: string;
  script: string;
  timeoutMs?: number;
  settleMs?: number;
}): Promise<{ ok: boolean; value: string }> {
  const exec = async (): Promise<{ ok: boolean; value: string }> => {
    if (!/^https?:\/\//i.test(options.url)) return { ok: false, value: '' };
    const timeoutMs = Math.max(2000, Math.min(12000, options.timeoutMs ?? 7500));
    const settleMs = Math.max(0, Math.min(2500, options.settleMs ?? 550));
    const win = ensureScraperWindow();

    return new Promise((resolve) => {
      let settled = false;
      const onFailLoad = (_e: Electron.Event, code: number) => {
        if (code !== -3) done(false, '');
      };
      const done = (ok: boolean, value: string) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        win.webContents.removeListener('did-fail-load', onFailLoad);
        win.webContents.stop();
        resolve({ ok, value });
      };

      const timer = setTimeout(() => done(false, ''), timeoutMs);
      win.webContents.on('did-fail-load', onFailLoad);

      win.loadURL(options.url, { userAgent: SEARCH_DESKTOP_UA })
        .then(async () => {
          if (settled) return;
          if (settleMs > 0) await new Promise((r) => setTimeout(r, settleMs));
          if (settled) return;
          const raw = await win.webContents.executeJavaScript(options.script, true);
          const value = typeof raw === 'string' ? raw : raw == null ? '' : JSON.stringify(raw);
          done(value.length > 0, value);
        })
        .catch(() => done(false, ''));
    });
  };

  const next = scraperChain.then(exec, exec);
  scraperChain = next.catch(() => undefined);
  return next;
}

const configuredSessions = new Set<string>();

function attachShieldToSession(orbit: OrbitId): void {
  const profile = ORBITS[orbit];
  if (configuredSessions.has(profile.partition)) return;
  configuredSessions.add(profile.partition);

  const ses = session.fromPartition(profile.partition, { cache: !profile.ephemeral });

  // Strict privacy permission policy
  ses.setPermissionRequestHandler((_webContents, permission, callback) => {
    const allowed = ['clipboard-read', 'clipboard-sanitized-write', 'fullscreen', 'media'];
    callback(allowed.includes(permission));
  });

  // Clean user agent (remove Electron token for better site compatibility)
  const defaultUa = ses.getUserAgent();
  const cleanUa = defaultUa
    .replace(/\sElectron\/[\d.]+/i, '')
    .replace(/\sVanta-Aether\/[\d.]+/i, '');
  ses.setUserAgent(`${cleanUa} VantaAether/0.1`);

  // Real-time tracker/ad blocker & tracking URL stripper
  ses.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (details, callback) => {
    const settings = vault.getSettings();
    const { shield } = settings;

    if (!shield.enabled) {
      callback({ cancel: false });
      return;
    }

    // Never block internal localhost dev server or top-level navigation to aether APIs
    if (
      details.url.startsWith('http://127.0.0.1:5173') ||
      details.url.startsWith('http://localhost:5173')
    ) {
      callback({ cancel: false });
      return;
    }

    // 1. Strip tracking query parameters on top-level navigations
    if (shield.stripTrackingParams && details.resourceType === 'mainFrame') {
      const stripped = stripTrackingParams(details.url);
      if (stripped.removedCount > 0) {
        const event: ShieldEvent = {
          id: uid('sh'),
          domain: new URL(details.url).hostname,
          url: details.url,
          category: 'analytics',
          orbit,
          action: 'stripped',
          timestamp: Date.now(),
          detail: stripped.removedKeys.join(', '),
        };
        vault.recordShieldEvent(event);
        mainWindow?.webContents.send('shield:event', event);
        callback({ redirectURL: stripped.url });
        return;
      }
    }

    // 2. Block tracker / ad / fingerprint / telemetry requests (subresources)
    if (details.resourceType !== 'mainFrame') {
      const match = matchTracker(details.url);
      if (match.matched && match.category && isCategoryBlocked(match.category, shield)) {
        const event: ShieldEvent = {
          id: uid('sh'),
          domain: match.domain,
          url: details.url,
          category: match.category,
          orbit,
          action: 'blocked',
          timestamp: Date.now(),
        };
        vault.recordShieldEvent(event);
        mainWindow?.webContents.send('shield:event', event);
        callback({ cancel: true });
        return;
      }
    }

    callback({ cancel: false });
  });

  // Add privacy headers (DNT + Global Privacy Control)
  ses.webRequest.onBeforeSendHeaders({ urls: ['http://*/*', 'https://*/*'] }, (details, callback) => {
    const requestHeaders = { ...details.requestHeaders };
    requestHeaders['DNT'] = '1';
    requestHeaders['Sec-GPC'] = '1';
    callback({ requestHeaders });
  });
}

function createWindow(): void {
  const iconPath = path.join(__dirname, '../../build/icon.png');
  const hasIcon = fs.existsSync(iconPath);

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 960,
    minHeight: 640,
    backgroundColor: '#040407',
    frame: process.platform === 'darwin',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'hidden',
    trafficLightPosition: process.platform === 'darwin' ? { x: 16, y: 18 } : undefined,
    icon: hasIcon ? iconPath : undefined,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webviewTag: true,
      spellcheck: true,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('maximize', () => {
    mainWindow?.webContents.send('window:maximized', true);
  });

  mainWindow.on('unmaximize', () => {
    mainWindow?.webContents.send('window:maximized', false);
  });

  // Intercept popups from webviews -> open cleanly inside a new Aether tab
  mainWindow.webContents.on('did-attach-webview', (_event, guestContents) => {
    guestContents.setWindowOpenHandler(({ url }) => {
      if (url && /^https?:\/\//i.test(url)) {
        mainWindow?.webContents.send('tab:open-url', url);
      }
      return { action: 'deny' };
    });
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url && /^https?:\/\//i.test(url)) {
      mainWindow?.webContents.send('tab:open-url', url);
    }
    return { action: 'deny' };
  });

  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function registerIpcHandlers(): void {
  ipcMain.handle('aether:search', async (_e, query: string, lens: SearchLens, antiSeoLevel?: VantaSettings['antiSeoLevel']) => {
    return runAetherSearch(query, lens || 'all', antiSeoLevel || vault.getSettings().antiSeoLevel);
  });

  ipcMain.handle('aether:suggest', (_e, query: string) => {
    return getAetherSuggestions(query);
  });

  ipcMain.handle('aether:reader', async (_e, url: string) => {
    return fetchReaderArticle(url);
  });

  ipcMain.handle('vault:get', () => vault.getSnapshot());

  ipcMain.handle('vault:save-settings', (_e, settings: VantaSettings) => {
    return vault.saveSettings(settings);
  });

  ipcMain.handle('vault:add-bookmark', (_e, item: Omit<BookmarkItem, 'id' | 'createdAt'>) => {
    return vault.addBookmark(item);
  });

  ipcMain.handle('vault:remove-bookmark', (_e, id: string) => {
    return vault.removeBookmark(id);
  });

  ipcMain.handle('vault:record-history', (_e, entry: Omit<HistoryEntry, 'id' | 'visitedAt'>) => {
    vault.recordHistory(entry);
  });

  ipcMain.handle('vault:clear-history', (_e, orbit?: OrbitId) => {
    vault.clearHistory(orbit);
  });

  ipcMain.handle('orbit:vaporize-ghost', async () => {
    const ghostSes = session.fromPartition(ORBITS.ghost.partition, { cache: false });
    await ghostSes.clearStorageData();
    await ghostSes.clearCache();
    await ghostSes.clearAuthCache();
    vault.clearGhostEvents();
    return { wiped: true, timestamp: Date.now() };
  });

  ipcMain.handle('shell:open-external', async (_e, url: string) => {
    if (/^https?:\/\//i.test(url)) {
      await shell.openExternal(url);
    }
  });

  ipcMain.handle('window:action', (_e, action: 'minimize' | 'maximize' | 'close') => {
    if (!mainWindow) return;
    if (action === 'minimize') mainWindow.minimize();
    if (action === 'maximize') {
      if (mainWindow.isMaximized()) mainWindow.unmaximize();
      else mainWindow.maximize();
    }
    if (action === 'close') mainWindow.close();
  });

  ipcMain.handle('window:is-maximized', () => mainWindow?.isMaximized() ?? false);
}

// Single instance lock
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    if (process.platform === 'win32') {
      app.setAppUserModelId('ai.vantaaether.browser');
    }
    vault = new VantaVault(app.getPath('userData'));
    attachShieldToSession('aether');
    attachShieldToSession('work');
    attachShieldToSession('ghost');
    setNativeDomExtractor((options) => runDesktopDomScrape(options));
    registerIpcHandlers();
    createWindow();

    app.on('before-quit', () => {
      if (scraperWindow && !scraperWindow.isDestroyed()) {
        scraperWindow.destroy();
        scraperWindow = null;
      }
    });

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
