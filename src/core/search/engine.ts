import type { ProviderStatus, ReaderArticle, SearchLens, SearchResponse, VantaSettings } from '../types.ts';
import { detectLanguage, extractDomain, truncate } from '../utils.ts';
import { type RawCandidate, rankAndSynthesize } from './ranker.ts';
import { AETHER_SEED_INDEX } from './seedIndex.ts';

async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = 4500): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const isNode = typeof window === 'undefined';
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        ...(isNode
          ? { 'User-Agent': 'VantaAether/0.1 (+https://github.com/alibahsburiev20-cyber/Vanta-Aether)' }
          : {}),
        Accept: 'application/json, text/html;q=0.9, */*;q=0.8',
        ...(init.headers || {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function queryGitHub(query: string): Promise<RawCandidate[]> {
  const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&per_page=6&sort=stars`;
  const res = await fetchWithTimeout(url, {
    headers: { Accept: 'application/vnd.github+json' },
  });
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  const data = (await res.json()) as {
    items?: Array<{
      full_name: string;
      html_url: string;
      description: string | null;
      stargazers_count: number;
      updated_at: string;
      topics?: string[];
    }>;
  };

  return (data.items || []).map((repo) => ({
    title: repo.full_name,
    url: repo.html_url,
    snippet: repo.description || `Open-source repository with ${repo.stargazers_count} stars on GitHub.`,
    provider: 'GitHub',
    origin: 'live',
    cluster: 'code',
    publishedAt: repo.updated_at,
    stars: repo.stargazers_count,
    tags: repo.topics || ['github', 'code'],
  }));
}

async function queryWikipedia(query: string, lang: 'ru' | 'en'): Promise<RawCandidate[]> {
  const url = `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&srlimit=5&origin=*`;
  const res = await fetchWithTimeout(url);
  if (!res.ok) throw new Error(`Wikipedia ${res.status}`);
  const data = (await res.json()) as {
    query?: {
      search?: Array<{
        title: string;
        snippet: string;
        timestamp: string;
      }>;
    };
  };

  return (data.query?.search || []).map((item) => ({
    title: item.title,
    url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/\s+/g, '_'))}`,
    snippet: stripHtml(item.snippet),
    provider: `Wikipedia ${lang.toUpperCase()}`,
    origin: 'live',
    cluster: 'reference',
    publishedAt: item.timestamp,
    tags: ['wikipedia', 'reference'],
  }));
}

async function queryHackerNews(query: string): Promise<RawCandidate[]> {
  const url = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(query)}&tags=story&hitsPerPage=5`;
  const res = await fetchWithTimeout(url);
  if (!res.ok) throw new Error(`HN ${res.status}`);
  const data = (await res.json()) as {
    hits?: Array<{
      title: string;
      url?: string;
      objectID: string;
      created_at: string;
      points?: number;
      story_text?: string;
    }>;
  };

  return (data.hits || [])
    .filter((hit) => hit.title)
    .map((hit) => ({
      title: hit.title,
      url: hit.url || `https://news.ycombinator.com/item?id=${hit.objectID}`,
      snippet: hit.story_text
        ? truncate(stripHtml(hit.story_text), 220)
        : `Hacker News engineering discussion (${hit.points || 0} points).`,
      provider: 'Hacker News',
      origin: 'live',
      cluster: 'community',
      publishedAt: hit.created_at,
      tags: ['hn', 'discussion'],
    }));
}

async function queryOpenAlex(query: string): Promise<RawCandidate[]> {
  const url = `https://api.openalex.org/works?search=${encodeURIComponent(query)}&per-page=4`;
  const res = await fetchWithTimeout(url);
  if (!res.ok) throw new Error(`OpenAlex ${res.status}`);
  const data = (await res.json()) as {
    results?: Array<{
      title: string;
      doi?: string;
      id: string;
      publication_year?: number;
      cited_by_count?: number;
      primary_location?: { landing_page_url?: string };
    }>;
  };

  return (data.results || [])
    .filter((w) => w.title)
    .map((work) => ({
      title: work.title,
      url: work.primary_location?.landing_page_url || work.doi || work.id,
      snippet: `Peer-indexed scholarly publication (${work.publication_year || 'n/a'}) cited ${work.cited_by_count || 0} times across OpenAlex.`,
      provider: 'OpenAlex',
      origin: 'live',
      cluster: 'research',
      publishedAt: work.publication_year ? `${work.publication_year}-01-01` : undefined,
      citations: work.cited_by_count,
      tags: ['research', 'paper'],
    }));
}

async function queryDuckDuckGoHtml(query: string): Promise<RawCandidate[]> {
  const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
  const res = await fetchWithTimeout(url, {
    headers: { Accept: 'text/html' },
  });
  if (!res.ok) throw new Error(`DDG ${res.status}`);
  const html = await res.text();
  const candidates: RawCandidate[] = [];
  const blockRegex = /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?(?:class="result__snippet"[^>]*>([\s\S]*?)<\/a>|class="result__snippet"[^>]*>([\s\S]*?)<\/div>)/gi;

  let match: RegExpExecArray | null;
  while ((match = blockRegex.exec(html)) !== null && candidates.length < 10) {
    let href = decodeEntities(match[1]);
    if (href.includes('uddg=')) {
      try {
        const parsed = new URL(href.startsWith('//') ? `https:${href}` : href);
        const target = parsed.searchParams.get('uddg');
        if (target) href = decodeURIComponent(target);
      } catch {
        // keep original href
      }
    }
    if (!href.startsWith('http')) continue;
    candidates.push({
      title: stripHtml(match[2]),
      url: href,
      snippet: stripHtml(match[3] || match[4] || ''),
      provider: 'DuckDuckGo',
      origin: 'live',
      tags: ['web'],
    });
  }
  return candidates;
}

function querySeedIndex(query: string, lens: SearchLens): RawCandidate[] {
  const lowerQuery = query.toLowerCase();
  const tokens = lowerQuery
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  const scored = AETHER_SEED_INDEX.map((doc) => {
    const haystack = `${doc.title} ${doc.snippet} ${doc.tags.join(' ')} ${doc.url}`.toLowerCase();
    let score = 0;
    for (const token of tokens) {
      if (haystack.includes(token)) score += 3;
      if (doc.title.toLowerCase().includes(token)) score += 2;
    }
    if (lens !== 'all' && lens !== 'clean' && doc.cluster === lens) score += 2;
    if (lens === 'deep' && (doc.cluster === 'research' || doc.cluster === 'docs')) score += 2;
    return { doc, score };
  });

  const matched = scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score);
  const chosen = matched.length >= 3 ? matched.slice(0, 12) : [...matched, ...scored.filter((s) => s.score === 0).slice(0, 8 - matched.length)];

  return chosen.map(({ doc }) => ({
    title: doc.title,
    url: doc.url,
    snippet: doc.snippet,
    provider: 'Aether Index',
    origin: 'index',
    cluster: doc.cluster,
    publishedAt: doc.publishedAt,
    tags: doc.tags,
  }));
}

export async function runAetherSearch(
  query: string,
  lens: SearchLens = 'all',
  antiSeoLevel: VantaSettings['antiSeoLevel'] = 'strict',
): Promise<SearchResponse> {
  const startedAt = Date.now();
  const cleanQuery = query.trim();
  const lang = detectLanguage(cleanQuery);

  const providerTasks: Array<{ name: string; origin: 'live' | 'index'; run: () => Promise<RawCandidate[]> }> = [
    { name: 'GitHub', origin: 'live', run: () => queryGitHub(cleanQuery) },
    { name: `Wikipedia ${lang.toUpperCase()}`, origin: 'live', run: () => queryWikipedia(cleanQuery, lang) },
    { name: 'DuckDuckGo', origin: 'live', run: () => queryDuckDuckGoHtml(cleanQuery) },
    { name: 'Hacker News', origin: 'live', run: () => queryHackerNews(cleanQuery) },
  ];

  if (lens === 'deep' || lens === 'fact' || lens === 'all') {
    providerTasks.push({ name: 'OpenAlex', origin: 'live', run: () => queryOpenAlex(cleanQuery) });
  }

  const settled = await Promise.all(
    providerTasks.map(async (task) => {
      const t0 = Date.now();
      try {
        const items = await task.run();
        return {
          status: {
            name: task.name,
            status: items.length > 0 ? 'ok' : 'empty',
            count: items.length,
            latencyMs: Date.now() - t0,
            origin: task.origin,
          } satisfies ProviderStatus,
          items,
        };
      } catch {
        return {
          status: {
            name: task.name,
            status: 'unavailable',
            count: 0,
            latencyMs: Date.now() - t0,
            origin: task.origin,
          } satisfies ProviderStatus,
          items: [] as RawCandidate[],
        };
      }
    }),
  );

  const liveCandidates = settled.flatMap((s) => s.items);
  const providers: ProviderStatus[] = settled.map((s) => s.status);

  // Include curated Aether Index as fallback/augment when live results are sparse
  const seedT0 = Date.now();
  const includeSeed = liveCandidates.length < 8;
  const seedCandidates = includeSeed ? querySeedIndex(cleanQuery, lens) : [];
  if (includeSeed) {
    providers.push({
      name: 'Aether Index',
      status: 'ok',
      count: seedCandidates.length,
      latencyMs: Date.now() - seedT0,
      origin: 'index',
    });
  }

  const mode: SearchResponse['mode'] =
    liveCandidates.length === 0
      ? 'index-fallback'
      : includeSeed
        ? 'hybrid-live'
        : 'live';

  return rankAndSynthesize({
    query: cleanQuery,
    lens,
    candidates: [...liveCandidates, ...seedCandidates],
    antiSeoLevel,
    providers,
    tookMs: Date.now() - startedAt,
    mode,
  });
}

export function getAetherSuggestions(query: string): string[] {
  const q = query.trim().toLowerCase();
  const presets = [
    'как создать свой браузер на chromium',
    'electron github actions автосборка',
    'поисковик без seo мусора',
    'privacy anti-fingerprinting browser',
    'rust search engine bm25',
    'spatial ui glass design',
    'http/3 quic protocol',
    'локальный ии синтез',
  ];

  if (!q) return presets.slice(0, 5);

  const dynamic = AETHER_SEED_INDEX.flatMap((doc) => [doc.title, ...doc.tags])
    .filter((entry) => entry.toLowerCase().includes(q))
    .slice(0, 6);

  const matchedPresets = presets.filter((p) => p.toLowerCase().includes(q));
  return Array.from(new Set([...matchedPresets, ...dynamic])).slice(0, 6);
}

export async function fetchReaderArticle(rawUrl: string): Promise<ReaderArticle> {
  const domain = extractDomain(rawUrl);
  try {
    const res = await fetchWithTimeout(rawUrl, { headers: { Accept: 'text/html' } }, 5000);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const html = await res.text();
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch ? stripHtml(titleMatch[1]) : domain;

    const scriptCount = (html.match(/<script\b/gi) || []).length;
    const cleaned = html
      .replace(/<(script|style|noscript|svg|nav|footer|aside|header)[^>]*>[\s\S]*?<\/\1>/gi, ' ');

    const paragraphs: string[] = [];
    const pRegex = /<(p|h1|h2|h3|li)[^>]*>([\s\S]*?)<\/\1>/gi;
    let match: RegExpExecArray | null;
    while ((match = pRegex.exec(cleaned)) !== null && paragraphs.length < 36) {
      const text = stripHtml(match[2]).trim();
      if (text.length >= 28) paragraphs.push(text);
    }

    const totalWords = paragraphs.join(' ').split(/\s+/).length;
    return {
      url: rawUrl,
      domain,
      title,
      excerpt: paragraphs[0] || '',
      content: paragraphs.length > 0 ? paragraphs : [`Extracted clean view of ${domain}, but the page appears to render its content dynamically via JavaScript. Open this page in the native Electron Chromium desktop app for full rendering.`],
      readingTimeMin: Math.max(1, Math.round(totalWords / 210)),
      blockedElements: scriptCount,
      fetchedAt: Date.now(),
      live: true,
    };
  } catch {
    return {
      url: rawUrl,
      domain,
      title: domain,
      excerpt: 'Offline preview fallback',
      content: [
        `Не удалось напрямую загрузить текст страницы ${domain} из текущего окружения (веб-превью ограничено политиками CORS/сети).`,
        'В десктопном приложении Vanta-Aether (на движке Chromium/Electron), собранном через GitHub Actions, этот сайт откроется напрямую со всеми скриптами, стилями и активным щитом трекеров.',
      ],
      readingTimeMin: 1,
      blockedElements: 0,
      fetchedAt: Date.now(),
      live: false,
    };
  }
}

function stripHtml(input: string): string {
  return decodeEntities(input.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function decodeEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)));
}
