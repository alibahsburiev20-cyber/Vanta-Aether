import { useState } from 'react';
import { Check, Image as ImageIcon, Search, Shield, X } from 'lucide-react';
import type { BookmarkItem, OrbitId, SearchLens, VantaSettings, VaultSnapshot, WallpaperId } from '../../core/types';
import { buildSearchUrl, extractDomain } from '../../core/utils';
import { resolveWallpaper, WALLPAPERS } from '../../core/wallpapers';
import { t } from '../../i18n';
import { AetherLogo } from '../AetherLogo';
import { SiteFavicon } from '../SiteFavicon';

interface NewTabPageProps {
  orbit: OrbitId;
  vault: VaultSnapshot;
  isElectron: boolean;
  onNavigate: (input: string) => void;
  onOpenTab: (url: string) => void;
  onSaveSettings: (next: VantaSettings) => void;
}

export function NewTabPage({ vault, onNavigate, onSaveSettings }: NewTabPageProps) {
  const { settings, bookmarks, shieldStats } = vault;
  const lang = settings.language;
  const copy = t(lang);

  const [query, setQuery] = useState('');
  const [lens] = useState<SearchLens>(settings.defaultLens);
  const [pickerOpen, setPickerOpen] = useState(false);

  const activeWallpaper = resolveWallpaper(settings.wallpaper, settings.theme);
  const hasImage = Boolean(activeWallpaper.src);
  const lightCanvas = hasImage ? Boolean(activeWallpaper.isLight) : settings.theme === 'emerald';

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

  const selectWallpaper = (id: WallpaperId) => {
    onSaveSettings({ ...settings, wallpaper: id });
  };

  const shortcuts: BookmarkItem[] = bookmarks.slice(0, 8);

  return (
    <div
      className={`relative h-full w-full overflow-hidden ${
        hasImage ? '' : 'chrome-canvas'
      }`}
    >
      {/* Full-bleed New Tab wallpaper clipped cleanly to this pane (works in Split View too!) */}
      {activeWallpaper.src && (
        <>
          <img
            src={activeWallpaper.src}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0 h-full w-full object-cover transition-opacity duration-300"
          />
          <div
            className="pointer-events-none absolute inset-0 z-0"
            style={{
              background: lightCanvas
                ? 'radial-gradient(ellipse at 50% 42%, rgba(255,255,255,0.28) 0%, rgba(236,240,247,0.52) 100%)'
                : 'radial-gradient(ellipse at 50% 40%, rgba(12,14,19,0.22) 0%, rgba(10,12,16,0.58) 100%)',
            }}
          />
        </>
      )}

      <div className="relative z-10 flex h-full w-full flex-col items-center overflow-y-auto px-4 pt-[13vh] pb-20 sm:pt-[16vh]">
        <div className="flex w-full max-w-[600px] flex-col items-center">
        {/* Clean minimal brand mark + wordmark */}
        <div className="mb-7 flex items-center gap-3">
          <AetherLogo size={42} className={hasImage ? 'shadow-lg ring-1 ring-white/15' : ''} />
          <span
            className="text-3xl font-semibold tracking-tight sm:text-[36px]"
            style={{
              color: hasImage ? (lightCanvas ? '#111827' : '#f3f5f8') : 'var(--text-primary)',
              textShadow: hasImage && !lightCanvas ? '0 2px 16px rgba(0,0,0,0.45)' : 'none',
            }}
          >
            Vanta
          </span>
        </div>

        {/* Classic single search bar (frosted over wallpaper, flat otherwise) */}
        <form onSubmit={handleSubmit} className="w-full">
          <div
            className={`flex h-12 w-full items-center gap-3 rounded-full px-4 transition sm:h-[52px] sm:px-5 ${
              hasImage ? 'border shadow-lg backdrop-blur-md' : 'chrome-input'
            }`}
            style={
              hasImage
                ? {
                    backgroundColor: lightCanvas ? 'rgba(255,255,255,0.82)' : 'rgba(24,26,32,0.72)',
                    borderColor: lightCanvas ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.16)',
                  }
                : undefined
            }
          >
            <Search
              className="h-4.5 w-4.5 shrink-0"
              style={{ color: hasImage ? (lightCanvas ? '#4b5563' : '#b3bac6') : 'var(--text-muted)' }}
            />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={copy.searchPlaceholder}
              className="w-full bg-transparent text-[15px] placeholder:opacity-60 focus:outline-none"
              style={{ color: hasImage ? (lightCanvas ? '#111827' : '#f3f5f8') : 'var(--text-primary)' }}
            />
            {query && (
              <button
                type="submit"
                className="shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition"
                style={{ backgroundColor: 'var(--link-color)', color: settings.theme === 'emerald' ? '#fff' : '#0b0c10' }}
              >
                {lang === 'ru' ? 'Найти' : 'Search'}
              </button>
            )}
          </div>
        </form>

        {/* Shortcut tiles with real favicons */}
        {shortcuts.length > 0 && (
          <div className="mt-9 grid w-full max-w-[520px] grid-cols-4 gap-3 sm:gap-4">
            {shortcuts.map((bm) => (
              <button
                key={bm.id}
                onClick={() => onNavigate(bm.url)}
                className="group flex flex-col items-center gap-2 rounded-xl px-2 py-3 transition hover:bg-white/10"
                title={extractDomain(bm.url)}
              >
                <span
                  className={`flex h-12 w-12 items-center justify-center rounded-full border transition group-hover:scale-105 ${
                    hasImage ? 'shadow-md backdrop-blur-md' : 'chrome-surface'
                  }`}
                  style={
                    hasImage
                      ? {
                          backgroundColor: lightCanvas ? 'rgba(255,255,255,0.8)' : 'rgba(24,26,32,0.72)',
                          borderColor: lightCanvas ? 'rgba(15,23,42,0.1)' : 'rgba(255,255,255,0.14)',
                        }
                      : undefined
                  }
                >
                  <SiteFavicon url={bm.url} size={22} />
                </span>
                <span
                  className="w-full truncate text-center text-xs font-medium"
                  style={{
                    color: hasImage ? (lightCanvas ? '#1f2937' : '#e5e9f0') : 'var(--text-secondary)',
                    textShadow: hasImage && !lightCanvas ? '0 1px 6px rgba(0,0,0,0.6)' : 'none',
                  }}
                >
                  {bm.title}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Quiet privacy status footer */}
        <div
          className="mt-14 flex flex-wrap items-center justify-center gap-4 text-xs"
          style={{
            color: hasImage ? (lightCanvas ? 'rgba(17,24,39,0.7)' : 'rgba(235,239,245,0.78)') : 'var(--text-muted)',
            textShadow: hasImage && !lightCanvas ? '0 1px 6px rgba(0,0,0,0.55)' : 'none',
          }}
        >
          <button
            onClick={() => onNavigate('aether://shield')}
            className="flex items-center gap-1.5 transition hover:opacity-100"
          >
            <Shield className="h-3.5 w-3.5 text-emerald-400" />
            <span>
              {shieldStats.totalBlocked} {copy.blockedLabel}
            </span>
          </button>
          <span>·</span>
          <button onClick={() => onNavigate('aether://settings')} className="transition hover:opacity-100">
            {copy.settings}
          </button>
        </div>
        </div>
      </div>

      {/* Bottom-right live wallpaper switcher (Brave / Safari / Chrome style) */}
      <div className="absolute right-3 bottom-20 z-20 sm:right-5 sm:bottom-5">
        {pickerOpen ? (
          <div
            className="chrome-surface animate-aether-in w-[264px] rounded-2xl p-3 shadow-2xl"
            style={{ backdropFilter: 'blur(16px)' }}
          >
            <div className="mb-2.5 flex items-center justify-between px-1">
              <span className="text-xs font-medium chrome-text">
                {lang === 'ru' ? 'Фон новой вкладки' : 'Background'}
              </span>
              <button
                onClick={() => setPickerOpen(false)}
                className="chrome-hover flex h-6 w-6 items-center justify-center rounded-md chrome-text-muted"
                aria-label="Close"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {WALLPAPERS.map((wp) => {
                const active = activeWallpaper.id === wp.id;
                return (
                  <button
                    key={wp.id}
                    onClick={() => selectWallpaper(wp.id)}
                    className="group relative overflow-hidden rounded-lg border text-left transition"
                    style={{ borderColor: active ? 'var(--link-color)' : 'var(--border-subtle)' }}
                  >
                    <div className="relative h-12 w-full" style={{ backgroundColor: 'var(--bg-canvas)' }}>
                      {wp.src ? (
                        <img src={wp.src} alt={wp.name[lang]} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[10px] chrome-text-muted">
                          —
                        </div>
                      )}
                      {active && (
                        <span
                          className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full"
                          style={{ backgroundColor: 'var(--link-color)', color: '#0b0c10' }}
                        >
                          <Check className="h-2.5 w-2.5" />
                        </span>
                      )}
                    </div>
                    <div className="truncate px-1.5 py-1 text-[10px] font-medium chrome-text-secondary">
                      {wp.name[lang]}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <button
            onClick={() => setPickerOpen(true)}
            className="flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium shadow-md backdrop-blur-md transition hover:scale-[1.03]"
            style={{
              backgroundColor: hasImage && lightCanvas ? 'rgba(255,255,255,0.82)' : 'rgba(24,26,32,0.72)',
              borderColor: hasImage && lightCanvas ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.16)',
              color: hasImage && lightCanvas ? '#111827' : '#e5e9f0',
            }}
            title={lang === 'ru' ? 'Сменить фон' : 'Change background'}
          >
            <ImageIcon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{lang === 'ru' ? 'Фон' : 'Background'}</span>
          </button>
        )}
      </div>
    </div>
  );
}
