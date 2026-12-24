import { useEffect, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  ExternalLink,
  Loader2,
  Search,
  Shield,
  X,
} from 'lucide-react';
import { CLUSTER_COLORS } from '../../core/search/ranker';
import type {
  BookmarkItem,
  ResultCluster,
  SearchLens,
  SearchResponse,
  SearchResult,
  VantaSettings,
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

type ViewMode = 'list' | 'graph' | 'compare';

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
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [data, setData] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedSignalId, setExpandedSignalId] = useState<string | null>(null);
  const [clusterFilter, setClusterFilter] = useState<ResultCluster | 'all'>('all');

  useEffect(() => {
    setQueryInput(initialQuery);
    setLens(initialLens);
  }, [initialQuery, initialLens]);

  useEffect(() => {
    if (!initialQuery.trim()) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setClusterFilter('all');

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

  const visibleResults = (data?.results || []).filter(
    (r) => clusterFilter === 'all' || r.cluster === clusterFilter,
  );

  const isBookmarked = (url: string) => bookmarks.some((b) => b.url === url);

  return (
    <div className="chrome-canvas h-full w-full overflow-y-auto">
      {/* Classic sticky search header (Kagi / Google / Brave Search style) */}
      <div
        className="sticky top-0 z-10 border-b px-4 pt-4 sm:px-8"
        style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="mx-auto max-w-[1140px]">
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
              className="hidden shrink-0 items-center gap-2 sm:flex"
              title="Vanta"
            >
              <AetherLogo size={28} />
            </button>

            <div className="chrome-input flex h-10 w-full max-w-[640px] items-center gap-2.5 rounded-full px-4">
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

          {/* Underline category tabs (exactly like Google / Brave Search / Kagi) */}
          <div className="mt-3 flex items-center justify-between gap-4 overflow-x-auto">
            <div className="flex items-center gap-1 sm:ml-10">
              {(['all', 'deep', 'code', 'fact', 'clean'] as SearchLens[]).map((item) => {
                const active = lens === item;
                return (
                  <button
                    key={item}
                    onClick={() => runSearch(initialQuery || queryInput, item)}
                    className={`relative shrink-0 px-3 pb-2.5 pt-1 text-[13px] font-medium transition ${
                      active ? 'chrome-text' : 'chrome-text-secondary hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {LENS_META[item].label[lang]}
                    {active && (
                      <span
                        className="absolute bottom-0 left-2 right-2 h-[2px] rounded-full"
                        style={{ backgroundColor: 'var(--link-color)' }}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="hidden items-center gap-3 pb-2 text-xs sm:flex">
              {(
                [
                  { id: 'list', label: copy.viewList },
                  { id: 'graph', label: copy.viewGraph },
                  { id: 'compare', label: copy.viewCompare },
                ] as const
              ).map(({ id, label }) => (
                <button
                  key={id}
                  onClick={() => setViewMode(id)}
                  className={`transition ${
                    viewMode === id
                      ? 'font-medium text-[var(--link-color)]'
                      : 'chrome-text-muted hover:text-[var(--text-primary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Results body */}
      <div className="mx-auto max-w-[1140px] px-4 py-4 sm:px-8">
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
            {/* Quiet stats line */}
            <div className="mb-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs chrome-text-muted">
              <span>
                {data.results.length} {lang === 'ru' ? 'результатов' : 'results'} ({(data.tookMs / 1000).toFixed(2)} {lang === 'ru' ? 'сек' : 's'})
              </span>
              <span>·</span>
              <span>
                {data.mode === 'live'
                  ? copy.modeLive
                  : data.mode === 'hybrid-live'
                    ? copy.modeHybrid
                    : copy.modeIndex}
              </span>
              {data.seoFilteredCount > 0 && (
                <>
                  <span>·</span>
                  <span>
                    {copy.seoRemoved}: {data.seoFilteredCount}
                  </span>
                </>
              )}
              {data.trackersRemovedCount > 0 && (
                <>
                  <span>·</span>
                  <span>
                    {copy.strippedLabel}: {data.trackersRemovedCount}
                  </span>
                </>
              )}
            </div>

            {viewMode === 'graph' && (
              <SearchKnowledgeGraph response={data} onOpenUrl={(url) => onNavigate(url)} />
            )}

            {viewMode === 'compare' && (
              <div className="chrome-surface overflow-x-auto rounded-xl">
                <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b text-[11px] chrome-text-muted" style={{ borderColor: 'var(--border-subtle)' }}>
                      <th className="px-4 py-2.5 font-medium">{lang === 'ru' ? 'Сайт' : 'Site'}</th>
                      <th className="px-3 py-2.5 font-medium">{lang === 'ru' ? 'Тип' : 'Type'}</th>
                      <th className="px-3 py-2.5 font-medium">{copy.signalScore}</th>
                      <th className="px-3 py-2.5 font-medium">{lang === 'ru' ? 'Доверие' : 'Trust'}</th>
                      <th className="px-3 py-2.5 font-medium">{lang === 'ru' ? 'Чистота' : 'Clean'}</th>
                      <th className="px-4 py-2.5 text-right font-medium" />
                    </tr>
                  </thead>
                  <tbody>
                    {visibleResults.map((res) => (
                      <tr
                        key={res.id}
                        className="chrome-hover border-b transition"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <td className="max-w-[300px] px-4 py-2.5">
                          <div className="flex items-center gap-2">
                            <SiteFavicon url={res.url} size={14} />
                            <button
                              onClick={() => onNavigate(res.url)}
                              className="chrome-link truncate font-medium text-left"
                            >
                              {res.title}
                            </button>
                          </div>
                          <div className="truncate pl-5 text-[11px] chrome-text-muted">{res.domain}</div>
                        </td>
                        <td className="px-3 py-2.5 capitalize chrome-text-secondary">{res.cluster}</td>
                        <td className="px-3 py-2.5 font-semibold chrome-text">{res.signal.total}</td>
                        <td className="px-3 py-2.5 chrome-text-secondary">{res.signal.trust}</td>
                        <td className="px-3 py-2.5 text-emerald-500">{res.signal.cleanliness}</td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            onClick={() => onNavigate(res.url)}
                            className="chrome-link text-xs"
                          >
                            {lang === 'ru' ? 'Открыть' : 'Open'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Open Kagi / Google / Brave two-column layout */}
            {viewMode === 'list' && (
              <div className="grid gap-10 lg:grid-cols-[minmax(0,680px)_310px]">
                {/* Left: Clean breathable search results (NO heavy boxes!) */}
                <div className="space-y-6">
                  {visibleResults.length === 0 ? (
                    <div className="py-10 text-sm chrome-text-secondary">{copy.noResults}</div>
                  ) : (
                    visibleResults.map((res) => (
                      <ResultRow
                        key={res.id}
                        result={res}
                        bookmarked={isBookmarked(res.url)}
                        expanded={expandedSignalId === res.id}
                        language={lang}
                        onToggleExpand={() =>
                          setExpandedSignalId((cur) => (cur === res.id ? null : res.id))
                        }
                        onOpen={() => onNavigate(res.url)}
                        onOpenNewTab={() => onOpenNewTab(res.url)}
                        onOpenReader={() => onOpenReader(res.url)}
                        onToggleBookmark={() => onToggleBookmark(res.url, res.title)}
                      />
                    ))
                  )}

                  {/* Related searches list at bottom (like Google / DuckDuckGo) */}
                  {data.relatedQueries.length > 0 && (
                    <div className="border-t pt-5" style={{ borderColor: 'var(--border-subtle)' }}>
                      <h3 className="mb-3 text-sm font-medium chrome-text">{copy.related}</h3>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {data.relatedQueries.map((rq) => (
                          <button
                            key={rq}
                            onClick={() => runSearch(rq, lens)}
                            className="chrome-surface chrome-hover flex items-center gap-2.5 rounded-full px-4 py-2 text-left text-[13px] chrome-text"
                          >
                            <Search className="h-3.5 w-3.5 shrink-0 chrome-text-muted" />
                            <span className="truncate">{rq}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Right: Knowledge / Quick Answer Card (like Kagi & Google) */}
                <aside className="order-first space-y-4 lg:order-last">
                  <div className="chrome-surface rounded-xl p-4">
                    <h2 className="text-sm font-semibold chrome-text">{copy.synthesisTitle}</h2>
                    <p className="mt-2 text-[13px] leading-relaxed chrome-text-secondary">
                      {data.synthesis.summary}
                    </p>

                    {data.synthesis.facts.length > 0 && (
                      <ul className="mt-3 space-y-2.5 border-t pt-3" style={{ borderColor: 'var(--border-subtle)' }}>
                        {data.synthesis.facts.map((fact, idx) => (
                          <li key={`${fact.sourceUrl}-${idx}`} className="text-[12.5px] leading-relaxed chrome-text-secondary">
                            <span>{fact.text} </span>
                            <button
                              onClick={() => onNavigate(fact.sourceUrl)}
                              className="chrome-link inline font-medium"
                              title={fact.sourceDomain}
                            >
                              [{fact.sourceIndex}]
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Cluster filter chips */}
                  <div className="chrome-surface rounded-xl p-4">
                    <div className="mb-2.5 text-xs font-medium chrome-text">
                      {lang === 'ru' ? 'Фильтр по типу' : 'Filter by type'}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        onClick={() => setClusterFilter('all')}
                        className={`rounded-full px-2.5 py-1 text-xs transition ${
                          clusterFilter === 'all'
                            ? 'bg-[var(--link-color)] text-[#0b0c10] font-medium'
                            : 'chrome-hover chrome-text-secondary border'
                        }`}
                        style={clusterFilter === 'all' ? undefined : { borderColor: 'var(--border-subtle)' }}
                      >
                        {lang === 'ru' ? 'Все' : 'All'} ({data.results.length})
                      </button>
                      {(Object.entries(data.clusters) as Array<[ResultCluster, number]>)
                        .filter(([, count]) => count > 0)
                        .map(([cluster, count]) => (
                          <button
                            key={cluster}
                            onClick={() => setClusterFilter(cluster)}
                            className={`rounded-full px-2.5 py-1 text-xs capitalize transition ${
                              clusterFilter === cluster
                                ? 'bg-[var(--link-color)] text-[#0b0c10] font-medium'
                                : 'chrome-hover chrome-text-secondary border'
                            }`}
                            style={clusterFilter === cluster ? undefined : { borderColor: 'var(--border-subtle)' }}
                          >
                            {cluster} ({count})
                          </button>
                        ))}
                    </div>
                  </div>

                  {/* Sources summary */}
                  <div className="chrome-surface rounded-xl p-4">
                    <div className="mb-2 text-xs font-medium chrome-text">{copy.providers}</div>
                    <div className="space-y-1.5">
                      {data.providers.map((p) => (
                        <div key={p.name} className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-2 chrome-text-secondary">
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                p.status === 'ok' ? 'bg-emerald-500' : 'bg-zinc-500'
                              }`}
                            />
                            {p.name}
                          </span>
                          <span className="tabular-nums chrome-text-muted">
                            {p.count} · {p.latencyMs}ms
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </aside>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function ResultRow({
  result,
  bookmarked,
  expanded,
  language,
  onToggleExpand,
  onOpen,
  onOpenNewTab,
  onOpenReader,
  onToggleBookmark,
}: {
  result: SearchResult;
  bookmarked: boolean;
  expanded: boolean;
  language: 'ru' | 'en';
  onToggleExpand: () => void;
  onOpen: () => void;
  onOpenNewTab: () => void;
  onOpenReader: () => void;
  onToggleBookmark: () => void;
}) {
  return (
    <article className="group">
      {/* Favicon + breadcrumb row (Google / Kagi exact pattern) */}
      <div className="flex items-center gap-2">
        <SiteFavicon url={result.url} size={18} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[12px] chrome-text">
            <span className="truncate font-medium">{result.domain}</span>
            {typeof result.stars === 'number' && result.stars > 0 && (
              <span className="text-[11px] chrome-text-muted">★ {result.stars.toLocaleString()}</span>
            )}
          </div>
          <div className="truncate text-[11px] chrome-text-muted">{formatBreadcrumb(result.url)}</div>
        </div>
        <button
          onClick={onToggleExpand}
          title={language === 'ru' ? 'Оценка качества источника' : 'Source score breakdown'}
          className="flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] chrome-text-muted transition hover:text-[var(--text-primary)]"
        >
          <Shield className="h-3.5 w-3.5 text-emerald-500/80" />
          <span className="tabular-nums">{result.signal.total}</span>
        </button>
      </div>

      {/* Real blue clickable result title */}
      <button
        onClick={onOpen}
        className="chrome-link mt-1 block text-left text-[19px] font-normal leading-snug"
      >
        {result.title}
      </button>

      {/* Clean readable snippet */}
      <p className="mt-1 text-[14px] leading-[1.58] chrome-text-secondary">
        {result.snippet}
      </p>

      {/* Quiet inline action row */}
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
          className={`flex items-center gap-1 hover:text-[var(--text-primary)] ${
            bookmarked ? 'text-[var(--link-color)]' : ''
          }`}
        >
          <Bookmark className={`h-3 w-3 ${bookmarked ? 'fill-current' : ''}`} />
          <span>{bookmarked ? (language === 'ru' ? 'Сохранено' : 'Saved') : (language === 'ru' ? 'Сохранить' : 'Save')}</span>
        </button>
        <span className="ml-auto hidden text-[11px] sm:inline">{result.provider}</span>
      </div>

      {/* Expandable score breakdown */}
      {expanded && (
        <div className="chrome-surface mt-2.5 grid grid-cols-2 gap-3 rounded-lg p-3 sm:grid-cols-5">
          {[
            { label: language === 'ru' ? 'Релев.' : 'Relevance', value: result.signal.relevance },
            { label: language === 'ru' ? 'Доверие' : 'Trust', value: result.signal.trust },
            { label: language === 'ru' ? 'Чистота' : 'Clean', value: result.signal.cleanliness },
            { label: language === 'ru' ? 'Свежесть' : 'Fresh', value: result.signal.freshness },
            { label: language === 'ru' ? 'Глубина' : 'Depth', value: result.signal.depth },
          ].map((m) => (
            <div key={m.label}>
              <div className="flex justify-between text-[11px]">
                <span className="chrome-text-muted">{m.label}</span>
                <span className="font-medium chrome-text">{m.value}</span>
              </div>
              <div className="mt-1 h-1 overflow-hidden rounded-full" style={{ backgroundColor: 'var(--border-subtle)' }}>
                <div className="h-full rounded-full bg-emerald-500" style={{ width: `${m.value}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </article>
  );
}

function SearchKnowledgeGraph({
  response,
  onOpenUrl,
}: {
  response: SearchResponse;
  onOpenUrl: (url: string) => void;
}) {
  const width = 900;
  const height = 440;
  const cx = width / 2;
  const cy = height / 2;

  const clusterNodes = response.graph.nodes.filter((n) => n.type === 'cluster');
  const sourceNodes = response.graph.nodes.filter((n) => n.type === 'source');

  const positions = new Map<string, { x: number; y: number }>();
  positions.set('node_query', { x: cx, y: cy });

  clusterNodes.forEach((node, i) => {
    const angle = (i / Math.max(1, clusterNodes.length)) * Math.PI * 2 - Math.PI / 2;
    positions.set(node.id, { x: cx + Math.cos(angle) * 125, y: cy + Math.sin(angle) * 105 });
  });

  sourceNodes.forEach((node, i) => {
    const angle = (i / Math.max(1, sourceNodes.length)) * Math.PI * 2 - Math.PI / 3;
    positions.set(node.id, { x: cx + Math.cos(angle) * 280, y: cy + Math.sin(angle) * 175 });
  });

  return (
    <div className="chrome-surface overflow-hidden rounded-xl p-2">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-[440px] w-full">
        {response.graph.edges.map((edge, idx) => {
          const from = positions.get(edge.from);
          const to = positions.get(edge.to);
          if (!from || !to) return null;
          return (
            <line
              key={idx}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              stroke="var(--border-strong)"
              strokeWidth={1.2}
            />
          );
        })}

        {response.graph.nodes.map((node) => {
          const pos = positions.get(node.id);
          if (!pos) return null;
          const isQuery = node.type === 'query';
          const isCluster = node.type === 'cluster';
          const r = isQuery ? 34 : isCluster ? 22 : 12;
          const color = node.cluster ? CLUSTER_COLORS[node.cluster] : 'var(--link-color)';

          return (
            <g
              key={node.id}
              transform={`translate(${pos.x}, ${pos.y})`}
              className={node.url ? 'cursor-pointer' : undefined}
              onClick={() => node.url && onOpenUrl(node.url)}
            >
              <circle r={r} fill="var(--bg-surface)" stroke={isQuery ? 'var(--link-color)' : color} strokeWidth={1.6} />
              <text
                y={isQuery ? 4 : isCluster ? 4 : 24}
                textAnchor="middle"
                fill="var(--text-primary)"
                fontSize={isQuery ? 11 : isCluster ? 9 : 10}
              >
                {node.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
