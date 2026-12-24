import { useState } from 'react';
import { BrowserViewport } from './components/BrowserViewport';
import { CommandPalette } from './components/CommandPalette';
import { MobileNav } from './components/MobileNav';
import { OrbitRail } from './components/OrbitRail';
import { ReaderModal } from './components/ReaderModal';
import { TitlebarOmnibox } from './components/TitlebarOmnibox';
import { openExternalUrl, useVantaStore } from './hooks/useVantaStore';

export default function App() {
  const store = useVantaStore();
  const [reloadNonce, setReloadNonce] = useState(0);
  const [readerUrl, setReaderUrl] = useState<string | null>(null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const { activeTab, splitTab, vault } = store;
  const isBookmarked = activeTab ? vault.bookmarks.some((b) => b.url === activeTab.url) : false;

  const openExternal = (url: string) => {
    void openExternalUrl(url);
  };

  if (!activeTab) return null;

  return (
    <div className="relative flex h-[100dvh] w-screen flex-col overflow-hidden bg-[#040407] text-vanta-ink">
      {/* Subtle obsidian horizon ambient backdrop */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(ellipse 55% 40% at 50% 0%, rgb(var(--aether-accent-rgb) / 0.08), transparent 65%), #040407',
        }}
      />

      {/* Floating glass topbar + omnibox */}
      <TitlebarOmnibox
        tab={activeTab}
        activeOrbit={store.activeOrbit}
        totalBlocked={vault.shieldStats.totalBlocked}
        shieldEnabled={vault.settings.shield.enabled}
        isBookmarked={isBookmarked}
        isSplitOpen={Boolean(splitTab)}
        isElectron={store.isElectron}
        isMaximized={store.isMaximized}
        settings={vault.settings}
        onNavigate={store.navigateActive}
        onBack={() => store.goBack(activeTab.id)}
        onForward={() => store.goForward(activeTab.id)}
        onReload={() => setReloadNonce((n) => n + 1)}
        onToggleBookmark={() => store.toggleBookmark(activeTab.url, activeTab.title, activeTab.orbit)}
        onOpenShield={() => store.navigateActive('aether://shield')}
        onToggleSplit={store.toggleSplitView}
        onOpenCommand={() => store.setCommandOpen(true)}
      />

      {/* Main spatial workspace: Orbit Rail (desktop) + Primary Viewport (+ Optional Split View) */}
      <main className="relative z-10 flex min-h-0 flex-1 gap-2.5 px-2 pb-2 pt-1 sm:px-2.5 sm:pb-2.5 sm:pt-1.5">
        <OrbitRail
          expanded={vault.settings.railExpanded}
          activeOrbit={store.activeOrbit}
          tabs={store.tabs}
          activeTabId={activeTab.id}
          splitTabId={splitTab?.id || null}
          bookmarks={vault.bookmarks}
          language={vault.settings.language}
          isElectron={store.isElectron}
          onToggleExpand={() =>
            store.saveSettings({
              ...vault.settings,
              railExpanded: !vault.settings.railExpanded,
            })
          }
          onSwitchOrbit={store.switchOrbit}
          onFocusTab={store.focusTab}
          onCloseTab={store.closeTab}
          onNewTab={() => store.openTab('aether://newtab', { orbit: store.activeOrbit })}
          onOpenInternal={store.navigateActive}
          onVaporizeGhost={store.vaporizeGhost}
        />

        <div className="flex min-h-0 min-w-0 flex-1 gap-2.5">
          <BrowserViewport
            tab={activeTab}
            allTabs={store.tabs}
            vault={vault}
            isElectron={store.isElectron}
            reloadNonce={reloadNonce}
            onNavigate={store.navigateTab}
            onOpenTab={store.openTab}
            onFocusTab={store.focusTab}
            onCloseTab={store.closeTab}
            onUpdateMeta={store.updateTabMeta}
            onToggleBookmark={(url, title) => store.toggleBookmark(url, title, activeTab.orbit)}
            onSaveSettings={store.saveSettings}
            onClearHistory={() => store.clearHistory()}
            onVaporizeGhost={store.vaporizeGhost}
            onOpenReader={setReaderUrl}
            onOpenExternal={openExternal}
          />

          {splitTab && (
            <BrowserViewport
              tab={splitTab}
              allTabs={store.tabs}
              vault={vault}
              isElectron={store.isElectron}
              isSplitPane
              reloadNonce={reloadNonce}
              onNavigate={store.navigateTab}
              onOpenTab={store.openTab}
              onFocusTab={store.focusTab}
              onCloseTab={store.closeTab}
              onCloseSplit={() => store.setSplitTabId(null)}
              onUpdateMeta={store.updateTabMeta}
              onToggleBookmark={(url, title) => store.toggleBookmark(url, title, splitTab.orbit)}
              onSaveSettings={store.saveSettings}
              onClearHistory={() => store.clearHistory()}
              onVaporizeGhost={store.vaporizeGhost}
              onOpenReader={setReaderUrl}
              onOpenExternal={openExternal}
            />
          )}
        </div>
      </main>

      {/* Mobile Bottom Dock & Orbits/Tabs Drawer */}
      <MobileNav
        drawerOpen={mobileDrawerOpen}
        activeOrbit={store.activeOrbit}
        activeTab={activeTab}
        tabs={store.tabs}
        bookmarks={vault.bookmarks}
        totalBlocked={vault.shieldStats.totalBlocked}
        language={vault.settings.language}
        onSetDrawerOpen={setMobileDrawerOpen}
        onSwitchOrbit={store.switchOrbit}
        onFocusTab={store.focusTab}
        onCloseTab={store.closeTab}
        onNewTab={() => store.openTab('aether://newtab', { orbit: store.activeOrbit })}
        onNavigate={store.navigateActive}
        onVaporizeGhost={store.vaporizeGhost}
      />

      {/* Command Palette (Ctrl/Cmd + K) */}
      <CommandPalette
        open={store.commandOpen}
        language={vault.settings.language}
        tabs={store.tabs}
        onClose={() => store.setCommandOpen(false)}
        onNavigate={store.navigateActive}
        onOpenTab={(url) => store.openTab(url, { orbit: store.activeOrbit })}
        onFocusTab={store.focusTab}
        onSwitchOrbit={store.switchOrbit}
        onToggleSplit={store.toggleSplitView}
        onSetTheme={(theme) => store.saveSettings({ ...vault.settings, theme })}
        onVaporizeGhost={store.vaporizeGhost}
      />

      {/* Reader View Modal */}
      <ReaderModal
        url={readerUrl}
        language={vault.settings.language}
        onClose={() => setReaderUrl(null)}
        onOpenExternal={openExternal}
      />

      {/* Subtle floating toast */}
      {store.toast && (
        <div className="vanta-glass animate-aether-in fixed bottom-20 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full px-4 py-2 text-xs font-medium text-white shadow-glow md:bottom-5">
          {store.toast}
        </div>
      )}
    </div>
  );
}
