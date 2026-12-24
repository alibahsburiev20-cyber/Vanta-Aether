import { useState } from 'react';
import { Search, Shield } from 'lucide-react';
import type { BookmarkItem, OrbitId, SearchLens, VaultSnapshot } from '../../core/types';
import { buildSearchUrl, extractDomain } from '../../core/utils';
import { t } from '../../i18n';
import { AetherLogo } from '../AetherLogo';
import { SiteFavicon } from '../SiteFavicon';

interface NewTabPageProps {
  orbit: OrbitId;
  vault: VaultSnapshot;
  isElectron: boolean;
  onNavigate: (input: string) => void;
  onOpenTab: (url: string) => void;
}

export function NewTabPage({ vault, onNavigate }: NewTabPageProps) {
  const { settings, bookmarks, shieldStats } = vault;
  const lang = settings.language;
  const copy = t(lang);

  const [query, setQuery] = useState('');
  const [lens] = useState<SearchLens>(settings.defaultLens);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    if (/^https?:\/\//i.test(trimmed) || (!trimmed.includes(' ') && trimmed.includes('.'))) {
      onNavigate(trimmed);
      return;
    }
    onNavigate(buildSearchUrl(trimmed, lens));
  };

  const shortcuts: BookmarkItem[] = bookmarks.slice(0, 8);

  return (
    <div className="chrome-canvas flex h-full w-full flex-col items-center overflow-y-auto px-4 pt-[14vh] pb-10 sm:pt-[17vh]">
      <div className="flex w-full max-w-[600px] flex-col items-center">
        {/* Clean minimal brand mark + wordmark (like Brave / DuckDuckGo / Kagi) */}
        <div className="mb-7 flex items-center gap-3">
          <AetherLogo size={38} />
          <span className="text-3xl font-semibold tracking-tight chrome-text sm:text-[34px]">
            Vanta
          </span>
        </div>

        {/* Classic single search bar */}
        <form onSubmit={handleSubmit} className="w-full">
          <div className="chrome-input flex h-12 w-full items-center gap-3 rounded-full px-4 transition sm:h-[50px] sm:px-5">
            <Search className="h-4.5 w-4.5 shrink-0 chrome-text-muted" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={copy.searchPlaceholder}
              className="w-full bg-transparent text-[15px] chrome-text placeholder:opacity-50 focus:outline-none"
            />
            {query && (
              <button
                type="submit"
                className="shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium text-white transition"
                style={{ backgroundColor: 'var(--link-color)', color: settings.theme === 'emerald' ? '#fff' : '#0b0c10' }}
              >
                {lang === 'ru' ? 'Найти' : 'Search'}
              </button>
            )}
          </div>
        </form>

        {/* Classic shortcut tiles with real favicons */}
        {shortcuts.length > 0 && (
          <div className="mt-9 grid w-full max-w-[520px] grid-cols-4 gap-3 sm:grid-cols-4 sm:gap-4">
            {shortcuts.map((bm) => (
              <button
                key={bm.id}
                onClick={() => onNavigate(bm.url)}
                className="chrome-hover group flex flex-col items-center gap-2 rounded-xl px-2 py-3 transition"
                title={extractDomain(bm.url)}
              >
                <span className="chrome-surface flex h-12 w-12 items-center justify-center rounded-full">
                  <SiteFavicon url={bm.url} size={22} />
                </span>
                <span className="w-full truncate text-center text-xs chrome-text-secondary group-hover:text-[var(--text-primary)]">
                  {bm.title}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Quiet privacy status footer (Brave-style) */}
        <div className="mt-14 flex flex-wrap items-center justify-center gap-4 text-xs chrome-text-muted">
          <button
            onClick={() => onNavigate('aether://shield')}
            className="flex items-center gap-1.5 transition hover:text-[var(--text-primary)]"
          >
            <Shield className="h-3.5 w-3.5 text-emerald-500" />
            <span>
              {shieldStats.totalBlocked} {copy.blockedLabel}
            </span>
          </button>
          <span>·</span>
          <button
            onClick={() => onNavigate('aether://settings')}
            className="transition hover:text-[var(--text-primary)]"
          >
            {copy.settings}
          </button>
        </div>
      </div>
    </div>
  );
}
