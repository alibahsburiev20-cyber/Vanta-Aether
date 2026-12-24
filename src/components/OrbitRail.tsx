import {
  Briefcase,
  Compass,
  Flame,
  Ghost,
  Globe,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import { ORBITS } from '../core/blocklist';
import type { BookmarkItem, BrowserTab, Language, OrbitId } from '../core/types';
import { extractDomain, isAetherUrl } from '../core/utils';
import { t } from '../i18n';
import { AetherLogo } from './AetherLogo';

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

const ORBIT_ICONS: Record<OrbitId, typeof Sparkles> = {
  aether: Compass,
  work: Briefcase,
  ghost: Ghost,
};

export function OrbitRail({
  expanded,
  activeOrbit,
  tabs,
  activeTabId,
  splitTabId,
  bookmarks,
  language,
  isElectron,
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
  const orbitBookmarks = bookmarks.filter((b) => b.orbit === activeOrbit).slice(0, 4);

  return (
    <aside
      className={`vanta-glass-subtle relative z-20 hidden h-full shrink-0 flex-col rounded-2xl transition-all duration-250 md:flex ${
        expanded ? 'w-60' : 'w-[60px]'
      }`}
    >
      {/* Brand header */}
      <div className="flex items-center justify-between px-3 py-3">
        <button
          onClick={() => onOpenInternal('aether://newtab')}
          className="flex items-center gap-2.5 overflow-hidden text-left"
        >
          <AetherLogo size={26} glow className="shrink-0" />
          {expanded && (
            <div className="min-w-0">
              <div className="truncate text-[13px] font-semibold tracking-wide text-white">
                Vanta-Aether
              </div>
              <div className="truncate font-mono text-[9px] uppercase tracking-widest text-vanta-faint">
                {isElectron ? copy.desktopBadge : copy.previewBadge}
              </div>
            </div>
          )}
        </button>
        {expanded && (
          <button
            onClick={onToggleExpand}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-vanta-muted transition hover:bg-white/10 hover:text-white"
            title={language === 'ru' ? 'Свернуть панель' : 'Collapse rail'}
          >
            <PanelLeftClose className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {!expanded && (
        <button
          onClick={onToggleExpand}
          className="mx-auto mb-2 flex h-7 w-7 items-center justify-center rounded-lg text-vanta-muted transition hover:bg-white/10 hover:text-white"
          title={language === 'ru' ? 'Развернуть панель' : 'Expand rail'}
        >
          <PanelLeftOpen className="h-3.5 w-3.5" />
        </button>
      )}

      {/* Orbit Switcher */}
      <div className={`px-2.5 pb-2 ${expanded ? '' : 'flex flex-col items-center gap-1'}`}>
        {expanded && (
          <div className="mb-1.5 px-1 font-mono text-[10px] uppercase tracking-widest text-vanta-faint">
            {copy.orbits}
          </div>
        )}
        <div className={expanded ? 'grid grid-cols-3 gap-1 rounded-xl bg-black/35 p-1' : 'flex flex-col gap-1'}>
          {(['aether', 'work', 'ghost'] as OrbitId[]).map((id) => {
            const profile = ORBITS[id];
            const Icon = ORBIT_ICONS[id];
            const active = activeOrbit === id;
            const count = tabs.filter((tb) => tb.orbit === id).length;
            return (
              <button
                key={id}
                onClick={() => onSwitchOrbit(id)}
                title={`${profile.name} (${count})`}
                className={`relative flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-medium transition ${
                  expanded ? 'px-1.5' : 'h-8 w-8'
                } ${active ? 'text-white' : 'text-vanta-muted hover:text-white'}`}
                style={
                  active
                    ? {
                        backgroundColor: `${profile.color}20`,
                        boxShadow: `inset 0 0 0 1px ${profile.color}48`,
                      }
                    : undefined
                }
              >
                <Icon className="h-3.5 w-3.5 shrink-0" style={active ? { color: profile.color } : undefined} />
                {expanded && <span className="truncate">{profile.name}</span>}
                {!expanded && count > 0 && (
                  <span
                    className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: profile.color }}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* New Tab Trigger */}
      <div className="px-2.5 pb-2">
        <button
          onClick={onNewTab}
          className={`flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-white/12 py-1.5 text-xs font-medium text-vanta-muted transition hover:border-aether-accent/45 hover:bg-aether-accent/[0.06] hover:text-white ${
            expanded ? 'px-2.5' : 'h-8 px-0'
          }`}
        >
          <Plus className="h-3.5 w-3.5 shrink-0" />
          {expanded && <span>{copy.newTab}</span>}
        </button>
      </div>

      {/* Active Orbit Tab Stack */}
      <div className="min-h-0 flex-1 overflow-y-auto px-2.5 py-1">
        {expanded && (
          <div className="mb-1.5 flex items-center justify-between px-1">
            <span className="font-mono text-[10px] uppercase tracking-widest text-vanta-faint">
              {copy.tabs}
            </span>
            <span className="font-mono text-[10px] text-vanta-faint">{orbitTabs.length}</span>
          </div>
        )}

        <div className="flex flex-col gap-1">
          {orbitTabs.map((tab) => {
            const isActive = tab.id === activeTabId;
            const isSplit = tab.id === splitTabId;
            const isInternal = isAetherUrl(tab.url);
            const orbitColor = ORBITS[tab.orbit].color;

            return (
              <div
                key={tab.id}
                onClick={() => onFocusTab(tab.id)}
                title={tab.title}
                className={`group flex cursor-pointer items-center gap-2 rounded-xl px-2 py-2 transition ${
                  isActive
                    ? 'bg-white/[0.09] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12)]'
                    : isSplit
                      ? 'bg-white/[0.045] text-vanta-ink shadow-[inset_0_0_0_1px_rgba(108,229,255,0.28)]'
                      : 'text-vanta-muted hover:bg-white/[0.05] hover:text-white'
                } ${expanded ? '' : 'justify-center px-0'}`}
              >
                <span
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md"
                  style={
                    isActive
                      ? { backgroundColor: `${orbitColor}22`, color: orbitColor }
                      : { backgroundColor: 'rgba(255,255,255,0.05)' }
                  }
                >
                  {isInternal ? (
                    <Sparkles className="h-3 w-3" />
                  ) : (
                    <Globe className="h-3 w-3" />
                  )}
                </span>

                {expanded && (
                  <>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[12px] font-medium leading-tight">{tab.title}</div>
                      <div className="truncate font-mono text-[10px] text-vanta-faint">
                        {extractDomain(tab.url)}
                      </div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onCloseTab(tab.id);
                      }}
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-vanta-faint opacity-0 transition hover:bg-white/10 hover:text-white group-hover:opacity-100"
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

        {/* Orbit Bookmarks */}
        {expanded && orbitBookmarks.length > 0 && (
          <div className="mt-4">
            <div className="mb-1.5 px-1 font-mono text-[10px] uppercase tracking-widest text-vanta-faint">
              {copy.pinned}
            </div>
            <div className="flex flex-col gap-0.5">
              {orbitBookmarks.map((bm) => (
                <button
                  key={bm.id}
                  onClick={() => onOpenInternal(bm.url)}
                  className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-vanta-muted transition hover:bg-white/[0.05] hover:text-white"
                >
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: ORBITS[bm.orbit].color }}
                  />
                  <span className="truncate">{bm.title}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Ghost Vaporize button when active */}
      {(activeOrbit === 'ghost' || ghostCount > 0) && (
        <div className="px-2.5 pb-1.5">
          <button
            onClick={onVaporizeGhost}
            title={copy.vaporizeGhost}
            className={`flex w-full items-center justify-center gap-1.5 rounded-xl border border-purple-400/25 bg-purple-500/10 py-1.5 text-[11px] font-medium text-purple-200 transition hover:border-purple-400/50 hover:bg-purple-500/20 ${
              expanded ? 'px-2.5' : 'h-8 px-0'
            }`}
          >
            <Flame className="h-3.5 w-3.5 shrink-0 text-purple-300" />
            {expanded && <span>{copy.vaporizeGhost}</span>}
          </button>
        </div>
      )}

      {/* Bottom utility dock */}
      <div className={`border-t border-white/[0.06] p-2 ${expanded ? 'grid grid-cols-3 gap-1' : 'flex flex-col items-center gap-1'}`}>
        <button
          onClick={() => onOpenInternal('aether://graph')}
          title={copy.graph}
          className="flex h-8 items-center justify-center gap-1 rounded-xl text-vanta-muted transition hover:bg-white/[0.07] hover:text-aether-accent"
        >
          <Network className="h-3.5 w-3.5" />
          {expanded && <span className="text-[10px]">Graph</span>}
        </button>
        <button
          onClick={() => onOpenInternal('aether://shield')}
          title={copy.shield}
          className="flex h-8 items-center justify-center gap-1 rounded-xl text-vanta-muted transition hover:bg-white/[0.07] hover:text-emerald-300"
        >
          <Shield className="h-3.5 w-3.5" />
          {expanded && <span className="text-[10px]">Shield</span>}
        </button>
        <button
          onClick={() => onOpenInternal('aether://settings')}
          title={copy.settings}
          className="flex h-8 items-center justify-center gap-1 rounded-xl text-vanta-muted transition hover:bg-white/[0.07] hover:text-white"
        >
          <Settings className="h-3.5 w-3.5" />
          {expanded && <span className="text-[10px]">Cfg</span>}
        </button>
      </div>
    </aside>
  );
}
