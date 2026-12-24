import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Briefcase,
  Columns2,
  EyeOff,
  Globe,
  Image as ImageIcon,
  Network,
  Newspaper,
  Palette,
  Play,
  Plus,
  Search,
  Settings,
  Shield,
  Trash2,
  User,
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
      { id: 'newtab', label: ru ? 'Новая вкладка' : 'New tab', hint: 'Ctrl+T', group: ru ? 'Действия' : 'Actions', icon: Plus, run: () => onOpenTab('aether://newtab') },
      { id: 'split', label: ru ? 'Два окна рядом' : 'Split view', hint: 'Ctrl+\\', group: ru ? 'Действия' : 'Actions', icon: Columns2, run: onToggleSplit },
      { id: 'graph', label: ru ? 'Карта вкладок' : 'Tab map', group: ru ? 'Разделы' : 'Pages', icon: Network, run: () => onNavigate('aether://graph') },
      { id: 'shield', label: ru ? 'Защита и блокировщик' : 'Privacy shield', group: ru ? 'Разделы' : 'Pages', icon: Shield, run: () => onNavigate('aether://shield') },
      { id: 'settings', label: ru ? 'Настройки' : 'Settings', group: ru ? 'Разделы' : 'Pages', icon: Settings, run: () => onNavigate('aether://settings') },
      { id: 'orbit-aether', label: ru ? 'Профиль: Личный' : 'Profile: Personal', group: ru ? 'Профили' : 'Profiles', icon: User, run: () => onSwitchOrbit('aether') },
      { id: 'orbit-work', label: ru ? 'Профиль: Работа' : 'Profile: Work', group: ru ? 'Профили' : 'Profiles', icon: Briefcase, run: () => onSwitchOrbit('work') },
      { id: 'orbit-ghost', label: ru ? 'Профиль: Инкогнито' : 'Profile: Incognito', group: ru ? 'Профили' : 'Profiles', icon: EyeOff, run: () => onSwitchOrbit('ghost') },
      { id: 'vaporize', label: ru ? 'Очистить инкогнито' : 'Clear incognito data', group: ru ? 'Приватность' : 'Privacy', icon: Trash2, run: onVaporizeGhost },
      { id: 'theme-glacier', label: ru ? 'Тема: Тёмная' : 'Theme: Dark', group: ru ? 'Темы' : 'Themes', icon: Palette, run: () => onSetTheme('glacier') },
      { id: 'theme-nebula', label: ru ? 'Тема: Чёрная (OLED)' : 'Theme: Black (OLED)', group: ru ? 'Темы' : 'Themes', icon: Palette, run: () => onSetTheme('nebula') },
      { id: 'theme-solar', label: ru ? 'Тема: Графит' : 'Theme: Warm', group: ru ? 'Темы' : 'Themes', icon: Palette, run: () => onSetTheme('solar') },
      { id: 'theme-emerald', label: ru ? 'Тема: Светлая' : 'Theme: Light', group: ru ? 'Темы' : 'Themes', icon: Palette, run: () => onSetTheme('emerald') },
    ];

    const tabActions: CommandAction[] = tabs.map((tab) => ({
      id: `tab_${tab.id}`,
      label: tab.title,
      group: ru ? 'Вкладки' : 'Tabs',
      icon: Globe,
      run: () => onFocusTab(tab.id),
    }));

    const searchShortcut: CommandAction[] = query.trim()
      ? [
          {
            id: 'search_direct',
            label: ru ? `Найти «${query.trim()}»` : `Search “${query.trim()}”`,
            hint: 'Enter',
            group: ru ? 'Поиск' : 'Search',
            icon: Search,
            run: () => onNavigate(buildSearchUrl(query.trim(), 'all')),
          },
          {
            id: 'search_images',
            label: ru ? `Картинки: «${query.trim()}»` : `Images: “${query.trim()}”`,
            hint: '!img',
            group: ru ? 'Поиск' : 'Search',
            icon: ImageIcon,
            run: () => onNavigate(buildSearchUrl(query.trim(), 'images')),
          },
          {
            id: 'search_videos',
            label: ru ? `Видео: «${query.trim()}»` : `Videos: “${query.trim()}”`,
            hint: '!video',
            group: ru ? 'Поиск' : 'Search',
            icon: Play,
            run: () => onNavigate(buildSearchUrl(query.trim(), 'videos')),
          },
          {
            id: 'search_news',
            label: ru ? `Новости: «${query.trim()}»` : `News: “${query.trim()}”`,
            hint: '!news',
            group: ru ? 'Поиск' : 'Search',
            icon: Newspaper,
            run: () => onNavigate(buildSearchUrl(query.trim(), 'news')),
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
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-[12vh]" onClick={onClose}>
      <div
        className="chrome-surface animate-aether-in w-full max-w-lg overflow-hidden rounded-xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b px-4 py-3" style={{ borderColor: 'var(--border-subtle)' }}>
          <Search className="h-4 w-4 chrome-text-muted" />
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
            placeholder={language === 'ru' ? 'Поиск команды, вкладки или сайта…' : 'Search commands, tabs, or web…'}
            className="w-full bg-transparent text-sm chrome-text placeholder:opacity-50 focus:outline-none"
          />
          <button onClick={onClose} className="rounded px-1.5 py-0.5 text-[10px] chrome-text-muted" style={{ backgroundColor: 'var(--bg-hover)' }}>
            Esc
          </button>
        </div>

        <div className="max-h-[340px] overflow-y-auto p-1.5">
          {actions.map((action, idx) => {
            const Icon = action.icon;
            const active = idx === selectedIndex;
            return (
              <button
                key={action.id}
                onMouseEnter={() => setSelectedIndex(idx)}
                onClick={() => runAction(action)}
                className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-[13px] transition"
                style={{
                  backgroundColor: active ? 'var(--bg-hover)' : 'transparent',
                  color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                }}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0 chrome-text-muted" />
                  <span className="truncate">{action.label}</span>
                </div>
                <span className="shrink-0 text-[11px] chrome-text-muted">{action.hint || action.group}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
