import { useEffect, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Newspaper,
  Play,
  Search,
  X,
} from 'lucide-react';
import type {
  BookmarkItem,
  ImageResult,
  NewsResult,
  SearchLens,
  SearchResponse,
  SearchResult,
  VantaSettings,
  VideoResult,
} from '../../core/types';
import { buildSearchUrl } from '../../core/utils';
import { apiSearch } from '../../hooks/useVantaStore';
import { LENS_META, t } from '../../i18n';
import { AetherLogo } from '../AetherLogo';
import { SiteFavicon } from '../SiteFavicon';

interface SearchPageProps {
  initialQuery: string;
  initialLens: SearchLens;
  settings: VantaSettings;
  bookmarks: BookmarkItem[];
  onNavigate: (url: string) => void;
  onOpenNewTab: (url: string) => void;
  onOpenSplit: (url: string) => void;
  onOpenReader: (url: string) => void;
  onToggleBookmark: (url: string, title: string) => void;
}

const TAB_ICONS: Record<SearchLens, typeof Search> = {
  all: Search,
  images: ImageIcon,
  videos: Play,
  news: Newspaper,
};

function formatBreadcrumb(url: string): string {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '');
    const parts = parsed.pathname.split('/').filter(Boolean).slice(0, 3);
    if (parts.length === 0) return host;
    return `${host} › ${parts.map((p) => decodeURIComponent(p)).join(' › ')}`;
  } catch {
    return url;
  }
}

export function SearchPage({
  initialQuery,
  initialLens,
  settings,
  bookmarks,
  onNavigate,
  onOpenNewTab,
  onOpenReader,
  onToggleBookmark,
}: SearchPageProps) {
  const lang = settings.language;
  const copy = t(lang);

  const [queryInput, setQueryInput] = useState(initialQuery);
  const [lens, setLens] = useState<SearchLens>(initialLens);
  const [data, setData] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<ImageResult | null>(null);

  useEffect(() => {
    setQueryInput(initialQuery);
    setLens(initialLens);
  }, [initialQuery, initialLens]);

  useEffect(() => {
    if (!initialQuery.trim()) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setLightboxImage(null);

    apiSearch(initialQuery, initialLens, settings.antiSeoLevel)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Search error');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [initialQuery, initialLens, settings.antiSeoLevel]);

  const runSearch = (nextQuery: string, nextLens: SearchLens = lens) => {
    if (!nextQuery.trim()) return;
    onNavigate(buildSearchUrl(nextQuery.trim(), nextLens));
  };

  const isBookmarked = (url: string) => bookmarks.some((b) => b.url === url);

  const mapsUrl = `https://www.openstreetmap.org/search?query=${encodeURIComponent(initialQuery || queryInput)}`;
  const fallbackEngines =
    lens === 'images'
      ? [
          { name: 'Google', url: `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(initialQuery)}` },
          { name: 'Яндекс', url: `https://yandex.ru/images/search?text=${encodeURIComponent(initialQuery)}` },
          { name: 'Bing', url: `https://www.bing.com/images/search?q=${encodeURIComponent(initialQuery)}` },
          { name: 'DuckDuckGo', url: `https://duckduckgo.com/?iax=images&ia=images&q=${encodeURIComponent(initialQuery)}` },
        ]
      : lens === 'videos'
        ? [
            { name: 'YouTube', url: `https://www.youtube.com/results?search_query=${encodeURIComponent(initialQuery)}` },
            { name: 'Яндекс', url: `https://yandex.ru/video/search?text=${encodeURIComponent(initialQuery)}` },
            { name: 'Bing', url: `https://www.bing.com/videos/search?q=${encodeURIComponent(initialQuery)}` },
            { name: 'RuTube', url: `https://rutube.ru/search/?query=${encodeURIComponent(initialQuery)}` },
          ]
        : lens === 'news'
          ? [
              { name: 'Google', url: `https://news.google.com/search?q=${encodeURIComponent(initialQuery)}` },
              { name: 'Bing', url: `https://www.bing.com/news/search?q=${encodeURIComponent(initialQuery)}` },
              { name: 'DuckDuckGo', url: `https://duckduckgo.com/?iar=news&ia=news&q=${encodeURIComponent(initialQuery)}` },
            ]
          : [
              { name: 'Google', url: `https://www.google.com/search?q=${encodeURIComponent(initialQuery)}` },
              { name: 'Яндекс', url: `https://ya.ru/search/?text=${encodeURIComponent(initialQuery)}` },
              { name: 'Bing', url: `https://www.bing.com/search?q=${encodeURIComponent(initialQuery)}` },
              { name: 'DuckDuckGo', url: `https://duckduckgo.com/?q=${encodeURIComponent(initialQuery)}` },
            ];

  const totalCount =
    lens === 'images'
      ? data?.images?.length ?? 0
      : lens === 'videos'
        ? data?.videos?.length ?? 0
        : lens === 'news'
          ? data?.news?.length ?? 0
          : data?.results?.length ?? 0;

  const uniqueDomains =
    lens === 'images'
      ? new Set((data?.images || []).map((i) => i.domain)).size
      : lens === 'videos'
        ? new Set((data?.videos || []).map((v) => v.domain)).size
        : lens === 'news'
          ? new Set((data?.news || []).map((n) => n.domain)).size
          : new Set((data?.results || []).map((r) => r.domain)).size;

  return (
    <div className="chrome-canvas h-full w-full overflow-y-auto">
      {/* Classic sticky search header (Google / Yandex / DuckDuckGo / Brave) */}
      <div
        className="sticky top-0 z-10 border-b px-4 pt-3.5 sm:px-8"
        style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="mx-auto max-w-[1160px]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runSearch(queryInput, lens);
            }}
            className="flex items-center gap-3"
          >
            <button
              type="button"
              onClick={() => onNavigate('aether://newtab')}
              className="hidden shrink-0 items-center sm:flex"
              title="Vanta"
            >
              <AetherLogo size={28} />
            </button>

            <div className="chrome-input flex h-10 w-full max-w-[650px] items-center gap-2.5 rounded-full px-4">
              <input
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
                placeholder={copy.searchPlaceholder}
                className="w-full bg-transparent text-[14px] chrome-text placeholder:opacity-50 focus:outline-none"
              />
              {queryInput && (
                <button
                  type="button"
                  onClick={() => setQueryInput('')}
                  className="chrome-text-muted hover:text-[var(--text-primary)]"
                  aria-label="Clear"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              <button
                type="submit"
                className="chrome-text-secondary hover:text-[var(--link-color)]"
                aria-label="Search"
              >
                <Search className="h-4 w-4" />
              </button>
            </div>
          </form>

          {/* Real search tabs: Все | Картинки | Видео | Новости | Карты */}
          <div className="mt-2.5 flex items-center gap-1 overflow-x-auto sm:ml-10">
            {(['all', 'images', 'videos', 'news'] as SearchLens[]).map((item) => {
              const Icon = TAB_ICONS[item];
              const active = lens === item;
              return (
                <button
                  key={item}
                  onClick={() => runSearch(initialQuery || queryInput, item)}
                  className={`relative flex shrink-0 items-center gap-1.5 px-3 pb-2.5 pt-1 text-[13px] font-medium transition ${
                    active ? 'chrome-text' : 'chrome-text-secondary hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" style={active ? { color: 'var(--link-color)' } : undefined} />
                  <span>{LENS_META[item].label[lang]}</span>
                  {active && (
                    <span
                      className="absolute bottom-0 left-2 right-2 h-[2px] rounded-full"
                      style={{ backgroundColor: 'var(--link-color)' }}
                    />
                  )}
                </button>
              );
            })}

            <button
              onClick={() => onNavigate(mapsUrl)}
              className="flex shrink-0 items-center gap-1.5 px-3 pb-2.5 pt-1 text-[13px] font-medium chrome-text-secondary transition hover:text-[var(--text-primary)]"
            >
              <MapPin className="h-3.5 w-3.5" />
              <span>{lang === 'ru' ? 'Карты' : 'Maps'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Results body */}
      <div className="mx-auto max-w-[1160px] px-4 py-4 sm:px-8">
        {loading && (
          <div className="flex items-center gap-2.5 py-12 text-sm chrome-text-secondary sm:ml-10">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{copy.loadingSearch}</span>
          </div>
        )}

        {error && !loading && (
          <div className="my-4 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400 sm:ml-10">
            {error}
          </div>
        )}

        {data && !loading && (
          <div className="animate-aether-in sm:ml-10">
            {/* Compact result count */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs chrome-text-muted">
              <span>
                {totalCount > 0
                  ? `${lang === 'ru' ? 'Найдено' : 'About'} ${totalCount} · ${uniqueDomains} ${lang === 'ru' ? 'сайтов' : 'sites'} (${(data.tookMs / 1000).toFixed(2)} ${lang === 'ru' ? 'сек' : 's'})`
                  : lang === 'ru'
                    ? 'Прямые источники недоступны в этой сети'
                    : 'No direct results returned in this network'}
              </span>
              {totalCount > 0 && (
                <div className="flex items-center gap-2">
                  <span>{lang === 'ru' ? 'Также искать в:' : 'Also try:'}</span>
                  {fallbackEngines.map((eng) => (
                    <button
                      key={eng.name}
                      onClick={() => onNavigate(eng.url)}
                      className="chrome-link"
                    >
                      {eng.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Empty / Offline fallback with spot illustration + direct one-click open inside Vanta-Aether */}
            {totalCount === 0 && (
              <div className="chrome-surface flex max-w-xl flex-col items-start gap-4 rounded-xl p-5 sm:flex-row sm:items-center">
                <img
                  src="./assets/empty-search.jpg"
                  alt=""
                  aria-hidden="true"
                  className="h-24 w-24 shrink-0 rounded-xl object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium chrome-text">
                    {lang === 'ru'
                      ? `По запросу «${initialQuery}» результаты не загрузились.`
                      : `Could not load results for “${initialQuery}”.`}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed chrome-text-secondary">
                    {lang === 'ru'
                      ? 'Попробуйте открыть выдачу напрямую — она откроется прямо здесь внутри Vanta-Aether:'
                      : 'Open live search directly inside Vanta-Aether:'}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {fallbackEngines.map((eng) => (
                      <button
                        key={eng.name}
                        onClick={() => onNavigate(eng.url)}
                        className="chrome-input chrome-hover flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        {eng.name}
                      </button>
                    ))}
                  </div>
                  {Array.isArray(data.providers) && data.providers.length > 0 && (
                    <div className="mt-3 border-t pt-2.5 text-[11px] chrome-text-muted" style={{ borderColor: 'var(--border-subtle)' }}>
                      {data.providers.map((p) => `${p.name}: ${p.status}`).join(' · ')}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* IMAGES GRID */}
            {lens === 'images' && (data.images?.length || 0) > 0 && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {data.images!.map((img) => (
                  <button
                    key={img.id}
                    onClick={() => setLightboxImage(img)}
                    className="group flex flex-col overflow-hidden rounded-xl text-left transition"
                  >
                    <div
                      className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                    >
                      <img
                        src={img.thumbnailUrl}
                        alt={img.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition duration-200 group-hover:scale-[1.03]"
                        onError={(e) => {
                          const card = e.currentTarget.closest('button') as HTMLElement | null;
                          if (card) card.style.display = 'none';
                        }}
                      />
                    </div>
                    <span className="mt-1.5 truncate text-xs font-medium chrome-text group-hover:underline">
                      {img.title}
                    </span>
                    <span className="truncate text-[11px] chrome-text-muted">{img.domain}</span>
                  </button>
                ))}
              </div>
            )}

            {/* VIDEOS GRID */}
            {lens === 'videos' && (data.videos?.length || 0) > 0 && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {data.videos!.map((vid) => (
                  <VideoCard key={vid.id} video={vid} onOpen={() => onNavigate(vid.url)} />
                ))}
              </div>
            )}

            {/* NEWS FEED */}
            {lens === 'news' && (data.news?.length || 0) > 0 && (
              <div className="max-w-[740px] space-y-5">
                {data.news!.map((item) => (
                  <NewsRow key={item.id} item={item} onOpen={() => onNavigate(item.url)} />
                ))}
              </div>
            )}

            {/* ALL WEB RESULTS (Classic Google / Brave / Kagi layout) */}
            {lens === 'all' && (data.results?.length || 0) > 0 && (
              <div className="grid gap-10 lg:grid-cols-[minmax(0,680px)_310px]">
                <div className="space-y-6">
                  {(data.results || []).map((res) => (
                    <ResultRow
                      key={res.id}
                      result={res}
                      bookmarked={isBookmarked(res.url)}
                      language={lang}
                      onOpen={() => onNavigate(res.url)}
                      onOpenNewTab={() => onOpenNewTab(res.url)}
                      onOpenReader={() => onOpenReader(res.url)}
                      onToggleBookmark={() => onToggleBookmark(res.url, res.title)}
                    />
                  ))}

                  {/* Quick bottom links to switch to Images / Video / News */}
                  <div className="flex flex-wrap items-center gap-2 border-t pt-5" style={{ borderColor: 'var(--border-subtle)' }}>
                    {(['images', 'videos', 'news'] as SearchLens[]).map((tab) => {
                      const Icon = TAB_ICONS[tab];
                      return (
                        <button
                          key={tab}
                          onClick={() => runSearch(initialQuery, tab)}
                          className="chrome-surface chrome-hover flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium chrome-text"
                        >
                          <Icon className="h-3.5 w-3.5 chrome-text-muted" />
                          <span>
                            {LENS_META[tab].label[lang]}: «{initialQuery}»
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Right Wikipedia Knowledge Panel (just like Google / Kagi!) */}
                {data.wikiCard && (
                  <aside className="order-first lg:order-last">
                    <div className="chrome-surface overflow-hidden rounded-xl">
                      {data.wikiCard.thumbnailUrl && (
                        <img
                          src={data.wikiCard.thumbnailUrl}
                          alt={data.wikiCard.title}
                          referrerPolicy="no-referrer"
                          className="max-h-52 w-full object-cover"
                        />
                      )}
                      <div className="p-4">
                        <button
                          onClick={() => onNavigate(data.wikiCard!.url)}
                          className="chrome-link text-left text-base font-semibold"
                        >
                          {data.wikiCard.title}
                        </button>
                        <p className="mt-2 text-[13px] leading-relaxed chrome-text-secondary">
                          {data.wikiCard.extract}
                        </p>
                        <button
                          onClick={() => onNavigate(data.wikiCard!.url)}
                          className="chrome-link mt-3 inline-flex items-center gap-1 text-xs"
                        >
                          <span>{lang === 'ru' ? 'Читать в Википедии' : 'Read on Wikipedia'}</span>
                          <ExternalLink className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </aside>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Image Lightbox Modal */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="chrome-surface animate-aether-in flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b px-4 py-3" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="min-w-0">
                <div className="truncate text-sm font-medium chrome-text">{lightboxImage.title}</div>
                <div className="truncate text-xs chrome-text-muted">
                  {lightboxImage.domain}
                  {lightboxImage.width && lightboxImage.height ? ` · ${lightboxImage.width}×${lightboxImage.height}` : ''}
                </div>
              </div>
              <button
                onClick={() => setLightboxImage(null)}
                className="chrome-hover flex h-8 w-8 shrink-0 items-center justify-center rounded-lg chrome-text-muted"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex min-h-0 flex-1 items-center justify-center bg-black/40 p-3">
              <img
                src={lightboxImage.imageUrl}
                alt={lightboxImage.title}
                referrerPolicy="no-referrer"
                className="max-h-[65dvh] max-w-full rounded-lg object-contain"
              />
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2 border-t px-4 py-3" style={{ borderColor: 'var(--border-subtle)' }}>
              <button
                onClick={() => {
                  const target = lightboxImage.imageUrl;
                  setLightboxImage(null);
                  onNavigate(target);
                }}
                className="chrome-input chrome-hover rounded-lg px-3.5 py-2 text-xs font-medium"
              >
                {lang === 'ru' ? 'Открыть оригинал' : 'Open image'}
              </button>
              <button
                onClick={() => {
                  const target = lightboxImage.sourceUrl;
                  setLightboxImage(null);
                  onNavigate(target);
                }}
                className="flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium"
                style={{ backgroundColor: 'var(--link-color)', color: settings.theme === 'emerald' ? '#fff' : '#0b0c10' }}
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {lang === 'ru' ? 'Перейти на сайт' : 'Visit site'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ResultRow({
  result,
  bookmarked,
  language,
  onOpen,
  onOpenNewTab,
  onOpenReader,
  onToggleBookmark,
}: {
  result: SearchResult;
  bookmarked: boolean;
  language: 'ru' | 'en';
  onOpen: () => void;
  onOpenNewTab: () => void;
  onOpenReader: () => void;
  onToggleBookmark: () => void;
}) {
  return (
    <article className="group">
      <div className="flex items-center gap-2">
        <SiteFavicon url={result.url} size={18} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[12px] font-medium chrome-text">{result.domain}</div>
          <div className="truncate text-[11px] chrome-text-muted">{formatBreadcrumb(result.url)}</div>
        </div>
      </div>

      <button onClick={onOpen} className="chrome-link mt-1 block text-left text-[19px] font-normal leading-snug">
        {result.title}
      </button>

      <p className="mt-1 text-[14px] leading-[1.58] chrome-text-secondary">
        {result.snippet}
      </p>

      <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[12px] chrome-text-muted">
        <button onClick={onOpenReader} className="flex items-center gap-1 hover:text-[var(--text-primary)]">
          <BookOpen className="h-3 w-3" />
          <span>{language === 'ru' ? 'Читать' : 'Reader'}</span>
        </button>
        <button onClick={onOpenNewTab} className="flex items-center gap-1 hover:text-[var(--text-primary)]">
          <ExternalLink className="h-3 w-3" />
          <span>{language === 'ru' ? 'В новой вкладке' : 'New tab'}</span>
        </button>
        <button
          onClick={onToggleBookmark}
          className={`flex items-center gap-1 hover:text-[var(--text-primary)] ${bookmarked ? 'text-[var(--link-color)]' : ''}`}
        >
          <Bookmark className={`h-3 w-3 ${bookmarked ? 'fill-current' : ''}`} />
          <span>{bookmarked ? (language === 'ru' ? 'Сохранено' : 'Saved') : (language === 'ru' ? 'Сохранить' : 'Save')}</span>
        </button>
      </div>
    </article>
  );
}

function VideoCard({ video, onOpen }: { video: VideoResult; onOpen: () => void }) {
  return (
    <button onClick={onOpen} className="group flex flex-col text-left">
      <div
        className="relative aspect-video w-full overflow-hidden rounded-xl border"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <img
          src={video.thumbnailUrl}
          alt={video.title}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover transition duration-200 group-hover:scale-[1.03]"
        />
        <span className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-90 transition group-hover:bg-black/35">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/75 text-white">
            <Play className="ml-0.5 h-5 w-5 fill-current" />
          </span>
        </span>
        {video.duration && (
          <span className="absolute bottom-2 right-2 rounded bg-black/82 px-1.5 py-0.5 text-[11px] font-medium text-white">
            {video.duration}
          </span>
        )}
      </div>
      <div className="mt-2 line-clamp-2 text-[14px] font-medium leading-snug chrome-text group-hover:underline">
        {video.title}
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs chrome-text-muted">
        <span className="truncate">{video.channel}</span>
        {video.views && <span>· {video.views}</span>}
        {video.published && <span>· {video.published}</span>}
      </div>
    </button>
  );
}

function NewsRow({ item, onOpen }: { item: NewsResult; onOpen: () => void }) {
  return (
    <article className="flex items-start gap-4 border-b pb-5" style={{ borderColor: 'var(--border-subtle)' }}>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 text-xs chrome-text-muted">
          <SiteFavicon url={item.url} size={14} />
          <span className="font-medium chrome-text-secondary">{item.source}</span>
          {item.publishedAt && <span>· {item.publishedAt}</span>}
        </div>
        <button onClick={onOpen} className="chrome-link mt-1.5 block text-left text-[17px] font-medium leading-snug">
          {item.title}
        </button>
        {item.snippet && (
          <p className="mt-1 text-[13.5px] leading-relaxed chrome-text-secondary">
            {item.snippet}
          </p>
        )}
      </div>
      {item.thumbnailUrl && (
        <img
          src={item.thumbnailUrl}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          className="h-20 w-28 shrink-0 rounded-lg object-cover"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
      )}
    </article>
  );
}
