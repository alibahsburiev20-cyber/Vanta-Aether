import {
  Briefcase,
  Compass,
  Flame,
  Ghost,
  Globe,
  Layers,
  Network,
  Plus,
  Settings,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import { ORBITS } from '../core/blocklist';
import type { BookmarkItem, BrowserTab, Language, OrbitId } from '../core/types';
import { extractDomain, isAetherUrl, parseAetherUrl } from '../core/utils';
import { t } from '../i18n';

interface MobileNavProps {
  drawerOpen: boolean;
  activeOrbit: OrbitId;
  activeTab: BrowserTab;
  tabs: BrowserTab[];
  bookmarks: BookmarkItem[];
  totalBlocked: number;
  language: Language;
  onSetDrawerOpen: (open: boolean) => void;
  onSwitchOrbit: (orbit: OrbitId) => void;
  onFocusTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onNewTab: () => void;
  onNavigate: (url: string) => void;
  onVaporizeGhost: () => void;
}

const ORBIT_ICONS: Record<OrbitId, typeof Sparkles> = {
  aether: Compass,
  work: Briefcase,
  ghost: Ghost,
};

export function MobileNav({
  drawerOpen,
  activeOrbit,
  activeTab,
  tabs,
  bookmarks,
  totalBlocked,
  language,
  onSetDrawerOpen,
  onSwitchOrbit,
  onFocusTab,
  onCloseTab,
  onNewTab,
  onNavigate,
  onVaporizeGhost,
}: MobileNavProps) {
  const copy = t(language);
  const currentRoute = isAetherUrl(activeTab.url) ? parseAetherUrl(activeTab.url).route : 'web';
  const orbitTabs = tabs.filter((tab) => tab.orbit === activeOrbit);
  const ghostCount = tabs.filter((tab) => tab.orbit === 'ghost').length;

  return (
    <>
      {/* Slide-up Orbits & Tabs Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 flex items-end bg-black/68 backdrop-blur-sm md:hidden"
          onClick={() => onSetDrawerOpen(false)}
        >
          <div
            className="vanta-glass animate-aether-in flex max-h-[82dvh] w-full flex-col overflow-hidden rounded-t-3xl pb-[max(env(safe-area-inset-bottom),16px)]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drag handle + header */}
            <div className="flex flex-col items-center px-5 pt-2.5 pb-3">
              <span className="mb-3 h-1 w-10 rounded-full bg-white/20" />
              <div className="flex w-full items-center justify-between">
                <div>
                  <div className="text-sm font-semibold text-white">
                    {copy.orbits} &amp; {copy.tabs}
                  </div>
                  <div className="font-mono text-[10px] text-vanta-faint">
                    {tabs.length} {language === 'ru' ? 'открыто' : 'open'}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => {
                      onNavigate('aether://settings');
                      onSetDrawerOpen(false);
                    }}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-vanta-muted"
                    aria-label={copy.settings}
                  >
                    <Settings className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => onSetDrawerOpen(false)}
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.07] text-white"
                    aria-label="Close drawer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Orbit selector pills */}
            <div className="px-4 pb-3">
              <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-black/40 p-1.5">
                {(['aether', 'work', 'ghost'] as OrbitId[]).map((id) => {
                  const profile = ORBITS[id];
                  const Icon = ORBIT_ICONS[id];
                  const active = activeOrbit === id;
                  const count = tabs.filter((tb) => tb.orbit === id).length;
                  return (
                    <button
                      key={id}
                      onClick={() => onSwitchOrbit(id)}
                      className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-medium transition ${
                        active ? 'text-white' : 'text-vanta-muted'
                      }`}
                      style={
                        active
                          ? {
                              backgroundColor: `${profile.color}24`,
                              boxShadow: `inset 0 0 0 1px ${profile.color}50`,
                            }
                          : undefined
                      }
                    >
                      <Icon className="h-3.5 w-3.5" style={active ? { color: profile.color } : undefined} />
                      <span>{profile.name}</span>
                      <span className="font-mono text-[10px] opacity-60">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scrollable tabs + bookmarks */}
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-3">
              <button
                onClick={() => {
                  onNewTab();
                  onSetDrawerOpen(false);
                }}
                className="mb-3 flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-aether-accent/40 bg-aether-accent/[0.06] py-3 text-xs font-medium text-white"
              >
                <Plus className="h-4 w-4 text-aether-accent" />
                {copy.newTab}
              </button>

              <div className="grid grid-cols-2 gap-2">
                {orbitTabs.map((tab) => {
                  const isActive = tab.id === activeTab.id;
                  const orbitColor = ORBITS[tab.orbit].color;
                  return (
                    <div
                      key={tab.id}
                      onClick={() => {
                        onFocusTab(tab.id);
                        onSetDrawerOpen(false);
                      }}
                      className={`relative flex flex-col justify-between gap-2 rounded-2xl border p-3 text-left ${
                        isActive
                          ? 'border-white/25 bg-white/[0.09] text-white'
                          : 'border-white/[0.07] bg-black/35 text-vanta-muted'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className="flex h-6 w-6 items-center justify-center rounded-lg"
                          style={{ backgroundColor: `${orbitColor}22`, color: orbitColor }}
                        >
                          {isAetherUrl(tab.url) ? (
                            <Sparkles className="h-3.5 w-3.5" />
                          ) : (
                            <Globe className="h-3.5 w-3.5" />
                          )}
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onCloseTab(tab.id);
                          }}
                          className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/[0.06] text-vanta-faint"
                          aria-label="Close tab"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                      <div>
                        <div className="truncate text-xs font-medium text-white">{tab.title}</div>
                        <div className="truncate font-mono text-[10px] text-vanta-faint">
                          {extractDomain(tab.url)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {bookmarks.length > 0 && (
                <div className="mt-4">
                  <div className="mb-2 px-1 font-mono text-[10px] uppercase tracking-widest text-vanta-faint">
                    {copy.pinned}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {bookmarks.slice(0, 8).map((bm) => (
                      <button
                        key={bm.id}
                        onClick={() => {
                          onNavigate(bm.url);
                          onSetDrawerOpen(false);
                        }}
                        className="flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-xs text-vanta-ink"
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: ORBITS[bm.orbit].color }}
                        />
                        {bm.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {(activeOrbit === 'ghost' || ghostCount > 0) && (
                <button
                  onClick={() => {
                    onVaporizeGhost();
                    onSetDrawerOpen(false);
                  }}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-purple-400/35 bg-purple-500/15 py-2.5 text-xs font-medium text-purple-100"
                >
                  <Flame className="h-4 w-4 text-purple-300" />
                  {copy.vaporizeGhost}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Floating Mobile Bottom Dock */}
      <nav
        className="vanta-glass relative z-30 mx-2.5 mb-[max(env(safe-area-inset-bottom),8px)] flex shrink-0 items-center justify-around rounded-2xl px-1.5 py-1.5 md:hidden"
        aria-label="Mobile navigation"
      >
        <button
          onClick={() => onNavigate('aether://newtab')}
          className={`flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[10px] font-medium transition ${
            currentRoute === 'newtab' ? 'bg-aether-accent/15 text-aether-accent' : 'text-vanta-muted'
          }`}
        >
          <Sparkles className="h-4.5 w-4.5" />
          <span>Aether</span>
        </button>

        <button
          onClick={() => onNavigate('aether://graph')}
          className={`flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[10px] font-medium transition ${
            currentRoute === 'graph' ? 'bg-aether-accent/15 text-aether-accent' : 'text-vanta-muted'
          }`}
        >
          <Network className="h-4.5 w-4.5" />
          <span>{language === 'ru' ? 'Граф' : 'Graph'}</span>
        </button>

        <button
          onClick={() => onSetDrawerOpen(true)}
          className="relative flex flex-col items-center gap-0.5 rounded-xl bg-white/[0.06] px-4 py-1.5 text-[10px] font-medium text-white ring-1 ring-white/10"
        >
          <Layers className="h-4.5 w-4.5" style={{ color: ORBITS[activeOrbit].color }} />
          <span className="font-mono">{tabs.length}</span>
        </button>

        <button
          onClick={() => onNavigate('aether://shield')}
          className={`flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[10px] font-medium transition ${
            currentRoute === 'shield' ? 'bg-emerald-500/15 text-emerald-300' : 'text-vanta-muted'
          }`}
        >
          <Shield className="h-4.5 w-4.5" />
          <span className="font-mono">{totalBlocked}</span>
        </button>

        <button
          onClick={() => onNavigate('aether://settings')}
          className={`flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[10px] font-medium transition ${
            currentRoute === 'settings' ? 'bg-white/12 text-white' : 'text-vanta-muted'
          }`}
        >
          <Settings className="h-4.5 w-4.5" />
          <span>{language === 'ru' ? 'Опции' : 'Cfg'}</span>
        </button>
      </nav>
    </>
  );
}
