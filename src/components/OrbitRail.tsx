import {
  Briefcase,
  EyeOff,
  Home,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  Shield,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { ORBITS } from '../core/blocklist';
import type { BookmarkItem, BrowserTab, Language, OrbitId } from '../core/types';
import { isAetherUrl } from '../core/utils';
import { t } from '../i18n';
import { AetherLogo } from './AetherLogo';
import { SiteFavicon } from './SiteFavicon';

interface OrbitRailProps {
  expanded: boolean;
  activeOrbit: OrbitId;
  tabs: BrowserTab[];
  activeTabId: string;
  splitTabId: string | null;
  bookmarks: BookmarkItem[];
  language: Language;
  isElectron: boolean;
  onToggleExpand: () => void;
  onSwitchOrbit: (orbit: OrbitId) => void;
  onFocusTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onNewTab: () => void;
  onOpenInternal: (url: string) => void;
  onVaporizeGhost: () => void;
}

const PROFILE_ICONS: Record<OrbitId, typeof User> = {
  aether: User,
  work: Briefcase,
  ghost: EyeOff,
};

export function OrbitRail({
  expanded,
  activeOrbit,
  tabs,
  activeTabId,
  splitTabId,
  bookmarks,
  language,
  onToggleExpand,
  onSwitchOrbit,
  onFocusTab,
  onCloseTab,
  onNewTab,
  onOpenInternal,
  onVaporizeGhost,
}: OrbitRailProps) {
  const copy = t(language);
  const orbitTabs = tabs.filter((tab) => tab.orbit === activeOrbit);
  const ghostCount = tabs.filter((tab) => tab.orbit === 'ghost').length;

  return (
    <aside
      className={`chrome-bar hidden h-full shrink-0 flex-col border-r transition-[width] duration-150 md:flex ${
        expanded ? 'w-60' : 'w-14'
      }`}
    >
      {/* Top row: Brand + collapse toggle */}
      <div className="flex h-11 items-center justify-between px-2.5">
        <button
          onClick={() => onOpenInternal('aether://newtab')}
          className="flex items-center gap-2 overflow-hidden px-0.5 text-left"
        >
          <AetherLogo size={22} className="shrink-0" />
          {expanded && (
            <span className="truncate text-[13px] font-semibold chrome-text">
              Vanta-Aether
            </span>
          )}
        </button>
        {expanded && (
          <button
            onClick={onToggleExpand}
            className="chrome-hover flex h-7 w-7 items-center justify-center rounded-md chrome-text-muted"
            title={language === 'ru' ? 'Свернуть панель' : 'Collapse sidebar'}
          >
            <PanelLeftClose className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {!expanded && (
        <button
          onClick={onToggleExpand}
          className="chrome-hover mx-auto mb-2 flex h-8 w-8 items-center justify-center rounded-md chrome-text-muted"
          title={language === 'ru' ? 'Развернуть панель' : 'Expand sidebar'}
        >
          <PanelLeftOpen className="h-3.5 w-3.5" />
        </button>
      )}

      {/* Arc-style favorite shortcut tiles */}
      {expanded && bookmarks.length > 0 && (
        <div className="grid grid-cols-3 gap-1.5 px-2.5 pb-2.5">
          {bookmarks.slice(0, 6).map((bm) => (
            <button
              key={bm.id}
              onClick={() => onOpenInternal(bm.url)}
              title={bm.title}
              className="chrome-surface chrome-hover flex h-10 items-center justify-center rounded-lg transition"
            >
              <SiteFavicon url={bm.url} size={18} />
            </button>
          ))}
        </div>
      )}

      {/* New Tab button */}
      <div className="px-2.5 pb-2">
        <button
          onClick={onNewTab}
          className={`chrome-hover flex w-full items-center gap-2 rounded-lg py-1.5 text-[13px] chrome-text-secondary transition ${
            expanded ? 'px-2.5' : 'justify-center px-0'
          }`}
        >
          <Plus className="h-4 w-4 shrink-0" />
          {expanded && <span>{copy.newTab}</span>}
        </button>
      </div>

      {/* Flat vertical tab list (Arc / Edge / Vivaldi style) */}
      <div className="min-h-0 flex-1 overflow-y-auto px-2 py-0.5">
        <div className="flex flex-col gap-0.5">
          {orbitTabs.map((tab) => {
            const isActive = tab.id === activeTabId;
            const isSplit = tab.id === splitTabId;
            const isHome = tab.url === 'aether://newtab';

            return (
              <div
                key={tab.id}
                onClick={() => onFocusTab(tab.id)}
                title={tab.title}
                className={`group flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13px] transition ${
                  isActive
                    ? 'font-medium chrome-text'
                    : 'chrome-text-secondary chrome-hover'
                } ${expanded ? '' : 'justify-center px-0'}`}
                style={
                  isActive
                    ? { backgroundColor: 'var(--bg-hover)' }
                    : isSplit
                      ? { boxShadow: 'inset 0 0 0 1px var(--link-color)' }
                      : undefined
                }
              >
                {isHome || isAetherUrl(tab.url) ? (
                  <Home className="h-3.5 w-3.5 shrink-0 chrome-text-muted" />
                ) : (
                  <SiteFavicon url={tab.url} size={15} />
                )}

                {expanded && (
                  <>
                    <span className="min-w-0 flex-1 truncate">{tab.title}</span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onCloseTab(tab.id);
                      }}
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded chrome-text-muted opacity-0 transition hover:bg-black/20 hover:opacity-100 group-hover:opacity-75"
                      aria-label="Close tab"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Clear incognito button when relevant */}
      {(activeOrbit === 'ghost' || ghostCount > 0) && (
        <div className="px-2.5 pb-2">
          <button
            onClick={onVaporizeGhost}
            title={copy.vaporizeGhost}
            className={`flex w-full items-center justify-center gap-1.5 rounded-lg border border-purple-500/30 bg-purple-500/10 py-1.5 text-xs font-medium text-purple-300 transition hover:bg-purple-500/20 ${
              expanded ? 'px-2' : 'px-0'
            }`}
          >
            <Trash2 className="h-3.5 w-3.5 shrink-0" />
            {expanded && <span>{copy.vaporizeGhost}</span>}
          </button>
        </div>
      )}

      {/* Clean profile switcher (Personal / Work / Incognito) */}
      <div className="border-t px-2 py-2" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className={expanded ? 'flex items-center justify-between gap-1' : 'flex flex-col items-center gap-1'}>
          {(['aether', 'work', 'ghost'] as OrbitId[]).map((id) => {
            const profile = ORBITS[id];
            const Icon = PROFILE_ICONS[id];
            const active = activeOrbit === id;
            return (
              <button
                key={id}
                onClick={() => onSwitchOrbit(id)}
                title={profile.name}
                className={`chrome-hover flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-[11px] font-medium transition ${
                  active ? 'chrome-text' : 'chrome-text-muted'
                } ${expanded ? 'px-1.5' : 'w-8'}`}
                style={active ? { backgroundColor: 'var(--bg-hover)' } : undefined}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" style={active ? { color: profile.color } : undefined} />
                {expanded && <span className="truncate">{profile.name}</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom utility buttons */}
      <div
        className={`flex border-t px-2 py-1.5 ${
          expanded ? 'items-center justify-around' : 'flex-col items-center gap-1'
        }`}
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <button
          onClick={() => onOpenInternal('aether://graph')}
          title={copy.graph}
          className="chrome-hover flex h-8 w-8 items-center justify-center rounded-md chrome-text-muted hover:text-[var(--text-primary)]"
        >
          <Network className="h-4 w-4" />
        </button>
        <button
          onClick={() => onOpenInternal('aether://shield')}
          title={copy.shield}
          className="chrome-hover flex h-8 w-8 items-center justify-center rounded-md chrome-text-muted hover:text-[var(--text-primary)]"
        >
          <Shield className="h-4 w-4" />
        </button>
        <button
          onClick={() => onOpenInternal('aether://settings')}
          title={copy.settings}
          className="chrome-hover flex h-8 w-8 items-center justify-center rounded-md chrome-text-muted hover:text-[var(--text-primary)]"
        >
          <Settings className="h-4 w-4" />
        </button>
      </div>
    </aside>
  );
}
