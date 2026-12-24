import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Columns2,
  Command,
  Globe,
  Lock,
  Minus,
  RotateCw,
  Search,
  Shield,
  Sparkles,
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
      }
      setDraft(tab.url === 'aether://newtab' ? '' : tab.url);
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
    <header className="electron-drag relative z-30 flex h-14 shrink-0 items-center gap-1.5 px-2.5 pt-[max(env(safe-area-inset-top),4px)] sm:gap-2.5 sm:px-3">
      {isMac && <div className="w-16 shrink-0" />}

      {/* Navigation capsule */}
      <div className="electron-no-drag vanta-glass-subtle flex items-center gap-0.5 rounded-full p-0.5 sm:p-1">
        <button
          onClick={onBack}
          disabled={!tab.canGoBack}
          title={lang === 'ru' ? 'Назад' : 'Back'}
          className="flex h-7 w-7 items-center justify-center rounded-full text-vanta-muted transition hover:bg-white/10 hover:text-white disabled:opacity-30"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={onForward}
          disabled={!tab.canGoForward}
          title={lang === 'ru' ? 'Вперёд' : 'Forward'}
          className="hidden h-7 w-7 items-center justify-center rounded-full text-vanta-muted transition hover:bg-white/10 hover:text-white disabled:opacity-30 sm:flex"
        >
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={onReload}
          title={lang === 'ru' ? 'Обновить' : 'Reload'}
          className="flex h-7 w-7 items-center justify-center rounded-full text-vanta-muted transition hover:bg-white/10 hover:text-white"
        >
          <RotateCw className={`h-3.5 w-3.5 ${tab.isLoading ? 'animate-spin text-aether-accent' : ''}`} />
        </button>
      </div>

      {/* Dynamic Floating Omnibox */}
      <div className="electron-no-drag relative mx-auto flex min-w-0 w-full max-w-3xl flex-1 items-center">
        <div
          className={`flex h-9 w-full items-center gap-2 rounded-full px-2.5 transition-all duration-200 sm:px-3 ${
            focused
              ? 'vanta-glass shadow-glow'
              : 'vanta-glass-subtle hover:border-white/15'
          }`}
        >
          <span
            className="hidden h-5 items-center gap-1.5 rounded-full px-2 text-[10px] font-medium uppercase tracking-wider sm:flex"
            style={{
              backgroundColor: `${orbit.color}18`,
              color: orbit.color,
              border: `1px solid ${orbit.color}38`,
            }}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: orbit.color }} />
            {orbit.name}
          </span>
          <span
            className="h-2 w-2 shrink-0 rounded-full sm:hidden"
            style={{ backgroundColor: orbit.color }}
          />

          <span className="shrink-0 text-vanta-muted">
            {isInternal ? (
              <Sparkles className="h-3.5 w-3.5 text-aether-accent" />
            ) : isSecure ? (
              <Lock className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Globe className="h-3.5 w-3.5 text-vanta-muted" />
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
            className="w-full bg-transparent text-[13px] text-vanta-ink placeholder:text-vanta-faint focus:outline-none"
          />

          {tab.url !== 'aether://newtab' && (
            <button
              onClick={onToggleBookmark}
              title={isBookmarked ? copy.removeBookmark : copy.addBookmark}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-vanta-muted transition hover:bg-white/10 hover:text-white"
            >
              <Bookmark className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-aether-accent text-aether-accent' : ''}`} />
            </button>
          )}
        </div>

        {/* Suggestions Dropdown */}
        {focused && suggestions.length > 0 && (
          <div className="vanta-glass animate-aether-in absolute left-0 right-0 top-11 z-50 overflow-hidden rounded-2xl p-1.5">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                onMouseDown={(e) => {
                  e.preventDefault();
                  submit(suggestion);
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] text-vanta-ink/90 transition hover:bg-white/[0.07] hover:text-white"
              >
                <Search className="h-3.5 w-3.5 shrink-0 text-aether-accent/80" />
                <span className="truncate">{suggestion}</span>
              </button>
            ))}
            <div className="mt-1 flex items-center justify-between border-t border-white/[0.06] px-3 py-1.5 font-mono text-[10px] text-vanta-faint">
              <span>!code · !deep · !fact · !clean</span>
              <span>:graph · :shield · :settings</span>
            </div>
          </div>
        )}
      </div>

      {/* Right telemetry & action pills */}
      <div className="electron-no-drag flex shrink-0 items-center gap-1.5">
        <button
          onClick={onOpenShield}
          title={copy.shield}
          className={`vanta-glass-subtle hidden h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium transition hover:border-white/20 md:flex ${
            shieldEnabled ? 'text-emerald-300' : 'text-vanta-muted'
          }`}
        >
          <Shield className="h-3.5 w-3.5" />
          <span className="font-mono text-[11px] tabular-nums">{totalBlocked}</span>
        </button>

        <button
          onClick={onToggleSplit}
          title={`${copy.splitView} (Ctrl+\\)`}
          className={`vanta-glass-subtle hidden h-8 w-8 items-center justify-center rounded-full transition hover:border-white/20 md:flex ${
            isSplitOpen ? 'border-aether-accent/40 text-aether-accent shadow-glow' : 'text-vanta-muted hover:text-white'
          }`}
        >
          <Columns2 className="h-3.5 w-3.5" />
        </button>

        <button
          onClick={onOpenCommand}
          title={`${copy.commandPalette} (Ctrl+K)`}
          className="vanta-glass-subtle flex h-8 items-center gap-1.5 rounded-full px-2 text-xs text-vanta-muted transition hover:border-white/20 hover:text-white sm:px-2.5"
        >
          <Command className="h-3.5 w-3.5" />
          <span className="hidden font-mono text-[10px] text-vanta-faint sm:inline">K</span>
        </button>

        {/* Native frameless window controls (Windows / Linux Electron) */}
        {isElectron && !isMac && (
          <div className="ml-1 flex items-center gap-0.5 rounded-full border border-white/[0.06] bg-white/[0.03] p-0.5">
            <button
              onClick={() => window.vantaAPI?.windowAction('minimize')}
              className="flex h-7 w-7 items-center justify-center rounded-full text-vanta-muted transition hover:bg-white/10 hover:text-white"
              aria-label="Minimize"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => window.vantaAPI?.windowAction('maximize')}
              className="flex h-7 w-7 items-center justify-center rounded-full text-vanta-muted transition hover:bg-white/10 hover:text-white"
              aria-label={isMaximized ? 'Restore' : 'Maximize'}
            >
              <Square className="h-3 w-3" />
            </button>
            <button
              onClick={() => window.vantaAPI?.windowAction('close')}
              className="flex h-7 w-7 items-center justify-center rounded-full text-vanta-muted transition hover:bg-rose-500/80 hover:text-white"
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
