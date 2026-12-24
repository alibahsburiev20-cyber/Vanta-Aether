import {
  Briefcase,
  EyeOff,
  Home,
  Layers,
  Network,
  Plus,
  Settings,
  Shield,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { ORBITS } from '../core/blocklist';
import type { BookmarkItem, BrowserTab, Language, OrbitId } from '../core/types';
import { extractDomain, isAetherUrl, parseAetherUrl } from '../core/utils';
import { t } from '../i18n';
import { SiteFavicon } from './SiteFavicon';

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

const PROFILE_ICONS: Record<OrbitId, typeof User> = {
  aether: User,
  work: Briefcase,
  ghost: EyeOff,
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
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 flex items-end bg-black/60 md:hidden"
          onClick={() => onSetDrawerOpen(false)}
        >
          <div
            className="chrome-bar animate-aether-in flex max-h-[82dvh] w-full flex-col overflow-hidden rounded-t-2xl border-t pb-[max(env(safe-area-inset-bottom),16px)]"
            style={{ borderColor: 'var(--border-subtle)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-col items-center px-4 pb-3 pt-2.5">
              <span className="mb-2.5 h-1 w-10 rounded-full" style={{ backgroundColor: 'var(--border-strong)' }} />
              <div className="flex w-full items-center justify-between">
                <div>
                  <div className="text-sm font-semibold chrome-text">
                    {copy.tabs} ({tabs.length})
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => {
                      onNavigate('aether://settings');
                      onSetDrawerOpen(false);
                    }}
                    className="chrome-input flex h-8 w-8 items-center justify-center rounded-lg"
                    aria-label={copy.settings}
                  >
                    <Settings className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => onSetDrawerOpen(false)}
                    className="chrome-input flex h-8 w-8 items-center justify-center rounded-lg"
                    aria-label="Close"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            <div className="px-4 pb-3">
              <div className="chrome-input grid grid-cols-3 gap-1 rounded-xl p-1">
                {(['aether', 'work', 'ghost'] as OrbitId[]).map((id) => {
                  const profile = ORBITS[id];
                  const Icon = PROFILE_ICONS[id];
                  const active = activeOrbit === id;
                  const count = tabs.filter((tb) => tb.orbit === id).length;
                  return (
                    <button
                      key={id}
                      onClick={() => onSwitchOrbit(id)}
                      className="flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition"
                      style={{
                        backgroundColor: active ? 'var(--bg-hover)' : 'transparent',
                        color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                      }}
                    >
                      <Icon className="h-3.5 w-3.5" style={active ? { color: profile.color } : undefined} />
                      <span>{profile.name}</span>
                      <span className="opacity-60">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-3">
              <button
                onClick={() => {
                  onNewTab();
                  onSetDrawerOpen(false);
                }}
                className="chrome-surface chrome-hover mb-3 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-medium chrome-text"
              >
                <Plus className="h-4 w-4" />
                {copy.newTab}
              </button>

              <div className="grid grid-cols-2 gap-2">
                {orbitTabs.map((tab) => {
                  const isActive = tab.id === activeTab.id;
                  return (
                    <div
                      key={tab.id}
                      onClick={() => {
                        onFocusTab(tab.id);
                        onSetDrawerOpen(false);
                      }}
                      className="chrome-surface flex flex-col justify-between gap-2 rounded-xl p-3 text-left"
                      style={isActive ? { borderColor: 'var(--link-color)' } : undefined}
                    >
                      <div className="flex items-start justify-between gap-2">
                        {isAetherUrl(tab.url) ? (
                          <Home className="h-4 w-4 chrome-text-muted" />
                        ) : (
                          <SiteFavicon url={tab.url} size={16} />
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onCloseTab(tab.id);
                          }}
                          className="chrome-hover flex h-6 w-6 items-center justify-center rounded chrome-text-muted"
                          aria-label="Close tab"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                      <div>
                        <div className="truncate text-xs font-medium chrome-text">{tab.title}</div>
                        <div className="truncate text-[10px] chrome-text-muted">{extractDomain(tab.url)}</div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {bookmarks.length > 0 && (
                <div className="mt-4">
                  <div className="mb-2 px-1 text-xs font-medium chrome-text-muted">{copy.pinned}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {bookmarks.slice(0, 8).map((bm) => (
                      <button
                        key={bm.id}
                        onClick={() => {
                          onNavigate(bm.url);
                          onSetDrawerOpen(false);
                        }}
                        className="chrome-surface flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs chrome-text"
                      >
                        <SiteFavicon url={bm.url} size={13} />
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
                  className="chrome-input mt-4 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-medium text-purple-300"
                >
                  <Trash2 className="h-4 w-4" />
                  {copy.vaporizeGhost}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Flat native-feeling mobile bottom bar */}
      <nav
        className="chrome-bar flex shrink-0 items-center justify-around border-t px-1 pt-1 pb-[max(env(safe-area-inset-bottom),6px)] md:hidden"
        style={{ borderColor: 'var(--border-subtle)' }}
        aria-label="Mobile navigation"
      >
        <button
          onClick={() => onNavigate('aether://newtab')}
          className={`flex flex-col items-center gap-0.5 rounded-lg px-3 py-1 text-[10px] font-medium ${
            currentRoute === 'newtab' ? 'text-[var(--link-color)]' : 'chrome-text-muted'
          }`}
        >
          <Home className="h-4.5 w-4.5" />
          <span>{language === 'ru' ? 'Поиск' : 'Home'}</span>
        </button>

        <button
          onClick={() => onNavigate('aether://graph')}
          className={`flex flex-col items-center gap-0.5 rounded-lg px-3 py-1 text-[10px] font-medium ${
            currentRoute === 'graph' ? 'text-[var(--link-color)]' : 'chrome-text-muted'
          }`}
        >
          <Network className="h-4.5 w-4.5" />
          <span>{language === 'ru' ? 'Карта' : 'Map'}</span>
        </button>

        <button
          onClick={() => onSetDrawerOpen(true)}
          className="flex flex-col items-center gap-0.5 rounded-lg px-3 py-1 text-[10px] font-medium chrome-text"
        >
          <Layers className="h-4.5 w-4.5" />
          <span>{tabs.length}</span>
        </button>

        <button
          onClick={() => onNavigate('aether://shield')}
          className={`flex flex-col items-center gap-0.5 rounded-lg px-3 py-1 text-[10px] font-medium ${
            currentRoute === 'shield' ? 'text-emerald-500' : 'chrome-text-muted'
          }`}
        >
          <Shield className="h-4.5 w-4.5" />
          <span>{totalBlocked}</span>
        </button>

        <button
          onClick={() => onNavigate('aether://settings')}
          className={`flex flex-col items-center gap-0.5 rounded-lg px-3 py-1 text-[10px] font-medium ${
            currentRoute === 'settings' ? 'text-[var(--link-color)]' : 'chrome-text-muted'
          }`}
        >
          <Settings className="h-4.5 w-4.5" />
          <span>{language === 'ru' ? 'Опции' : 'Settings'}</span>
        </button>
      </nav>
    </>
  );
}
