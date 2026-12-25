import { isSeoSpamUrl, stripTrackingParams, TRUSTED_DOMAINS } from '../blocklist.ts';
import type {
  KnowledgeGraphEdge,
  KnowledgeGraphNode,
  ResultCluster,
  ResultOrigin,
  SearchLens,
  SearchResponse,
  SearchResult,
  SynthesisFact,
  VantaSettings,
} from '../types.ts';
import { detectLanguage, extractDomain, truncate } from '../utils.ts';

export interface RawCandidate {
  title: string;
  url: string;
  snippet: string;
  provider: string;
  origin: ResultOrigin;
  cluster?: ResultCluster;
  publishedAt?: string;
  stars?: number;
  citations?: number;
  tags?: string[];
  /** 0-based position from the upstream real web search engine (Google/Bing/DDG/Yahoo/Yandex) */
  engineRank?: number;
  /** True for full-web search engine results (prevents reference/wiki APIs from crowding out normal websites) */
  isMajorWeb?: boolean;
}

export const CLUSTER_COLORS: Record<ResultCluster, string> = {
  official: '#6ce5ff',
  docs: '#7dd3fc',
  code: '#a78bfa',
  research: '#34d399',
  reference: '#fbbf24',
  community: '#fb923c',
  web: '#94a3b8',
};

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 2);
}

export function classifyCluster(url: string, title: string, fallback?: ResultCluster): ResultCluster {
  if (fallback) return fallback;
  const domain = extractDomain(url).toLowerCase();
  const lowerTitle = title.toLowerCase();

  if (domain.includes('github.com') || domain.includes('gitlab.com') || domain.includes('npmjs.com') || domain.includes('crates.io') || domain.includes('pypi.org')) {
    return 'code';
  }
  if (domain.includes('arxiv.org') || domain.includes('openalex.org') || domain.includes('nature.com') || domain.includes('ieee.org') || domain.includes('eff.org')) {
    return 'research';
  }
  if (domain.includes('wikipedia.org') || domain.includes('wiktionary.org') || domain.includes('privacyguides.org')) {
    return 'reference';
  }
  if (domain.startsWith('docs.') || domain.includes('developer.') || domain.includes('/docs') || domain.includes('rfc-editor.org') || lowerTitle.includes('documentation') || lowerTitle.includes('документация')) {
    return 'docs';
  }
  if (domain.includes('news.ycombinator.com') || domain.includes('habr.com') || domain.includes('stackoverflow.com') || domain.includes('reddit.com')) {
    return 'community';
  }
  if (domain.endsWith('.org') || domain.endsWith('.edu') || domain.endsWith('.gov')) {
    return 'official';
  }
  return 'web';
}

function getDomainTrust(domain: string): number {
  const lower = domain.toLowerCase();
  if (TRUSTED_DOMAINS[lower]) {
    // Gentle trust nudge (max +8 above ordinary websites) so real #1 web results aren't buried
    return Math.min(82, 70 + Math.round((TRUSTED_DOMAINS[lower] - 80) * 0.6));
  }
  for (const [key, score] of Object.entries(TRUSTED_DOMAINS)) {
    if (lower.endsWith(`.${key}`)) {
      return Math.min(80, 69 + Math.round((score - 80) * 0.5));
    }
  }
  if (lower.endsWith('.edu') || lower.endsWith('.gov')) return 82;
  return 72;
}

function computeFreshness(publishedAt?: string): number {
  if (!publishedAt) return 68;
  const parsed = Date.parse(publishedAt);
  if (Number.isNaN(parsed)) return 68;
  const daysOld = Math.max(0, (Date.now() - parsed) / (1000 * 60 * 60 * 24));
  if (daysOld <= 30) return 96;
  if (daysOld <= 180) return 86;
  if (daysOld <= 365) return 76;
  if (daysOld <= 730) return 64;
  return 54;
}

function computeLensBonus(cluster: ResultCluster, lens: SearchLens): number {
  if (lens === 'news') {
    return cluster === 'community' || cluster === 'reference' ? 8 : 0;
  }
  return 0;
}

export function rankAndSynthesize(options: {
  query: string;
  lens: SearchLens;
  candidates: RawCandidate[];
  antiSeoLevel?: VantaSettings['antiSeoLevel'];
  providers: SearchResponse['providers'];
  tookMs: number;
  mode: SearchResponse['mode'];
}): SearchResponse {
  const {
    query = '',
    lens = 'all',
    candidates = [],
    antiSeoLevel = 'strict',
    providers = [],
    tookMs = 0,
    mode = 'live',
  } = options;
  const safeCandidates = Array.isArray(candidates) ? candidates : [];

  const detectedLang = detectLanguage(query);
  const queryTokens = tokenize(query);
  const seenUrls = new Set<string>();
  const domainCounts = new Map<string, number>();

  let seoFilteredCount = 0;
  let trackersRemovedCount = 0;
  let duplicatesRemovedCount = 0;

  const ranked: SearchResult[] = [];

  for (let idx = 0; idx < safeCandidates.length; idx++) {
    const item = safeCandidates[idx];
    if (!item?.url || !item?.title) continue;

    // Strip tracking params from result URLs
    const stripped = stripTrackingParams(item.url);
    trackersRemovedCount += stripped.removedCount;
    const cleanUrl = stripped.url;

    // Normalize duplicate key
    const normalizedKey = cleanUrl.replace(/#.*$/, '').replace(/\/$/, '').toLowerCase();
    if (seenUrls.has(normalizedKey)) {
      duplicatesRemovedCount++;
      continue;
    }
    seenUrls.add(normalizedKey);

    const domain = extractDomain(cleanUrl);
    const title = item.title.replace(/\s+/g, ' ').trim();
    const snippet = (item.snippet || '').replace(/\s+/g, ' ').trim();

    // Anti-SEO filter (keep real sites unless explicitly maximum)
    const isSpam = isSeoSpamUrl(cleanUrl, title, snippet);
    if (isSpam && antiSeoLevel === 'maximum') {
      seoFilteredCount++;
      continue;
    }

    const cluster = classifyCluster(cleanUrl, title, item.cluster);
    const lang = detectLanguage(`${title} ${snippet}`);

    // Relevance score
    const haystack = `${title} ${snippet} ${(item.tags || []).join(' ')} ${domain}`.toLowerCase();
    let matchedTokens = 0;
    let titleMatches = 0;
    for (const token of queryTokens) {
      if (haystack.includes(token)) matchedTokens++;
      if (title.toLowerCase().includes(token)) titleMatches++;
    }
    const tokenRatio = queryTokens.length > 0 ? matchedTokens / queryTokens.length : 0.6;
    const titleBonus = queryTokens.length > 0 ? (titleMatches / queryTokens.length) * 22 : 10;
    const exactPhraseBonus = query.trim().length > 2 && haystack.includes(query.trim().toLowerCase()) ? 14 : 0;
    const relevance = Math.min(100, Math.round(32 + tokenRatio * 42 + titleBonus + exactPhraseBonus));

    const trust = getDomainTrust(domain);
    const cleanliness = isSpam ? 34 : stripped.removedCount > 0 ? 84 : 96;
    const freshness = computeFreshness(item.publishedAt);
    const depthBase = Math.min(100, Math.round(48 + Math.min(snippet.length, 240) / 6));
    const depth = Math.min(
      100,
      depthBase + (item.stars ? Math.min(16, Math.log10(item.stars + 1) * 5) : 0) + (item.citations ? Math.min(16, Math.log10(item.citations + 1) * 6) : 0),
    );

    const lensBonus = computeLensBonus(cluster, lens);
    const langBonus = lang === detectedLang ? 5 : 0;
    const liveBonus = item.origin === 'live' ? 4 : 0;

    // Respect real upstream web search engine ranking (Google/Bing/DDG/Yahoo/Yandex)
    // so ordinary websites (shops, YouTube, VK, blogs, local businesses) appear right at the top!
    const engineRankBonus =
      typeof item.engineRank === 'number'
        ? Math.max(0, 22 - item.engineRank * 1.4)
        : item.isMajorWeb
          ? 10
          : 0;

    // Penalize over-represented domain slightly for diversity (keeps results varied across sites)
    const seenDomainCount = domainCounts.get(domain) || 0;
    const diversityPenalty = seenDomainCount >= 1 ? seenDomainCount * 8 : 0;
    domainCounts.set(domain, seenDomainCount + 1);

    const totalRaw =
      relevance * 0.44 +
      trust * 0.16 +
      cleanliness * 0.14 +
      depth * 0.14 +
      freshness * 0.12 +
      engineRankBonus +
      lensBonus +
      langBonus +
      liveBonus -
      diversityPenalty;

    const total = Math.max(12, Math.min(99, Math.round(totalRaw)));

    if (antiSeoLevel === 'maximum' && total < 50 && safeCandidates.length > 8) {
      seoFilteredCount++;
      continue;
    }

    ranked.push({
      id: `res_${idx}_${Math.abs(hashString(cleanUrl)).toString(36)}`,
      title,
      url: cleanUrl,
      domain,
      snippet: snippet || (detectedLang === 'ru' ? 'Источник без краткого описания — откройте страницу или режим чтения.' : 'No excerpt provided — open the page or reader view for full content.'),
      provider: item.provider,
      origin: item.origin,
      cluster,
      language: lang,
      signal: {
        total,
        relevance,
        trust,
        cleanliness,
        freshness,
        depth: Math.round(depth),
      },
      publishedAt: item.publishedAt,
      stars: item.stars,
      citations: item.citations,
      tags: (item.tags || []).slice(0, 4),
    });
  }

  ranked.sort((a, b) => b.signal.total - a.signal.total);

  // Cluster histogram
  const clusters: Record<ResultCluster, number> = {
    official: 0,
    docs: 0,
    code: 0,
    research: 0,
    reference: 0,
    community: 0,
    web: 0,
  };
  for (const r of ranked) {
    clusters[r.cluster]++;
  }

  // Extractive grounded synthesis from top results
  const topForSynthesis = ranked.slice(0, 4);
  const facts: SynthesisFact[] = topForSynthesis
    .filter((r) => r.snippet.length > 40)
    .map((r, i) => ({
      text: truncate(r.snippet.split(/(?<=[.!?])\s+/)[0] || r.snippet, 190),
      sourceIndex: i + 1,
      sourceDomain: r.domain,
      sourceUrl: r.url,
    }));

  const confidence =
    ranked.length === 0
      ? 0
      : Math.min(
          98,
          Math.round(
            topForSynthesis.reduce((acc, item) => acc + item.signal.total, 0) / Math.max(1, topForSynthesis.length),
          ),
        );

  const summary =
    ranked.length === 0
      ? detectedLang === 'ru'
        ? 'По вашему запросу ничего не найдено. Попробуйте сменить линзу или упростить формулировку.'
        : 'No high-signal sources matched your query. Try switching lenses or broadening the keywords.'
      : detectedLang === 'ru'
        ? `Aether проанализировал ${safeCandidates.length} источников, отсеял ${seoFilteredCount} SEO-шум и ${duplicatesRemovedCount} дубликатов. Высочайший сигнал (${confidence}/100) сосредоточен в ${getTopClusterLabel(clusters, 'ru')}.`
        : `Aether ranked ${safeCandidates.length} candidates, filtered ${seoFilteredCount} SEO noise entries and ${duplicatesRemovedCount} duplicates. Highest signal (${confidence}/100) centers on ${getTopClusterLabel(clusters, 'en')}.`;

  // Related queries extracted from tags & title keywords
  const stopWords = new Set([
    'the', 'and', 'for', 'with', 'that', 'this', 'from', 'your', 'about', 'guide', 'docs', 'official',
    'для', 'как', 'или', 'что', 'это', 'без', 'при', 'все', 'его', 'под', 'над', 'про',
  ]);
  const keywordCounts = new Map<string, number>();
  for (const r of ranked.slice(0, 8)) {
    for (const tok of tokenize(`${r.title} ${r.tags.join(' ')}`)) {
      if (stopWords.has(tok) || queryTokens.includes(tok) || tok.length < 4) continue;
      keywordCounts.set(tok, (keywordCounts.get(tok) || 0) + 1);
    }
  }
  const relatedQueries = Array.from(keywordCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([word]) => `${query.trim()} ${word}`);

  // Build interactive knowledge graph
  const graph = buildKnowledgeGraph(query, ranked, clusters);

  return {
    query,
    lens,
    detectedLang,
    tookMs,
    mode,
    totalRaw: safeCandidates.length,
    seoFilteredCount,
    trackersRemovedCount,
    duplicatesRemovedCount,
    results: ranked.slice(0, 24),
    synthesis: {
      summary,
      facts,
      confidence,
    },
    clusters,
    relatedQueries,
    graph,
    providers,
  };
}

function getTopClusterLabel(clusters: Record<ResultCluster, number>, lang: 'ru' | 'en'): string {
  const labels: Record<ResultCluster, { ru: string; en: string }> = {
    official: { ru: 'официальных источниках', en: 'official sources' },
    docs: { ru: 'документации', en: 'documentation' },
    code: { ru: 'коде и репозиториях', en: 'code & repositories' },
    research: { ru: 'исследованиях', en: 'research papers' },
    reference: { ru: 'справочниках', en: 'reference entries' },
    community: { ru: 'сообществе', en: 'community discussions' },
    web: { ru: 'веб-страницах', en: 'web pages' },
  };
  const top = (Object.entries(clusters) as Array<[ResultCluster, number]>).sort((a, b) => b[1] - a[1])[0];
  return top && top[1] > 0 ? labels[top[0]][lang] : labels.web[lang];
}

function buildKnowledgeGraph(
  query: string,
  results: SearchResult[],
  clusters: Record<ResultCluster, number>,
): { nodes: KnowledgeGraphNode[]; edges: KnowledgeGraphEdge[] } {
  const nodes: KnowledgeGraphNode[] = [
    {
      id: 'node_query',
      label: truncate(query, 28),
      type: 'query',
      color: '#f8fafc',
      score: 100,
    },
  ];
  const edges: KnowledgeGraphEdge[] = [];

  const activeClusters = (Object.entries(clusters) as Array<[ResultCluster, number]>)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);

  for (const [cluster, count] of activeClusters) {
    const cId = `cluster_${cluster}`;
    nodes.push({
      id: cId,
      label: cluster.toUpperCase(),
      type: 'cluster',
      cluster,
      color: CLUSTER_COLORS[cluster],
      score: count,
    });
    edges.push({ from: 'node_query', to: cId, weight: Math.min(3, count) });
  }

  for (const r of results.slice(0, 10)) {
    const sId = `src_${r.id}`;
    nodes.push({
      id: sId,
      label: truncate(r.domain, 22),
      type: 'source',
      url: r.url,
      score: r.signal.total,
      cluster: r.cluster,
      color: CLUSTER_COLORS[r.cluster],
    });
    edges.push({
      from: `cluster_${r.cluster}`,
      to: sId,
      weight: Math.max(1, r.signal.total / 40),
    });
  }

  return { nodes, edges };
}

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash << 5) - hash + input.charCodeAt(i);
    hash |= 0;
  }
  return hash;
}
