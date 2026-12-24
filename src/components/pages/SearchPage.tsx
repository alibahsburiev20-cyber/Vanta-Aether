import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  BookOpen,
  Code2,
  Columns2,
  FlaskConical,
  LayoutList,
  Loader2,
  Network,
  Search,
  ShieldCheck,
  Sparkles,
  Table2,
  Wand2,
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

const LENS_ICONS: Record<SearchLens, typeof Sparkles> = {
  all: Sparkles,
  deep: FlaskConical,
  code: Code2,
  fact: ShieldCheck,
  clean: Wand2,
};

export function SearchPage({
  initialQuery,
  initialLens,
  settings,
  bookmarks,
  onNavigate,
  onOpenNewTab,
  onOpenSplit,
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
    <div className="vanta-grid-bg h-full w-full overflow-y-auto">
      <div className="mx-auto max-w-6xl px-5 py-6">
        {/* Search Header */}
        <div className="flex flex-col gap-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runSearch(queryInput, lens);
            }}
            className="vanta-glass flex items-center gap-2.5 rounded-2xl p-1.5 pl-4"
          >
            <Search className="h-4 w-4 shrink-0 text-aether-accent" />
            <input
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder={copy.searchPlaceholder}
              className="w-full bg-transparent py-1.5 text-sm text-white placeholder:text-vanta-faint focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-xl bg-aether-accent/15 px-3.5 py-1.5 text-xs font-medium text-aether-accent ring-1 ring-inset ring-aether-accent/35 transition hover:bg-aether-accent/25 hover:text-white"
            >
              {lang === 'ru' ? 'Найти' : 'Search'}
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Lenses */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'deep', 'code', 'fact', 'clean'] as SearchLens[]).map((item) => {
                const Icon = LENS_ICONS[item];
                const active = lens === item;
                return (
                  <button
                    key={item}
                    onClick={() => runSearch(initialQuery || queryInput, item)}
                    className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
                      active
                        ? 'bg-aether-accent/18 text-white ring-1 ring-inset ring-aether-accent/45'
                        : 'bg-white/[0.03] text-vanta-muted ring-1 ring-inset ring-white/[0.07] hover:bg-white/[0.07] hover:text-white'
                    }`}
                  >
                    <Icon className={`h-3 w-3 ${active ? 'text-aether-accent' : 'text-vanta-faint'}`} />
                    {LENS_META[item].label[lang]}
                  </button>
                );
              })}
            </div>

            {/* View mode switcher */}
            <div className="flex items-center gap-1 rounded-full border border-white/[0.07] bg-black/40 p-1">
              {(
                [
                  { id: 'list', label: copy.viewList, icon: LayoutList },
                  { id: 'graph', label: copy.viewGraph, icon: Network },
                  { id: 'compare', label: copy.viewCompare, icon: Table2 },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => setViewMode(id)}
                  className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                    viewMode === id
                      ? 'bg-white/[0.11] text-white'
                      : 'text-vanta-muted hover:text-white'
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Loading state */}
        {loading && (
          <div className="mt-16 flex flex-col items-center justify-center gap-3 text-vanta-muted">
            <Loader2 className="h-6 w-6 animate-spin text-aether-accent" />
            <span className="text-sm">{copy.loadingSearch}</span>
          </div>
        )}

        {/* Error state */}
        {error && !loading && (
          <div className="mt-8 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
            {error}
          </div>
        )}

        {/* Loaded search results */}
        {data && !loading && (
          <div className="animate-aether-in mt-5">
            {/* Telemetry Strip */}
            <div className="mb-4 flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <span
                className={`rounded-full px-2.5 py-0.5 font-semibold tracking-wider ${
                  data.mode === 'live'
                    ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30'
                    : data.mode === 'hybrid-live'
                      ? 'bg-aether-accent/15 text-aether-accent ring-1 ring-aether-accent/30'
                      : 'bg-amber-500/15 text-amber-200 ring-1 ring-amber-400/30'
                }`}
              >
                {data.mode === 'live'
                  ? copy.modeLive
                  : data.mode === 'hybrid-live'
                    ? copy.modeHybrid
                    : copy.modeIndex}
              </span>
              <span className="text-vanta-muted">{data.results.length} results · {data.tookMs}ms</span>
              <span className="text-vanta-faint">·</span>
              <span className="text-emerald-300/90">
                {data.seoFilteredCount} {copy.seoRemoved}
              </span>
              <span className="text-vanta-faint">·</span>
              <span className="text-vanta-muted">
                {data.duplicatesRemovedCount} {copy.duplicatesRemoved}
              </span>
              {data.trackersRemovedCount > 0 && (
                <>
                  <span className="text-vanta-faint">·</span>
                  <span className="text-aether-accent">
                    {data.trackersRemovedCount} {copy.strippedLabel}
                  </span>
                </>
              )}
            </div>

            {/* Aether Synthesis Brief */}
            <div className="vanta-glass mb-5 rounded-2xl p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-aether-accent" />
                  <h2 className="text-sm font-semibold text-white">{copy.synthesisTitle}</h2>
                </div>
                <div className="flex items-center gap-2 font-mono text-[11px]">
                  <span className="text-vanta-faint">{copy.signalScore}</span>
                  <span className="rounded-full bg-aether-accent/15 px-2 py-0.5 text-aether-accent ring-1 ring-aether-accent/30">
                    {data.synthesis.confidence}/100
                  </span>
                </div>
              </div>
              <p className="mt-2.5 text-[13px] leading-relaxed text-vanta-ink/90">
                {data.synthesis.summary}
              </p>
              {data.synthesis.facts.length > 0 && (
                <div className="mt-3.5 grid gap-2 sm:grid-cols-2">
                  {data.synthesis.facts.map((fact, idx) => (
                    <button
                      key={`${fact.sourceUrl}-${idx}`}
                      onClick={() => onOpenReader(fact.sourceUrl)}
                      className="rounded-xl border border-white/[0.06] bg-black/30 p-3 text-left transition hover:border-aether-accent/35 hover:bg-white/[0.03]"
                    >
                      <p className="text-xs leading-relaxed text-vanta-muted">{fact.text}</p>
                      <div className="mt-2 flex items-center gap-1.5 font-mono text-[10px] text-aether-accent/90">
                        <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-aether-accent/15 text-[9px]">
                          {fact.sourceIndex}
                        </span>
                        <span className="truncate">{fact.sourceDomain}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Graph View */}
            {viewMode === 'graph' && (
              <SearchKnowledgeGraph
                response={data}
                onOpenUrl={(url) => onNavigate(url)}
              />
            )}

            {/* Compare View */}
            {viewMode === 'compare' && (
              <div className="vanta-glass overflow-x-auto rounded-2xl p-2">
                <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/[0.08] font-mono text-[10px] uppercase tracking-wider text-vanta-faint">
                      <th className="px-3 py-2.5">Source</th>
                      <th className="px-3 py-2.5">Cluster</th>
                      <th className="px-3 py-2.5">Signal</th>
                      <th className="px-3 py-2.5">Relevance</th>
                      <th className="px-3 py-2.5">Trust</th>
                      <th className="px-3 py-2.5">Clean</th>
                      <th className="px-3 py-2.5">Depth</th>
                      <th className="px-3 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleResults.map((res) => (
                      <tr key={res.id} className="border-b border-white/[0.04] transition hover:bg-white/[0.03]">
                        <td className="max-w-[260px] px-3 py-2.5">
                          <div className="truncate font-medium text-white">{res.title}</div>
                          <div className="truncate font-mono text-[10px] text-vanta-faint">{res.domain}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className="rounded-full px-2 py-0.5 font-mono text-[10px] uppercase"
                            style={{
                              color: CLUSTER_COLORS[res.cluster],
                              backgroundColor: `${CLUSTER_COLORS[res.cluster]}1c`,
                            }}
                          >
                            {res.cluster}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 font-mono font-semibold text-aether-accent">
                          {res.signal.total}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-vanta-muted">{res.signal.relevance}</td>
                        <td className="px-3 py-2.5 font-mono text-vanta-muted">{res.signal.trust}</td>
                        <td className="px-3 py-2.5 font-mono text-emerald-300">{res.signal.cleanliness}</td>
                        <td className="px-3 py-2.5 font-mono text-vanta-muted">{res.signal.depth}</td>
                        <td className="px-3 py-2.5 text-right">
                          <button
                            onClick={() => onNavigate(res.url)}
                            className="rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-vanta-ink hover:border-aether-accent/40 hover:text-white"
                          >
                            Open
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* List View + Sidebar */}
            {viewMode === 'list' && (
              <div className="grid gap-5 lg:grid-cols-[1fr_260px]">
                {/* Results column */}
                <div className="flex flex-col gap-3">
                  {visibleResults.length === 0 ? (
                    <div className="vanta-glass-subtle rounded-2xl p-8 text-center text-sm text-vanta-muted">
                      {copy.noResults}
                    </div>
                  ) : (
                    visibleResults.map((res) => (
                      <ResultCard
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
                        onOpenSplit={() => onOpenSplit(res.url)}
                        onOpenReader={() => onOpenReader(res.url)}
                        onToggleBookmark={() => onToggleBookmark(res.url, res.title)}
                      />
                    ))
                  )}
                </div>

                {/* Right Intelligence Rail */}
                <div className="flex flex-col gap-3">
                  {/* Cluster Filters */}
                  <div className="vanta-glass-subtle rounded-2xl p-3.5">
                    <div className="mb-2.5 font-mono text-[10px] uppercase tracking-widest text-vanta-faint">
                      Clusters
                    </div>
                    <div className="flex flex-col gap-1">
                      <button
                        onClick={() => setClusterFilter('all')}
                        className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition ${
                          clusterFilter === 'all' ? 'bg-white/10 text-white' : 'text-vanta-muted hover:text-white'
                        }`}
                      >
                        <span>All</span>
                        <span className="font-mono text-[10px]">{data.results.length}</span>
                      </button>
                      {(Object.entries(data.clusters) as Array<[ResultCluster, number]>)
                        .filter(([, count]) => count > 0)
                        .map(([cluster, count]) => (
                          <button
                            key={cluster}
                            onClick={() => setClusterFilter(cluster)}
                            className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition ${
                              clusterFilter === cluster ? 'bg-white/10 text-white' : 'text-vanta-muted hover:text-white'
                            }`}
                          >
                            <span className="flex items-center gap-2 capitalize">
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: CLUSTER_COLORS[cluster] }}
                              />
                              {cluster}
                            </span>
                            <span className="font-mono text-[10px]">{count}</span>
                          </button>
                        ))}
                    </div>
                  </div>

                  {/* Provider Health */}
                  <div className="vanta-glass-subtle rounded-2xl p-3.5">
                    <div className="mb-2.5 font-mono text-[10px] uppercase tracking-widest text-vanta-faint">
                      {copy.providers}
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {data.providers.map((p) => (
                        <div key={p.name} className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-1.5 text-vanta-muted">
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                p.status === 'ok'
                                  ? 'bg-emerald-400'
                                  : p.status === 'empty'
                                    ? 'bg-amber-300'
                                    : 'bg-white/25'
                              }`}
                            />
                            <span className="truncate">{p.name}</span>
                          </span>
                          <span className="font-mono text-[10px] text-vanta-faint">
                            {p.count} · {p.latencyMs}ms
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Related Branches */}
                  {data.relatedQueries.length > 0 && (
                    <div className="vanta-glass-subtle rounded-2xl p-3.5">
                      <div className="mb-2.5 font-mono text-[10px] uppercase tracking-widest text-vanta-faint">
                        {copy.related}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {data.relatedQueries.map((rq) => (
                          <button
                            key={rq}
                            onClick={() => runSearch(rq, lens)}
                            className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1 text-left text-[11px] text-vanta-muted transition hover:border-aether-accent/40 hover:text-white"
                          >
                            {rq}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function ResultCard({
  result,
  bookmarked,
  expanded,
  language,
  onToggleExpand,
  onOpen,
  onOpenNewTab,
  onOpenSplit,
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
  onOpenSplit: () => void;
  onOpenReader: () => void;
  onToggleBookmark: () => void;
}) {
  const clusterColor = CLUSTER_COLORS[result.cluster];
  const signalColor =
    result.signal.total >= 80 ? '#4ade80' : result.signal.total >= 65 ? '#6ce5ff' : '#fbbf24';

  return (
    <article className="vanta-card rounded-2xl p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
            <span
              className="rounded-full px-2 py-0.5 uppercase tracking-wider"
              style={{ color: clusterColor, backgroundColor: `${clusterColor}1c` }}
            >
              {result.cluster}
            </span>
            <span className="truncate text-vanta-faint">{result.domain}</span>
            <span className="text-white/15">·</span>
            <span className={result.origin === 'live' ? 'text-emerald-300/90' : 'text-vanta-faint'}>
              {result.provider}
            </span>
            {typeof result.stars === 'number' && result.stars > 0 && (
              <span className="text-amber-300/90">★ {result.stars.toLocaleString()}</span>
            )}
          </div>

          <button
            onClick={onOpen}
            className="mt-1.5 block text-left text-[16px] font-semibold leading-snug text-white transition hover:text-aether-accent"
          >
            {result.title}
          </button>

          <p className="mt-1.5 text-[13px] leading-relaxed text-vanta-muted">
            {result.snippet}
          </p>
        </div>

        {/* Clickable Signal Score ring/badge */}
        <button
          onClick={onToggleExpand}
          title={language === 'ru' ? 'Показать формулу сигнала' : 'Show signal breakdown'}
          className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl border border-white/[0.08] bg-black/40 transition hover:border-aether-accent/45"
        >
          <span className="font-mono text-sm font-semibold leading-none" style={{ color: signalColor }}>
            {result.signal.total}
          </span>
          <span className="mt-0.5 font-mono text-[8px] uppercase text-vanta-faint">SIG</span>
        </button>
      </div>

      {/* Expandable transparent signal breakdown */}
      {expanded && (
        <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-white/[0.06] bg-black/35 p-3 sm:grid-cols-5">
          {(
            [
              { label: language === 'ru' ? 'Релев.' : 'Relevance', value: result.signal.relevance },
              { label: language === 'ru' ? 'Доверие' : 'Trust', value: result.signal.trust },
              { label: language === 'ru' ? 'Чистота' : 'Clean', value: result.signal.cleanliness },
              { label: language === 'ru' ? 'Свежесть' : 'Fresh', value: result.signal.freshness },
              { label: language === 'ru' ? 'Глубина' : 'Depth', value: result.signal.depth },
            ]
          ).map((metric) => (
            <div key={metric.label}>
              <div className="flex justify-between font-mono text-[10px]">
                <span className="text-vanta-faint">{metric.label}</span>
                <span className="text-white">{metric.value}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${metric.value}%`, backgroundColor: signalColor }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Action row */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5 pt-1">
        <button
          onClick={onOpenReader}
          className="flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1 text-[11px] text-vanta-muted transition hover:border-aether-accent/40 hover:text-white"
        >
          <BookOpen className="h-3 w-3" />
          <span>{language === 'ru' ? 'Чтение' : 'Reader'}</span>
        </button>
        <button
          onClick={onOpenNewTab}
          className="flex items-center gap-1 rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1 text-[11px] text-vanta-muted transition hover:border-white/25 hover:text-white"
        >
          <ArrowUpRight className="h-3 w-3" />
          <span>{language === 'ru' ? 'Вкладка' : 'Tab'}</span>
        </button>
        <button
          onClick={onOpenSplit}
          className="flex items-center gap-1 rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1 text-[11px] text-vanta-muted transition hover:border-white/25 hover:text-white"
        >
          <Columns2 className="h-3 w-3" />
          <span>Split</span>
        </button>
        <button
          onClick={onToggleBookmark}
          className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] transition ${
            bookmarked
              ? 'border-aether-accent/40 bg-aether-accent/15 text-aether-accent'
              : 'border-white/[0.07] bg-white/[0.03] text-vanta-muted hover:text-white'
          }`}
        >
          <Bookmark className={`h-3 w-3 ${bookmarked ? 'fill-current' : ''}`} />
        </button>
      </div>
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
  const width = 920;
  const height = 460;
  const cx = width / 2;
  const cy = height / 2;

  const clusterNodes = response.graph.nodes.filter((n) => n.type === 'cluster');
  const sourceNodes = response.graph.nodes.filter((n) => n.type === 'source');

  const positions = new Map<string, { x: number; y: number }>();
  positions.set('node_query', { x: cx, y: cy });

  clusterNodes.forEach((node, i) => {
    const angle = (i / Math.max(1, clusterNodes.length)) * Math.PI * 2 - Math.PI / 2;
    positions.set(node.id, {
      x: cx + Math.cos(angle) * 125,
      y: cy + Math.sin(angle) * 110,
    });
  });

  sourceNodes.forEach((node, i) => {
    const angle = (i / Math.max(1, sourceNodes.length)) * Math.PI * 2 - Math.PI / 3;
    positions.set(node.id, {
      x: cx + Math.cos(angle) * 285,
      y: cy + Math.sin(angle) * 185,
    });
  });

  return (
    <div className="vanta-glass overflow-hidden rounded-2xl p-3">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-[460px] w-full">
        <defs>
          <radialGradient id="graph-core" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(108,229,255,0.22)" />
            <stop offset="100%" stopColor="rgba(4,4,7,0)" />
          </radialGradient>
        </defs>
        <circle cx={cx} cy={cy} r={220} fill="url(#graph-core)" />

        {/* Subtle orbital guide rings */}
        <ellipse cx={cx} cy={cy} rx={125} ry={110} fill="none" stroke="rgba(255,255,255,0.06)" strokeDasharray="4 6" />
        <ellipse cx={cx} cy={cy} rx={285} ry={185} fill="none" stroke="rgba(255,255,255,0.045)" strokeDasharray="4 6" />

        {/* Edges */}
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
              stroke="rgba(148, 224, 255, 0.22)"
              strokeWidth={Math.min(2.2, edge.weight * 0.7)}
            />
          );
        })}

        {/* Nodes */}
        {response.graph.nodes.map((node) => {
          const pos = positions.get(node.id);
          if (!pos) return null;
          const isQuery = node.type === 'query';
          const isCluster = node.type === 'cluster';
          const r = isQuery ? 36 : isCluster ? 22 : 13;

          return (
            <g
              key={node.id}
              transform={`translate(${pos.x}, ${pos.y})`}
              className={node.url ? 'cursor-pointer' : undefined}
              onClick={() => node.url && onOpenUrl(node.url)}
            >
              <circle
                r={r}
                fill={isQuery ? '#0c1220' : '#090b12'}
                stroke={node.color}
                strokeWidth={isQuery ? 2 : 1.5}
              />
              {!isQuery && !isCluster && (
                <circle r={4} fill={node.color} />
              )}
              <text
                y={isQuery ? 4 : isCluster ? 4 : 26}
                textAnchor="middle"
                fill={isQuery ? '#ffffff' : isCluster ? node.color : '#cbd5e1'}
                fontSize={isQuery ? 11 : isCluster ? 9 : 10}
                fontFamily="JetBrains Mono, monospace"
              >
                {node.label}
              </text>
              {node.score !== undefined && !isQuery && !isCluster && (
                <text
                  y={-18}
                  textAnchor="middle"
                  fill={node.color}
                  fontSize={9}
                  fontFamily="JetBrains Mono, monospace"
                >
                  {node.score}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
