import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Code2,
  FlaskConical,
  Network,
  Search,
  Shield,
  ShieldCheck,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { ORBITS } from '../../core/blocklist';
import type { BookmarkItem, OrbitId, SearchLens, VaultSnapshot } from '../../core/types';
import { buildSearchUrl, extractDomain } from '../../core/utils';
import { LENS_META, t } from '../../i18n';
import { AetherCanvasBg } from '../AetherCanvasBg';
import { AetherLogo } from '../AetherLogo';

interface NewTabPageProps {
  orbit: OrbitId;
  vault: VaultSnapshot;
  isElectron: boolean;
  onNavigate: (input: string) => void;
  onOpenTab: (url: string) => void;
}

const LENS_ICONS: Record<SearchLens, typeof Sparkles> = {
  all: Sparkles,
  deep: FlaskConical,
  code: Code2,
  fact: ShieldCheck,
  clean: Wand2,
};

export function NewTabPage({ orbit, vault, isElectron, onNavigate, onOpenTab }: NewTabPageProps) {
  const { settings, bookmarks, shieldStats } = vault;
  const lang = settings.language;
  const copy = t(lang);
  const orbitProfile = ORBITS[orbit];

  const [query, setQuery] = useState('');
  const [lens, setLens] = useState<SearchLens>(settings.defaultLens);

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

  const quickQueries =
    lang === 'ru'
      ? [
          { label: 'Свой браузер на Chromium', q: 'как создать свой браузер на chromium', l: 'all' as SearchLens },
          { label: 'Анти-SEO поисковик', q: 'поисковик без seo мусора', l: 'deep' as SearchLens },
          { label: 'Electron + GitHub Actions', q: 'electron github actions автосборка', l: 'code' as SearchLens },
          { label: 'Защита от фингерпринтинга', q: 'privacy anti-fingerprinting browser', l: 'clean' as SearchLens },
        ]
      : [
          { label: 'Chromium Architecture', q: 'chromium multi-process architecture', l: 'all' as SearchLens },
          { label: 'Anti-SEO Search Engine', q: 'rust search engine bm25', l: 'code' as SearchLens },
          { label: 'Browser Privacy Research', q: 'privacy anti-fingerprinting browser', l: 'deep' as SearchLens },
          { label: 'GitHub Actions Builds', q: 'electron github actions release', l: 'clean' as SearchLens },
        ];

  const pinnedPortals: BookmarkItem[] = bookmarks.slice(0, 6);

  return (
    <div className="vanta-grid-bg relative flex h-full w-full flex-col items-center justify-start overflow-y-auto px-4 py-8 sm:justify-center sm:px-6 sm:py-10">
      <AetherCanvasBg enabled={settings.ambientParticles} />
      <div className="vanta-dot-matrix pointer-events-none absolute inset-0 opacity-35" />

      {/* Center serene Aether core */}
      <div className="animate-aether-in relative z-10 flex w-full max-w-2xl flex-col items-center">
        <div className="animate-aether-float relative mb-6 flex items-center justify-center">
          <div
            className="animate-aether-pulse absolute h-28 w-28 rounded-full blur-2xl"
            style={{ background: `radial-gradient(circle, ${orbitProfile.color}38, transparent 70%)` }}
          />
          <AetherLogo size={68} glow />
        </div>

        <h1 className="bg-gradient-to-b from-white via-slate-100 to-slate-400 bg-clip-text text-center text-3xl font-semibold tracking-tight text-transparent sm:text-4xl">
          Vanta-Aether
        </h1>
        <p className="mt-2 text-center text-sm text-vanta-muted">
          {copy.brandTagline}
        </p>

        {/* Sculpted obsidian search bar */}
        <form onSubmit={handleSubmit} className="mt-8 w-full">
          <div className="vanta-glass group flex items-center gap-3 rounded-2xl p-2 pl-4 transition focus-within:shadow-glow">
            <Search className="h-4.5 w-4.5 shrink-0 text-aether-accent" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={copy.searchPlaceholder}
              className="w-full bg-transparent py-2 text-[15px] text-white placeholder:text-vanta-faint focus:outline-none"
            />
            <button
              type="submit"
              className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-aether-accent/15 px-4 text-xs font-medium text-aether-accent ring-1 ring-inset ring-aether-accent/35 transition hover:bg-aether-accent/25 hover:text-white"
            >
              <span>{lang === 'ru' ? 'Поиск' : 'Search'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Lens chips */}
          <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
            {(['all', 'deep', 'code', 'fact', 'clean'] as SearchLens[]).map((item) => {
              const Icon = LENS_ICONS[item];
              const active = lens === item;
              return (
                <button
                  type="button"
                  key={item}
                  onClick={() => setLens(item)}
                  title={LENS_META[item].hint[lang]}
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'bg-aether-accent/18 text-white ring-1 ring-inset ring-aether-accent/45'
                      : 'bg-white/[0.035] text-vanta-muted ring-1 ring-inset ring-white/[0.06] hover:bg-white/[0.07] hover:text-white'
                  }`}
                >
                  <Icon className={`h-3 w-3 ${active ? 'text-aether-accent' : 'text-vanta-faint'}`} />
                  {LENS_META[item].label[lang]}
                </button>
              );
            })}
          </div>
        </form>

        {/* Suggested starter queries */}
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {quickQueries.map((item) => (
            <button
              key={item.q}
              onClick={() => onNavigate(buildSearchUrl(item.q, item.l))}
              className="rounded-full border border-white/[0.07] bg-white/[0.025] px-3 py-1.5 text-xs text-vanta-muted transition hover:border-aether-accent/35 hover:bg-white/[0.06] hover:text-white"
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Pinned Portals Grid */}
        <div className="mt-10 grid w-full grid-cols-2 gap-2.5 sm:grid-cols-3">
          {pinnedPortals.map((bm) => (
            <button
              key={bm.id}
              onClick={() => onNavigate(bm.url)}
              className="vanta-card group flex items-center justify-between gap-2 rounded-xl px-3.5 py-3 text-left"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: ORBITS[bm.orbit].color }}
                  />
                  <span className="truncate text-[13px] font-medium text-vanta-ink group-hover:text-white">
                    {bm.title}
                  </span>
                </div>
                <div className="mt-0.5 truncate pl-3.5 font-mono text-[10px] text-vanta-faint">
                  {extractDomain(bm.url)}
                </div>
              </div>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-vanta-faint transition group-hover:text-aether-accent" />
            </button>
          ))}
        </div>

        {/* Compact live telemetry pulse */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3 font-mono text-[11px] text-vanta-muted">
          <button
            onClick={() => onNavigate('aether://shield')}
            className="flex items-center gap-1.5 rounded-full border border-white/[0.07] bg-black/35 px-3 py-1.5 transition hover:border-emerald-400/35 hover:text-emerald-200"
          >
            <Shield className="h-3.5 w-3.5 text-emerald-400" />
            <span className="tabular-nums text-white">{shieldStats.totalBlocked}</span>
            <span>{copy.blockedLabel}</span>
          </button>

          <button
            onClick={() => onNavigate('aether://graph')}
            className="flex items-center gap-1.5 rounded-full border border-white/[0.07] bg-black/35 px-3 py-1.5 transition hover:border-aether-accent/40 hover:text-white"
          >
            <Network className="h-3.5 w-3.5 text-aether-accent" />
            <span>{copy.graph}</span>
          </button>

          <button
            onClick={() => onOpenTab('aether://settings')}
            className="flex items-center gap-1.5 rounded-full border border-white/[0.07] bg-black/35 px-3 py-1.5 transition hover:border-white/25 hover:text-white"
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: orbitProfile.color }} />
            <span>{isElectron ? 'Chromium Native' : 'Web Preview'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
