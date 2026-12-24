import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Briefcase,
  Code2,
  Columns2,
  Compass,
  Flame,
  Ghost,
  Network,
  Palette,
  Plus,
  Search,
  Settings,
  Shield,
  Sparkles,
} from 'lucide-react';
import type { AuroraTheme, BrowserTab, Language, OrbitId } from '../core/types';
import { buildSearchUrl } from '../core/utils';

interface CommandAction {
  id: string;
  label: string;
  hint?: string;
  group: string;
  icon: typeof Search;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  language: Language;
  tabs: BrowserTab[];
  onClose: () => void;
  onNavigate: (url: string) => void;
  onOpenTab: (url: string) => void;
  onFocusTab: (tabId: string) => void;
  onSwitchOrbit: (orbit: OrbitId) => void;
  onToggleSplit: () => void;
  onSetTheme: (theme: AuroraTheme) => void;
  onVaporizeGhost: () => void;
}

export function CommandPalette({
  open,
  language,
  tabs,
  onClose,
  onNavigate,
  onOpenTab,
  onFocusTab,
  onSwitchOrbit,
  onToggleSplit,
  onSetTheme,
  onVaporizeGhost,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const actions = useMemo<CommandAction[]>(() => {
    const ru = language === 'ru';
    const base: CommandAction[] = [
      {
        id: 'newtab',
        label: ru ? 'Открыть новую вкладку Aether' : 'Open new Aether tab',
        hint: 'Ctrl+T',
        group: ru ? 'Действия' : 'Actions',
        icon: Plus,
        run: () => onOpenTab('aether://newtab'),
      },
      {
        id: 'graph',
        label: ru ? 'Открыть пространственный граф орбит' : 'Open Spatial Orbit Graph',
        hint: ':graph',
        group: ru ? 'Навигация' : 'Navigation',
        icon: Network,
        run: () => onNavigate('aether://graph'),
      },
      {
        id: 'shield',
        label: ru ? 'Открыть Щит и радар трекеров' : 'Open Shield & Tracker Radar',
        hint: ':shield',
        group: ru ? 'Навигация' : 'Navigation',
        icon: Shield,
        run: () => onNavigate('aether://shield'),
      },
      {
        id: 'split',
        label: ru ? 'Переключить режим двух экранов' : 'Toggle Split View',
        hint: 'Ctrl+\\',
        group: ru ? 'Действия' : 'Actions',
        icon: Columns2,
        run: onToggleSplit,
      },
      {
        id: 'settings',
        label: ru ? 'Настройки Vanta-Aether' : 'Vanta-Aether Settings',
        hint: ':settings',
        group: ru ? 'Навигация' : 'Navigation',
        icon: Settings,
        run: () => onNavigate('aether://settings'),
      },
      {
        id: 'orbit-aether',
        label: ru ? 'Переключить на орбиту Aether' : 'Switch to Aether Orbit',
        group: ru ? 'Орбиты' : 'Orbits',
        icon: Compass,
        run: () => onSwitchOrbit('aether'),
      },
      {
        id: 'orbit-work',
        label: ru ? 'Переключить на орбиту Work' : 'Switch to Work Orbit',
        group: ru ? 'Орбиты' : 'Orbits',
        icon: Briefcase,
        run: () => onSwitchOrbit('work'),
      },
      {
        id: 'orbit-ghost',
        label: ru ? 'Переключить на стелс-орбиту Ghost' : 'Switch to Ghost Stealth Orbit',
        group: ru ? 'Орбиты' : 'Orbits',
        icon: Ghost,
        run: () => onSwitchOrbit('ghost'),
      },
      {
        id: 'vaporize',
        label: ru ? 'Испарить сессию Ghost' : 'Vaporize Ghost session',
        group: ru ? 'Приватность' : 'Privacy',
        icon: Flame,
        run: onVaporizeGhost,
      },
      {
        id: 'theme-glacier',
        label: ru ? 'Тема: Glacier (Ледяной циан)' : 'Theme: Glacier Cyan',
        group: ru ? 'Темы' : 'Themes',
        icon: Palette,
        run: () => onSetTheme('glacier'),
      },
      {
        id: 'theme-nebula',
        label: ru ? 'Тема: Nebula (Эфирный фиолет)' : 'Theme: Nebula Violet',
        group: ru ? 'Темы' : 'Themes',
        icon: Palette,
        run: () => onSetTheme('nebula'),
      },
      {
        id: 'theme-solar',
        label: ru ? 'Тема: Solar (Янтарь)' : 'Theme: Solar Ember',
        group: ru ? 'Темы' : 'Themes',
        icon: Palette,
        run: () => onSetTheme('solar'),
      },
      {
        id: 'theme-emerald',
        label: ru ? 'Тема: Emerald (Северное сияние)' : 'Theme: Emerald Mist',
        group: ru ? 'Темы' : 'Themes',
        icon: Palette,
        run: () => onSetTheme('emerald'),
      },
    ];

    const tabActions: CommandAction[] = tabs.map((tab) => ({
      id: `tab_${tab.id}`,
      label: tab.title,
      hint: tab.orbit.toUpperCase(),
      group: ru ? 'Открытые вкладки' : 'Open Tabs',
      icon: Sparkles,
      run: () => onFocusTab(tab.id),
    }));

    const searchShortcut: CommandAction[] = query.trim()
      ? [
          {
            id: 'search_direct',
            label: ru ? `Искать «${query.trim()}» в Aether` : `Search “${query.trim()}” in Aether`,
            hint: 'Enter',
            group: ru ? 'Поиск' : 'Search',
            icon: Search,
            run: () => onNavigate(buildSearchUrl(query.trim(), 'all')),
          },
          {
            id: 'search_code',
            label: ru ? `Искать код: «${query.trim()}»` : `Search code: “${query.trim()}”`,
            hint: '!code',
            group: ru ? 'Поиск' : 'Search',
            icon: Code2,
            run: () => onNavigate(buildSearchUrl(query.trim(), 'code')),
          },
        ]
      : [];

    const all = [...searchShortcut, ...base, ...tabActions];
    if (!query.trim()) return all;
    const q = query.trim().toLowerCase();
    return all.filter(
      (item) =>
        item.id.startsWith('search_') ||
        item.label.toLowerCase().includes(q) ||
        (item.hint || '').toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q),
    );
  }, [language, tabs, query, onNavigate, onOpenTab, onFocusTab, onSwitchOrbit, onToggleSplit, onSetTheme, onVaporizeGhost]);

  if (!open) return null;

  const runAction = (action?: CommandAction) => {
    if (!action) return;
    onClose();
    action.run();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-4 pt-[14vh] backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="vanta-glass animate-aether-in w-full max-w-xl overflow-hidden rounded-2xl shadow-obsidian"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-white/[0.08] px-4 py-3.5">
          <Search className="h-4 w-4 text-aether-accent" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIndex((i) => Math.min(actions.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIndex((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                runAction(actions[selectedIndex] || actions[0]);
              } else if (e.key === 'Escape') {
                onClose();
              }
            }}
            placeholder={
              language === 'ru'
                ? 'Введите команду, тему, орбиту или запрос для поиска…'
                : 'Type a command, theme, orbit, or search query…'
            }
            className="w-full bg-transparent text-sm text-white placeholder:text-vanta-faint focus:outline-none"
          />
          <button
            onClick={onClose}
            className="rounded-md border border-white/10 px-1.5 py-0.5 font-mono text-[10px] text-vanta-faint hover:text-white"
          >
            ESC
          </button>
        </div>

        <div className="max-h-[360px] overflow-y-auto p-2">
          {actions.map((action, idx) => {
            const Icon = action.icon;
            const active = idx === selectedIndex;
            return (
              <button
                key={action.id}
                onMouseEnter={() => setSelectedIndex(idx)}
                onClick={() => runAction(action)}
                className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                  active ? 'bg-aether-accent/15 text-white' : 'text-vanta-muted hover:text-white'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-aether-accent' : 'text-vanta-faint'}`} />
                  <span className="truncate text-[13px]">{action.label}</span>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-[10px] text-vanta-faint">{action.group}</span>
                  {action.hint && (
                    <span className="rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-vanta-muted">
                      {action.hint}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
