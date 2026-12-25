import { useEffect, useRef, useState } from 'react';
import { BookOpen, ExternalLink, RotateCw, X } from 'lucide-react';
import { ORBITS } from '../core/blocklist';
import { AetherBrowser, isAndroidNative } from '../core/nativeBrowser';
import type { BrowserTab, OrbitId, SearchLens, VantaSettings, VaultSnapshot } from '../core/types';
import { extractDomain, isAetherUrl, parseAetherUrl } from '../core/utils';
import { t } from '../i18n';
import { GraphPage } from './pages/GraphPage';
import { NewTabPage } from './pages/NewTabPage';
import { SearchPage } from './pages/SearchPage';
import { SettingsPage } from './pages/SettingsPage';
import { ShieldPage } from './pages/ShieldPage';
import { SiteFavicon } from './SiteFavicon';

interface BrowserViewportProps {
  tab: BrowserTab;
  allTabs: BrowserTab[];
  vault: VaultSnapshot;
  isElectron: boolean;
  isSplitPane?: boolean;
  overlayOpen?: boolean;
  reloadNonce: number;
  onNavigate: (tabId: string, url: string) => void;
  onOpenTab: (url: string, options?: { orbit?: OrbitId; asSplit?: boolean; parentId?: string }) => void;
  onFocusTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onCloseSplit?: () => void;
  onUpdateMeta: (tabId: string, patch: Partial<BrowserTab>) => void;
  onToggleBookmark: (url: string, title: string) => void;
  onSaveSettings: (next: VantaSettings) => void;
  onClearHistory: () => void;
  onVaporizeGhost: () => void;
  onOpenReader: (url: string) => void;
  onOpenExternal: (url: string) => void;
}

export function BrowserViewport({
  tab,
  allTabs,
  vault,
  isElectron,
  isSplitPane = false,
  overlayOpen = false,
  reloadNonce,
  onNavigate,
  onOpenTab,
  onFocusTab,
  onCloseTab,
  onCloseSplit,
  onUpdateMeta,
  onToggleBookmark,
  onSaveSettings,
  onClearHistory,
  onVaporizeGhost,
  onOpenReader,
  onOpenExternal,
}: BrowserViewportProps) {
  const { settings } = vault;
  const lang = settings.language;
  const copy = t(lang);

  const [tryIframe, setTryIframe] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const nativeHostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setTryIframe(false);
    setLoadError(null);
  }, [tab.url]);

  // Mount & position the real native Android WebView inside Vanta-Aether (never opens Yandex/Chrome!)
  useEffect(() => {
    if (!isAndroidNative || isSplitPane) return;

    const shouldShow = !overlayOpen && !isAetherUrl(tab.url) && /^https?:\/\//i.test(tab.url);
    if (!shouldShow) {
      AetherBrowser.hide().catch(() => {});
      return;
    }

    const syncShow = (forceReload = false) => {
      const el = nativeHostRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      AetherBrowser.show({
        url: tab.url,
        x: rect.left,
        y: rect.top,
        width: rect.width,
        height: rect.height,
        adBlockEnabled: settings.shield.enabled,
        forceReload,
      }).catch(() => {});
    };

    const syncBounds = () => {
      const el = nativeHostRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      AetherBrowser.setBounds({
        x: rect.left,
        y: rect.top,
        width: rect.width,
        height: rect.height,
      }).catch(() => {});
    };

    const rafId = requestAnimationFrame(() => syncShow(false));
    const ro = new ResizeObserver(syncBounds);
    if (nativeHostRef.current) ro.observe(nativeHostRef.current);
    window.addEventListener('resize', syncBounds);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('resize', syncBounds);
    };
  }, [tab.url, overlayOpen, isSplitPane, settings.shield.enabled]);

  useEffect(() => {
    if (!isAndroidNative || isSplitPane || isAetherUrl(tab.url) || reloadNonce === 0) return;
    AetherBrowser.reload().catch(() => {});
  }, [reloadNonce, isSplitPane, tab.url]);

  const webviewRef = useRef<
    (HTMLElement & {
      reload?: () => void;
      getTitle?: () => string;
      getURL?: () => string;
      canGoBack?: () => boolean;
      canGoForward?: () => boolean;
    }) | null
  >(null);

  // Wire Electron <webview> events cleanly
  useEffect(() => {
    if (!isElectron || isAetherUrl(tab.url)) return;
    const wv = webviewRef.current;
    if (!wv) return;

    const onStart = () => {
      setLoadError(null);
      onUpdateMeta(tab.id, { isLoading: true });
    };
    const onStop = () => {
      onUpdateMeta(tab.id, {
        isLoading: false,
        title: wv.getTitle?.() || tab.title,
        canGoBack: Boolean(wv.canGoBack?.()),
        canGoForward: Boolean(wv.canGoForward?.()),
      });
    };
    const onFail = (e: Event) => {
      const ev = e as CustomEvent & { errorCode?: number; errorDescription?: string; isMainFrame?: boolean };
      if (ev.isMainFrame && ev.errorCode && ev.errorCode !== -3) {
        setLoadError(ev.errorDescription || `Error ${ev.errorCode}`);
        onUpdateMeta(tab.id, { isLoading: false });
      }
    };
    const onTitle = (e: Event) => {
      const ev = e as CustomEvent & { title?: string };
      if (ev.title) onUpdateMeta(tab.id, { title: ev.title });
    };
    const onDidNav = (e: Event) => {
      const ev = e as CustomEvent & { url?: string };
      if (ev.url && ev.url !== tab.url) {
        onUpdateMeta(tab.id, {
          url: ev.url,
          canGoBack: Boolean(wv.canGoBack?.()),
          canGoForward: Boolean(wv.canGoForward?.()),
        });
      }
    };

    wv.addEventListener('did-start-loading', onStart);
    wv.addEventListener('did-stop-loading', onStop);
    wv.addEventListener('did-fail-load', onFail);
    wv.addEventListener('page-title-updated', onTitle);
    wv.addEventListener('did-navigate', onDidNav);
    wv.addEventListener('did-navigate-in-page', onDidNav);

    return () => {
      wv.removeEventListener('did-start-loading', onStart);
      wv.removeEventListener('did-stop-loading', onStop);
      wv.removeEventListener('did-fail-load', onFail);
      wv.removeEventListener('page-title-updated', onTitle);
      wv.removeEventListener('did-navigate', onDidNav);
      wv.removeEventListener('did-navigate-in-page', onDidNav);
    };
  }, [isElectron, tab.id, tab.url, tab.title, onUpdateMeta]);

  useEffect(() => {
    if (!isElectron || isAetherUrl(tab.url) || reloadNonce === 0) return;
    setLoadError(null);
    webviewRef.current?.reload?.();
  }, [reloadNonce, isElectron, tab.url]);

  const handleLinkOpen = (url: string) => {
    // On Electron Desktop AND Android APK, open ALL links natively INSIDE Vanta-Aether!
    if (isElectron || isAndroidNative || isAetherUrl(url)) {
      onNavigate(tab.id, url);
      return;
    }
    // Only in sandbox web preview (ordinary browser tab), open externally to avoid X-Frame-Options blocking
    onOpenExternal(url);
    onNavigate(tab.id, url);
  };

  const renderContent = () => {
    if (isAetherUrl(tab.url)) {
      const { route, params } = parseAetherUrl(tab.url);

      if (route === 'search') {
        const q = params.get('q') || '';
        const lens = (params.get('lens') || settings.defaultLens) as SearchLens;
        return (
          <SearchPage
            initialQuery={q}
            initialLens={lens}
            settings={settings}
            bookmarks={vault.bookmarks}
            onNavigate={handleLinkOpen}
            onOpenNewTab={(url) => {
              if (!isElectron && !isAndroidNative && !isAetherUrl(url)) {
                onOpenExternal(url);
              } else {
                onOpenTab(url, { orbit: tab.orbit, parentId: tab.id });
              }
            }}
            onOpenSplit={(url) => onOpenTab(url, { orbit: tab.orbit, asSplit: true, parentId: tab.id })}
            onOpenReader={onOpenReader}
            onToggleBookmark={onToggleBookmark}
          />
        );
      }

      if (route === 'graph') {
        return (
          <GraphPage
            tabs={allTabs}
            bookmarks={vault.bookmarks}
            activeTabId={tab.id}
            language={lang}
            onFocusTab={onFocusTab}
            onCloseTab={onCloseTab}
            onOpenUrl={handleLinkOpen}
            onNewTab={(orbit) => onOpenTab('aether://newtab', { orbit })}
          />
        );
      }

      if (route === 'shield') {
        return (
          <ShieldPage
            vault={vault}
            onSaveSettings={onSaveSettings}
            onClearHistory={onClearHistory}
            onVaporizeGhost={onVaporizeGhost}
          />
        );
      }

      if (route === 'settings') {
        return (
          <SettingsPage
            settings={settings}
            isElectron={isElectron}
            onSave={onSaveSettings}
          />
        );
      }

      return (
        <NewTabPage
          orbit={tab.orbit}
          vault={vault}
          isElectron={isElectron}
          onNavigate={handleLinkOpen}
          onOpenTab={(url) => onOpenTab(url, { orbit: tab.orbit, parentId: tab.id })}
          onSaveSettings={onSaveSettings}
        />
      );
    }

    // Native embedded Android WebView inside Vanta-Aether APK (never kicks out to Yandex!)
    if (isAndroidNative && !isSplitPane) {
      return (
        <div className="chrome-canvas relative flex h-full w-full flex-col">
          {tab.isLoading && (
            <div className="h-[2px] w-full overflow-hidden">
              <div className="h-full w-1/3 animate-pulse" style={{ backgroundColor: 'var(--link-color)' }} />
            </div>
          )}
          <div ref={nativeHostRef} className="h-full w-full flex-1" />
        </div>
      );
    }

    // Native Chromium <webview> in compiled Electron desktop app (100% real browser rendering)
    if (isElectron) {
      const partition = ORBITS[tab.orbit].partition;
      return (
        <div className="relative flex h-full w-full flex-col bg-white">
          {tab.isLoading && (
            <div className="h-[2px] w-full overflow-hidden bg-transparent">
              <div className="h-full w-1/3 animate-pulse" style={{ backgroundColor: 'var(--link-color)' }} />
            </div>
          )}
          {loadError ? (
            <div className="chrome-canvas flex h-full w-full flex-col items-center justify-center p-6 text-center">
              <SiteFavicon url={tab.url} size={32} className="mb-3" />
              <h2 className="text-base font-semibold chrome-text">
                {lang === 'ru' ? 'Не удалось загрузить страницу' : 'This site can’t be reached'}
              </h2>
              <p className="mt-1 max-w-md text-xs chrome-text-muted">{loadError}</p>
              <div className="mt-4 flex gap-2">
                <button
                  onClick={() => {
                    setLoadError(null);
                    webviewRef.current?.reload?.();
                  }}
                  className="chrome-surface chrome-hover flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium chrome-text"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  {lang === 'ru' ? 'Повторить' : 'Reload'}
                </button>
                <button
                  onClick={() => onOpenExternal(tab.url)}
                  className="flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium"
                  style={{ backgroundColor: 'var(--link-color)', color: '#0b0c10' }}
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  {copy.openExternal}
                </button>
              </div>
            </div>
          ) : (
            <webview
              ref={webviewRef as React.RefObject<HTMLElement>}
              src={tab.url}
              partition={partition}
              allowpopups={true}
              className="h-full w-full flex-1 bg-white"
            />
          )}
        </div>
      );
    }

    // Web Preview / Mobile PWA: NEVER dump blocked sites into a broken white iframe!
    if (tryIframe) {
      return (
        <div className="flex h-full w-full flex-col">
          <div
            className="chrome-bar flex items-center justify-between gap-2 border-b px-3 py-1.5 text-xs"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <span className="truncate chrome-text-muted">{tab.url}</span>
            <div className="flex shrink-0 items-center gap-2">
              <button onClick={() => onOpenExternal(tab.url)} className="chrome-link font-medium">
                {copy.openExternal}
              </button>
              <button onClick={() => setTryIframe(false)} className="chrome-text-muted hover:text-[var(--text-primary)]">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <iframe
            key={`${tab.url}-${reloadNonce}`}
            src={tab.url}
            title={tab.title}
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
            className="h-full w-full flex-1 bg-white"
          />
        </div>
      );
    }

    return (
      <div className="chrome-canvas flex h-full w-full flex-col items-center justify-center px-6 py-10 text-center">
        <div className="chrome-surface flex max-w-md flex-col items-center rounded-2xl p-6 sm:p-7">
          <div className="chrome-input flex h-12 w-12 items-center justify-center rounded-xl">
            <SiteFavicon url={tab.url} size={24} />
          </div>
          <h2 className="mt-4 text-lg font-semibold chrome-text">{extractDomain(tab.url)}</h2>
          <p className="mt-1 max-w-full truncate text-xs chrome-text-muted">{tab.url}</p>
          <p className="mt-3 text-[13px] leading-relaxed chrome-text-secondary">
            {lang === 'ru'
              ? 'Этот сайт открывается напрямую в новой вкладке браузера (или в Chrome Custom Tab на Android), чтобы ничего не блокировалось. В десктопном приложении Vanta-Aether сайты открываются прямо внутри окна.'
              : 'This site opens directly in your browser (or Chrome Custom Tab on Android) so nothing gets blocked by iframe policies. In the desktop Vanta-Aether app, all sites render inside the window.'}
          </p>

          <div className="mt-5 flex w-full flex-col gap-2 sm:flex-row">
            <button
              onClick={() => onOpenExternal(tab.url)}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition"
              style={{
                backgroundColor: 'var(--link-color)',
                color: settings.theme === 'emerald' ? '#fff' : '#0b0c10',
              }}
            >
              <ExternalLink className="h-4 w-4" />
              {copy.openExternal}
            </button>
            <button
              onClick={() => onOpenReader(tab.url)}
              className="chrome-input chrome-hover flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition"
            >
              <BookOpen className="h-4 w-4" />
              {copy.openReader}
            </button>
          </div>

          <button
            onClick={() => setTryIframe(true)}
            className="mt-4 text-xs chrome-text-muted underline-offset-2 hover:underline"
          >
            {lang === 'ru' ? 'Попробовать встроить здесь (iframe)' : 'Try embedding inline (iframe)'}
          </button>
        </div>
      </div>
    );
  };

  return (
    <section
      className={`chrome-canvas relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden ${
        isSplitPane ? 'border-l' : ''
      }`}
      style={isSplitPane ? { borderColor: 'var(--border-subtle)' } : undefined}
    >
      {isSplitPane && onCloseSplit && (
        <div
          className="chrome-bar flex items-center justify-between border-b px-3 py-1"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <span className="truncate text-[11px] font-medium chrome-text-secondary">
            {tab.title}
          </span>
          <button
            onClick={onCloseSplit}
            className="chrome-hover flex h-5 w-5 items-center justify-center rounded chrome-text-muted"
            aria-label="Close split view"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-hidden">{renderContent()}</div>
    </section>
  );
}
