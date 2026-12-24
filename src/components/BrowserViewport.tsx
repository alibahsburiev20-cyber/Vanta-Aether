import { useEffect, useRef } from 'react';
import { BookOpen, ExternalLink, Info, X } from 'lucide-react';
import { ORBITS } from '../core/blocklist';
import type { BrowserTab, OrbitId, SearchLens, VantaSettings, VaultSnapshot } from '../core/types';
import { isAetherUrl, parseAetherUrl } from '../core/utils';
import { t } from '../i18n';
import { GraphPage } from './pages/GraphPage';
import { NewTabPage } from './pages/NewTabPage';
import { SearchPage } from './pages/SearchPage';
import { SettingsPage } from './pages/SettingsPage';
import { ShieldPage } from './pages/ShieldPage';

interface BrowserViewportProps {
  tab: BrowserTab;
  allTabs: BrowserTab[];
  vault: VaultSnapshot;
  isElectron: boolean;
  isSplitPane?: boolean;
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

    const onStart = () => onUpdateMeta(tab.id, { isLoading: true });
    const onStop = () => {
      onUpdateMeta(tab.id, {
        isLoading: false,
        title: wv.getTitle?.() || tab.title,
        canGoBack: Boolean(wv.canGoBack?.()),
        canGoForward: Boolean(wv.canGoForward?.()),
      });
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
    wv.addEventListener('page-title-updated', onTitle);
    wv.addEventListener('did-navigate', onDidNav);
    wv.addEventListener('did-navigate-in-page', onDidNav);

    return () => {
      wv.removeEventListener('did-start-loading', onStart);
      wv.removeEventListener('did-stop-loading', onStop);
      wv.removeEventListener('page-title-updated', onTitle);
      wv.removeEventListener('did-navigate', onDidNav);
      wv.removeEventListener('did-navigate-in-page', onDidNav);
    };
  }, [isElectron, tab.id, tab.url, tab.title, onUpdateMeta]);

  useEffect(() => {
    if (!isElectron || isAetherUrl(tab.url) || reloadNonce === 0) return;
    webviewRef.current?.reload?.();
  }, [reloadNonce, isElectron, tab.url]);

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
            onNavigate={(url) => onNavigate(tab.id, url)}
            onOpenNewTab={(url) => onOpenTab(url, { orbit: tab.orbit, parentId: tab.id })}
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
            onOpenUrl={(url) => onNavigate(tab.id, url)}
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
          onNavigate={(url) => onNavigate(tab.id, url)}
          onOpenTab={(url) => onOpenTab(url, { orbit: tab.orbit, parentId: tab.id })}
        />
      );
    }

    // Real Chromium <webview> in compiled Electron desktop app
    if (isElectron) {
      const partition = ORBITS[tab.orbit].partition;
      return (
        <webview
          ref={webviewRef as React.RefObject<HTMLElement>}
          src={tab.url}
          partition={partition}
          allowpopups={true}
          className="h-full w-full bg-white"
        />
      );
    }

    // Mobile / Web Live Preview graceful browser shell with Reader View & External Browser (Chrome Custom Tab on Android)
    return (
      <div className="flex h-full w-full flex-col bg-[#07080d]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#0a0c14] px-3 py-2 text-xs sm:px-4">
          <div className="flex min-w-0 items-center gap-2 text-vanta-muted">
            <Info className="h-3.5 w-3.5 shrink-0 text-aether-accent" />
            <span className="truncate">
              <strong className="font-medium text-white">{copy.webPreviewBannerTitle}:</strong>{' '}
              <span className="hidden sm:inline">{copy.webPreviewBannerBody}</span>
              <span className="sm:hidden">{tab.url}</span>
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              onClick={() => onOpenReader(tab.url)}
              className="flex items-center gap-1.5 rounded-lg bg-aether-accent/15 px-2.5 py-1 text-[11px] font-medium text-aether-accent ring-1 ring-aether-accent/35 hover:bg-aether-accent/25 hover:text-white"
            >
              <BookOpen className="h-3 w-3" />
              {copy.openReader}
            </button>
            <button
              onClick={() => onOpenExternal(tab.url)}
              className="flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-vanta-muted hover:text-white"
            >
              <ExternalLink className="h-3 w-3" />
              {copy.openExternal}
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
  };

  return (
    <section className="vanta-glass-subtle relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-2xl">
      {isSplitPane && onCloseSplit && (
        <div className="flex items-center justify-between border-b border-white/[0.07] bg-black/40 px-3 py-1.5">
          <span className="truncate font-mono text-[10px] uppercase tracking-wider text-aether-accent">
            Split · {tab.title}
          </span>
          <button
            onClick={onCloseSplit}
            className="flex h-5 w-5 items-center justify-center rounded-md text-vanta-muted hover:bg-white/10 hover:text-white"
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
