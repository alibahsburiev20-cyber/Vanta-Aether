import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Columns2,
  Lock,
  Minus,
  RotateCw,
  Search,
  Shield,
  Square,
  X,
} from 'lucide-react';
import { ORBITS } from '../core/blocklist';
import type { BrowserTab, Language, OrbitId, VantaSettings } from '../core/types';
import { isAetherUrl, parseAetherUrl } from '../core/utils';
import { apiSuggest } from '../hooks/useVantaStore';
import { t } from '../i18n';

interface TitlebarOmniboxProps {
  tab: BrowserTab;
  activeOrbit: OrbitId;
  totalBlocked: number;
  shieldEnabled: boolean;
  isBookmarked: boolean;
  isSplitOpen: boolean;
  isElectron: boolean;
  isMaximized: boolean;
  settings: VantaSettings;
  onNavigate: (input: string) => void;
  onBack: () => void;
  onForward: () => void;
  onReload: () => void;
  onToggleBookmark: () => void;
  onOpenShield: () => void;
  onToggleSplit: () => void;
  onOpenCommand: () => void;
}

export function TitlebarOmnibox({
  tab,
  activeOrbit,
  totalBlocked,
  shieldEnabled,
  isBookmarked,
  isSplitOpen,
  isElectron,
  isMaximized,
  settings,
  onNavigate,
  onBack,
  onForward,
  onReload,
  onToggleBookmark,
  onOpenShield,
  onToggleSplit,
  onOpenCommand,
}: TitlebarOmniboxProps) {
  const lang: Language = settings.language;
  const copy = t(lang);
  const orbit = ORBITS[activeOrbit];

  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(tab.url);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!focused) {
      if (isAetherUrl(tab.url)) {
        const { route, params } = parseAetherUrl(tab.url);
        if (route === 'search') {
          setDraft(params.get('q') || '');
          return;
        }
        setDraft(tab.url === 'aether://newtab' ? '' : tab.url);
        return;
      }
      setDraft(tab.url);
    }
  }, [tab.url, focused]);

  useEffect(() => {
    if (!focused) return;
    let active = true;
    const timer = window.setTimeout(() => {
      apiSuggest(draft).then((items) => {
        if (active) setSuggestions(items);
      });
    }, 90);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [draft, focused]);

  const submit = (value: string) => {
    if (!value.trim()) return;
    onNavigate(value.trim());
    setFocused(false);
    inputRef.current?.blur();
  };

  const isInternal = isAetherUrl(tab.url);
  const isSecure = tab.url.startsWith('https://');
  const isMac = isElectron && window.vantaAPI?.platform === 'darwin';

  return (
    <header className="electron-drag chrome-bar relative z-30 flex h-12 shrink-0 items-center gap-2 border-b px-2.5 pt-[env(safe-area-inset-top)] sm:px-3">
      {isMac && <div className="w-16 shrink-0" />}

      {/* Standard Back / Forward / Reload */}
      <div className="electron-no-drag flex items-center gap-0.5">
        <button
          onClick={onBack}
          disabled={!tab.canGoBack}
          title={lang === 'ru' ? 'Назад' : 'Back'}
          className="chrome-hover flex h-8 w-8 items-center justify-center rounded-md chrome-text-secondary disabled:opacity-30"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <button
          onClick={onForward}
          disabled={!tab.canGoForward}
          title={lang === 'ru' ? 'Вперёд' : 'Forward'}
          className="chrome-hover hidden h-8 w-8 items-center justify-center rounded-md chrome-text-secondary disabled:opacity-30 sm:flex"
        >
          <ArrowRight className="h-4 w-4" />
        </button>
        <button
          onClick={onReload}
          title={lang === 'ru' ? 'Обновить' : 'Reload'}
          className="chrome-hover flex h-8 w-8 items-center justify-center rounded-md chrome-text-secondary"
        >
          <RotateCw className={`h-3.5 w-3.5 ${tab.isLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Real Browser Omnibox (Chrome / Brave / Kagi style) */}
      <div className="electron-no-drag relative mx-auto flex min-w-0 max-w-2xl flex-1 items-center">
        <div className="chrome-input flex h-8 w-full items-center gap-2 rounded-full px-3 transition">
          <span className="shrink-0 chrome-text-muted">
            {isInternal ? (
              <Search className="h-3.5 w-3.5" />
            ) : isSecure ? (
              <Lock className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <Search className="h-3.5 w-3.5" />
            )}
          </span>

          <input
            ref={inputRef}
            value={draft}
            onFocus={(e) => {
              setFocused(true);
              e.currentTarget.select();
            }}
            onBlur={() => {
              window.setTimeout(() => setFocused(false), 160);
            }}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                submit(draft);
              } else if (e.key === 'Escape') {
                setFocused(false);
                inputRef.current?.blur();
              }
            }}
            placeholder={copy.omniboxPlaceholder}
            spellCheck={false}
            className="w-full bg-transparent text-[13px] chrome-text placeholder:opacity-50 focus:outline-none"
          />

          {tab.url !== 'aether://newtab' && (
            <button
              onClick={onToggleBookmark}
              title={isBookmarked ? copy.removeBookmark : copy.addBookmark}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full chrome-text-muted transition hover:opacity-100"
            >
              <Bookmark className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-current text-[var(--link-color)]' : ''}`} />
            </button>
          )}

          {/* Profile indicator dot for Work / Incognito */}
          {activeOrbit !== 'aether' && (
            <span
              className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium"
              style={{ backgroundColor: `${orbit.color}22`, color: orbit.color }}
            >
              {orbit.name}
            </span>
          )}
        </div>

        {/* Clean autocomplete dropdown */}
        {focused && suggestions.length > 0 && (
          <div className="chrome-surface animate-aether-in absolute left-0 right-0 top-10 z-50 overflow-hidden rounded-xl py-1 shadow-xl">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                onMouseDown={(e) => {
                  e.preventDefault();
                  submit(suggestion);
                }}
                className="chrome-hover flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-[13px] chrome-text"
              >
                <Search className="h-3.5 w-3.5 shrink-0 chrome-text-muted" />
                <span className="truncate">{suggestion}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Right toolbar icons (Brave-style shield + Split View + Commands) */}
      <div className="electron-no-drag flex shrink-0 items-center gap-1">
        <button
          onClick={onOpenShield}
          title={`${copy.shield}: ${totalBlocked}`}
          className={`chrome-hover hidden h-8 items-center gap-1.5 rounded-md px-2 text-xs font-medium md:flex ${
            shieldEnabled ? 'text-emerald-500' : 'chrome-text-muted'
          }`}
        >
          <Shield className="h-4 w-4" />
          <span className="tabular-nums">{totalBlocked}</span>
        </button>

        <button
          onClick={onToggleSplit}
          title={`${copy.splitView} (Ctrl+\\)`}
          className={`chrome-hover hidden h-8 w-8 items-center justify-center rounded-md md:flex ${
            isSplitOpen ? 'text-[var(--link-color)]' : 'chrome-text-secondary'
          }`}
        >
          <Columns2 className="h-4 w-4" />
        </button>

        <button
          onClick={onOpenCommand}
          title={`${copy.commandPalette} (Ctrl+K)`}
          className="chrome-hover flex h-8 items-center gap-1 rounded-md px-2 text-[11px] font-medium chrome-text-secondary"
        >
          <span className="hidden sm:inline">Ctrl+K</span>
          <Search className="h-3.5 w-3.5 sm:hidden" />
        </button>

        {/* Native Electron window controls */}
        {isElectron && !isMac && (
          <div className="ml-1 flex items-center gap-0.5 pl-1 border-l" style={{ borderColor: 'var(--border-subtle)' }}>
            <button
              onClick={() => window.vantaAPI?.windowAction('minimize')}
              className="chrome-hover flex h-7 w-7 items-center justify-center rounded chrome-text-secondary"
              aria-label="Minimize"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => window.vantaAPI?.windowAction('maximize')}
              className="chrome-hover flex h-7 w-7 items-center justify-center rounded chrome-text-secondary"
              aria-label={isMaximized ? 'Restore' : 'Maximize'}
            >
              <Square className="h-3 w-3" />
            </button>
            <button
              onClick={() => window.vantaAPI?.windowAction('close')}
              className="flex h-7 w-7 items-center justify-center rounded chrome-text-secondary hover:bg-red-600 hover:text-white"
              aria-label="Close"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
