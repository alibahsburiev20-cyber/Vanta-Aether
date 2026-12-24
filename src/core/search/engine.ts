import type {
  ImageResult,
  NewsResult,
  ProviderStatus,
  ReaderArticle,
  SearchLens,
  SearchResponse,
  VantaSettings,
  VideoResult,
  WikiCard,
} from '../types.ts';
import { detectLanguage, extractDomain, truncate } from '../utils.ts';
import { type RawCandidate, rankAndSynthesize } from './ranker.ts';

/**
 * Optional native HTTP bridge injected on Android APK (Capacitor) to bypass WebView CORS
 * so DuckDuckGo Web/Images/Videos, Google News RSS, RuTube, etc. work natively on the phone!
 */
type NativeHttpFetcher = (url: string, headers?: Record<string, string>) => Promise<{ ok: boolean; status: number; body: string }>;
let nativeHttpFetcher: NativeHttpFetcher | null = null;

export function setNativeHttpFetcher(fn: NativeHttpFetcher | null): void {
  nativeHttpFetcher = fn;
}

const DESKTOP_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

async function fetchText(
  url: string,
  headers: Record<string, string> = {},
  timeoutMs = 7000,
): Promise<{ ok: boolean; text: string }> {
  // 1. Android APK native HttpURLConnection (zero CORS restrictions!)
  if (nativeHttpFetcher) {
    try {
      const res = await nativeHttpFetcher(url, {
        'Accept-Language': 'ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7',
        ...headers,
      });
      if (res && res.ok && res.body) {
        return { ok: true, text: res.body };
      }
      // Only fall back to WebView fetch if native returned status 0 (network/bridge error)
      if (res && res.status > 0) {
        return { ok: false, text: res.body || '' };
      }
    } catch {
      // Fall through to standard fetch for CORS-enabled APIs (Wikipedia, Openverse, Dailymotion, etc.)
    }
  }

  // 2. Standard fetch (Node.js in Electron main / Vite middleware, or CORS-enabled browser APIs)
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const isNode = typeof window === 'undefined';
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        ...(isNode
          ? {
              'User-Agent': DESKTOP_UA,
              'Accept-Language': 'ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7',
            }
          : {}),
        Accept: 'application/json, text/html, application/xml, text/xml;q=0.9, */*;q=0.8',
        ...headers,
      },
    });
    if (!res.ok) return { ok: false, text: '' };
    return { ok: true, text: await res.text() };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJson<T>(url: string, headers: Record<string, string> = {}): Promise<T | null> {
  const res = await fetchText(url, { Accept: 'application/json', ...headers });
  if (!res.ok || !res.text) return null;
  try {
    return JSON.parse(res.text) as T;
  } catch {
    return null;
  }
}

/* -------------------------------------------------------------------------- */
/*                               WEB SEARCH                                   */
/* -------------------------------------------------------------------------- */

async function queryDuckDuckGoWeb(query: string, lang: 'ru' | 'en'): Promise<RawCandidate[]> {
  const kl = lang === 'ru' ? 'ru-ru' : 'wt-wt';
  const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}&kl=${kl}`;
  const res = await fetchText(url, { Accept: 'text/html' });
  if (!res.ok || !res.text) return [];
  return parseDuckDuckGoHtml(res.text);
}

async function queryDuckDuckGoLite(query: string, lang: 'ru' | 'en'): Promise<RawCandidate[]> {
  const kl = lang === 'ru' ? 'ru-ru' : 'wt-wt';
  const url = `https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(query)}&kl=${kl}`;
  const res = await fetchText(url, { Accept: 'text/html' });
  if (!res.ok || !res.text) return [];

  const html = res.text;
  const out: RawCandidate[] = [];
  const linkRe = /<a[^>]*class=['"]result-link['"][^>]*href=['"]([^'"]+)['"][^>]*>([\s\S]*?)<\/a>/gi;
  const snippetRe = /<td[^>]*class=['"]result-snippet['"][^>]*>([\s\S]*?)<\/td>/gi;

  const links: Array<{ href: string; title: string }> = [];
  let m: RegExpExecArray | null;
  while ((m = linkRe.exec(html)) !== null && links.length < 15) {
    const href = unwrapDdgRedirect(decodeEntities(m[1]));
    if (!href.startsWith('http')) continue;
    links.push({ href, title: stripHtml(m[2]) });
  }

  const snippets: string[] = [];
  while ((m = snippetRe.exec(html)) !== null && snippets.length < links.length) {
    snippets.push(stripHtml(m[1]));
  }

  links.forEach((item, idx) => {
    out.push({
      title: item.title,
      url: item.href,
      snippet: snippets[idx] || '',
      provider: 'Web',
      origin: 'live',
      cluster: 'web',
    });
  });
  return out;
}

export function parseDuckDuckGoHtml(html: string): RawCandidate[] {
  const out: RawCandidate[] = [];
  if (!html) return out;

  // Split by result containers so a missing snippet NEVER swallows the next result
  const blocks = html.split(/<div[^>]*class="[^"]*\bresult\s+results_links\b[^"]*"[^>]*>/i).slice(1);
  if (blocks.length > 0) {
    for (const block of blocks) {
      if (out.length >= 20) break;
      const linkMatch = block.match(/<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
      if (!linkMatch) continue;
      const href = unwrapDdgRedirect(decodeEntities(linkMatch[1]));
      if (!href.startsWith('http') || href.includes('duckduckgo.com/y.js')) continue;
      const title = stripHtml(linkMatch[2]);
      if (!title) continue;
      const snippetMatch = block.match(/class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/(?:a|div|span)>/i);
      out.push({
        title,
        url: href,
        snippet: snippetMatch ? stripHtml(snippetMatch[1]) : '',
        provider: 'Web',
        origin: 'live',
        cluster: 'web',
      });
    }
    if (out.length > 0) return out;
  }

  // Fallback anchor extraction when markup differs slightly
  const re = /<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null && out.length < 20) {
    const href = unwrapDdgRedirect(decodeEntities(m[1]));
    if (!href.startsWith('http') || href.includes('duckduckgo.com/y.js')) continue;
    const title = stripHtml(m[2]);
    if (!title) continue;
    out.push({
      title,
      url: href,
      snippet: '',
      provider: 'Web',
      origin: 'live',
      cluster: 'web',
    });
  }
  return out;
}

async function queryDuckDuckGoInstant(query: string, lang: 'ru' | 'en'): Promise<RawCandidate[]> {
  const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=0&kl=${lang === 'ru' ? 'ru-ru' : 'wt-wt'}`;
  const data = await fetchJson<{
    Heading?: string;
    AbstractText?: string;
    AbstractURL?: string;
    RelatedTopics?: Array<{
      Text?: string;
      FirstURL?: string;
      Topics?: Array<{ Text?: string; FirstURL?: string }>;
    }>;
  }>(url);
  if (!data) return [];

  const out: RawCandidate[] = [];
  if (data.AbstractURL && data.Heading) {
    out.push({
      title: data.Heading,
      url: data.AbstractURL,
      snippet: data.AbstractText || '',
      provider: 'DuckDuckGo',
      origin: 'live',
      cluster: 'reference',
    });
  }
  for (const topic of data.RelatedTopics || []) {
    if (topic.FirstURL && topic.Text && out.length < 10) {
      out.push({
        title: truncate(topic.Text.split(' - ')[0] || topic.Text, 80),
        url: topic.FirstURL,
        snippet: topic.Text,
        provider: 'DuckDuckGo',
        origin: 'live',
        cluster: 'web',
      });
    }
    for (const sub of topic.Topics || []) {
      if (sub.FirstURL && sub.Text && out.length < 10) {
        out.push({
          title: truncate(sub.Text.split(' - ')[0] || sub.Text, 80),
          url: sub.FirstURL,
          snippet: sub.Text,
          provider: 'DuckDuckGo',
          origin: 'live',
          cluster: 'web',
        });
      }
    }
  }
  return out;
}

async function queryBraveWeb(query: string, lang: 'ru' | 'en'): Promise<RawCandidate[]> {
  const url = `https://search.brave.com/search?q=${encodeURIComponent(query)}&source=web&lang=${lang}`;
  const res = await fetchText(url, { Accept: 'text/html' });
  if (!res.ok || !res.text) return [];
  const html = res.text;
  const out: RawCandidate[] = [];
  const re = /<a[^>]*href="(https?:\/\/[^"]+)"[^>]*class="[^"]*heading-serpresult[^"]*"[^>]*>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null && out.length < 15) {
    const href = decodeEntities(m[1]);
    if (href.includes('search.brave.com')) continue;
    const title = stripHtml(m[2]);
    if (!title) continue;
    out.push({
      title,
      url: href,
      snippet: '',
      provider: 'Brave',
      origin: 'live',
      cluster: 'web',
    });
  }
  return out;
}

async function queryWikipediaWebAndCard(
  query: string,
  lang: 'ru' | 'en',
): Promise<{ candidates: RawCandidate[]; wikiCard?: WikiCard }> {
  const apiUrl = `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&srlimit=4&origin=*`;
  const data = await fetchJson<{
    query?: { search?: Array<{ title: string; snippet: string; timestamp: string }> };
  }>(apiUrl);

  const items = data?.query?.search || [];
  const candidates: RawCandidate[] = items.map((item) => ({
    title: `${item.title} — Википедия`,
    url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/\s+/g, '_'))}`,
    snippet: stripHtml(item.snippet),
    provider: 'Wikipedia',
    origin: 'live',
    cluster: 'reference',
    publishedAt: item.timestamp,
  }));

  let wikiCard: WikiCard | undefined;
  if (items.length > 0) {
    const topTitle = items[0].title;
    const summary = await fetchJson<{
      title?: string;
      extract?: string;
      thumbnail?: { source?: string };
      content_urls?: { desktop?: { page?: string } };
    }>(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topTitle.replace(/\s+/g, '_'))}`);

    if (summary?.extract && summary.extract.length > 40) {
      wikiCard = {
        title: summary.title || topTitle,
        extract: truncate(summary.extract, 420),
        url:
          summary.content_urls?.desktop?.page ||
          `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(topTitle.replace(/\s+/g, '_'))}`,
        thumbnailUrl: summary.thumbnail?.source,
      };
    }
  }

  return { candidates, wikiCard };
}

/* -------------------------------------------------------------------------- */
/*                               IMAGE SEARCH                                 */
/* -------------------------------------------------------------------------- */

const vqdCache = new Map<string, { value: string; expiresAt: number }>();

async function getDdgVqd(query: string): Promise<string | null> {
  const key = query.toLowerCase();
  const cached = vqdCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const res = await fetchText(`https://duckduckgo.com/?q=${encodeURIComponent(query)}&iax=images&ia=images`, {
    Accept: 'text/html',
  });
  if (!res.ok || !res.text) return null;
  const match =
    res.text.match(/vqd=["']([^"']+)["']/i) ||
    res.text.match(/"vqd"\s*:\s*"([^"]+)"/i) ||
    res.text.match(/vqd=([\d-]+)/i);
  const value = match?.[1] || null;
  if (value) {
    vqdCache.set(key, { value, expiresAt: Date.now() + 120_000 });
  }
  return value;
}

async function queryDdgImages(query: string, lang: 'ru' | 'en'): Promise<ImageResult[]> {
  const vqd = await getDdgVqd(query);
  if (!vqd) return [];
  const l = lang === 'ru' ? 'ru-ru' : 'wt-wt';
  const url = `https://duckduckgo.com/i.js?l=${l}&o=json&q=${encodeURIComponent(query)}&vqd=${encodeURIComponent(vqd)}&f=,,,&p=1`;
  const data = await fetchJson<{
    results?: Array<{
      title?: string;
      image?: string;
      thumbnail?: string;
      url?: string;
      width?: number;
      height?: number;
    }>;
  }>(url, { Referer: 'https://duckduckgo.com/' });

  return (data?.results || [])
    .filter((r) => r.image && r.thumbnail)
    .slice(0, 36)
    .map((r, i) => ({
      id: `img_ddg_${i}`,
      title: r.title || query,
      imageUrl: r.image!,
      thumbnailUrl: r.thumbnail!,
      sourceUrl: r.url || r.image!,
      domain: extractDomain(r.url || r.image!),
      width: r.width,
      height: r.height,
      provider: 'Web Images',
    }));
}

async function queryOpenverseImages(query: string): Promise<ImageResult[]> {
  const url = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&page_size=20`;
  const data = await fetchJson<{
    results?: Array<{
      id: string;
      title?: string;
      url?: string;
      thumbnail?: string;
      foreign_landing_url?: string;
      width?: number;
      height?: number;
    }>;
  }>(url);

  return (data?.results || [])
    .filter((r) => r.url || r.thumbnail)
    .map((r, i) => ({
      id: `img_ov_${i}_${r.id}`,
      title: r.title || query,
      imageUrl: r.url || r.thumbnail!,
      thumbnailUrl: r.thumbnail || r.url!,
      sourceUrl: r.foreign_landing_url || r.url || '',
      domain: extractDomain(r.foreign_landing_url || r.url || ''),
      width: r.width,
      height: r.height,
      provider: 'Openverse',
    }));
}

async function queryWikimediaImages(query: string): Promise<ImageResult[]> {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(query)}&gsrlimit=20&prop=imageinfo&iiprop=url|size&iiurlwidth=640&format=json&origin=*`;
  const data = await fetchJson<{
    query?: {
      pages?: Record<
        string,
        {
          pageid: number;
          title: string;
          imageinfo?: Array<{
            url?: string;
            thumburl?: string;
            descriptionurl?: string;
            width?: number;
            height?: number;
          }>;
        }
      >;
    };
  }>(url);

  const pages = Object.values(data?.query?.pages || {});
  return pages
    .filter((p) => {
      const info = p.imageinfo?.[0];
      return info?.thumburl || info?.url;
    })
    .filter((p) => !/\.(svg|pdf|tif|tiff|djvu)$/i.test(p.title))
    .map((p) => {
      const info = p.imageinfo![0];
      const thumb = info.thumburl || info.url!;
      const full = info.url || thumb;
      const src = info.descriptionurl || full;
      return {
        id: `img_wm_${p.pageid}`,
        title: p.title.replace(/^File:/i, '').replace(/\.[a-z0-9]+$/i, ''),
        imageUrl: full,
        thumbnailUrl: thumb,
        sourceUrl: src,
        domain: 'commons.wikimedia.org',
        width: info.width,
        height: info.height,
        provider: 'Wikimedia',
      };
    });
}

/* -------------------------------------------------------------------------- */
/*                               VIDEO SEARCH                                 */
/* -------------------------------------------------------------------------- */

async function queryDdgVideos(query: string, lang: 'ru' | 'en'): Promise<VideoResult[]> {
  const vqd = await getDdgVqd(query);
  if (!vqd) return [];
  const l = lang === 'ru' ? 'ru-ru' : 'wt-wt';
  const url = `https://duckduckgo.com/v.js?l=${l}&o=json&q=${encodeURIComponent(query)}&vqd=${encodeURIComponent(vqd)}&f=,,,&p=1`;
  const data = await fetchJson<{
    results?: Array<{
      title?: string;
      content?: string;
      publisher?: string;
      uploader?: string;
      duration?: string;
      published?: string;
      images?: { large?: string; medium?: string; small?: string };
      statistics?: { viewCount?: number | null };
    }>;
  }>(url, { Referer: 'https://duckduckgo.com/' });

  return (data?.results || [])
    .filter((v) => v.content && (v.images?.large || v.images?.medium || v.images?.small))
    .slice(0, 24)
    .map((v, i) => ({
      id: `vid_ddg_${i}`,
      title: v.title || query,
      url: v.content!,
      thumbnailUrl: v.images?.medium || v.images?.large || v.images?.small || '',
      channel: v.uploader || v.publisher || extractDomain(v.content!),
      duration: v.duration || undefined,
      published: v.published ? formatDateShort(v.published) : undefined,
      views: formatViews(v.statistics?.viewCount),
      domain: extractDomain(v.content!),
      provider: v.publisher || 'Video',
    }));
}

async function queryRutubeVideos(query: string): Promise<VideoResult[]> {
  const url = `https://rutube.ru/api/search/video/?query=${encodeURIComponent(query)}&page=1`;
  const data = await fetchJson<{
    results?: Array<{
      id: string;
      title?: string;
      video_url?: string;
      thumbnail_url?: string;
      duration?: number;
      hits?: number;
      publication_ts?: string;
      author?: { name?: string };
    }>;
  }>(url);

  return (data?.results || [])
    .filter((v) => v.video_url && v.thumbnail_url)
    .slice(0, 16)
    .map((v) => ({
      id: `vid_rt_${v.id}`,
      title: v.title || query,
      url: v.video_url!,
      thumbnailUrl: v.thumbnail_url!,
      channel: v.author?.name || 'RuTube',
      duration: formatDurationSec(v.duration),
      published: v.publication_ts ? formatDateShort(v.publication_ts) : undefined,
      views: formatViews(v.hits),
      domain: 'rutube.ru',
      provider: 'RuTube',
    }));
}

async function queryDailymotionVideos(query: string, lang: 'ru' | 'en'): Promise<VideoResult[]> {
  const fields = 'id,title,url,thumbnail_360_url,duration,views_total,created_time,owner.screenname';
  const url = `https://api.dailymotion.com/videos?search=${encodeURIComponent(query)}&limit=18&fields=${fields}&languages=${lang}`;
  const data = await fetchJson<{
    list?: Array<{
      id: string;
      title?: string;
      url?: string;
      thumbnail_360_url?: string;
      duration?: number;
      views_total?: number;
      created_time?: number;
      'owner.screenname'?: string;
    }>;
  }>(url);

  return (data?.list || [])
    .filter((v) => v.url && v.thumbnail_360_url)
    .map((v) => ({
      id: `vid_dm_${v.id}`,
      title: v.title || query,
      url: v.url!,
      thumbnailUrl: v.thumbnail_360_url!,
      channel: v['owner.screenname'] || 'Dailymotion',
      duration: formatDurationSec(v.duration),
      published: v.created_time ? formatDateShort(new Date(v.created_time * 1000).toISOString()) : undefined,
      views: formatViews(v.views_total),
      domain: 'dailymotion.com',
      provider: 'Dailymotion',
    }));
}

async function queryBingNewsRss(query: string, lang: 'ru' | 'en'): Promise<NewsResult[]> {
  const setLang = lang === 'ru' ? 'ru' : 'en';
  const url = `https://www.bing.com/news/search?q=${encodeURIComponent(query)}&format=rss&setlang=${setLang}`;
  const res = await fetchText(url, { Accept: 'application/rss+xml, text/xml, application/xml' });
  if (!res.ok || !res.text) return [];
  return parseNewsRss(res.text, 'news_bn', 'Bing News');
}

export function parseNewsRss(xml: string, idPrefix: string, provider: string): NewsResult[] {
  const out: NewsResult[] = [];
  if (!xml) return out;
  const itemRe = /<item>([\s\S]*?)<\/item>/gi;
  let m: RegExpExecArray | null;
  while ((m = itemRe.exec(xml)) !== null && out.length < 24) {
    const block = m[1];
    const title = extractXmlTag(block, 'title');
    const link = extractXmlTag(block, 'link');
    const pubDate = extractXmlTag(block, 'pubDate');
    const source = extractXmlTag(block, 'source') || extractXmlTag(block, 'News:Source') || extractDomain(link);
    const description = stripHtml(extractXmlTag(block, 'description'));
    if (!title || !link) continue;

    out.push({
      id: `${idPrefix}_${out.length}`,
      title: title.replace(/\s*-\s*[^-]+$/, '').trim() || title,
      url: link,
      domain: extractDomain(link),
      source,
      snippet: description && description !== title ? truncate(description, 200) : '',
      publishedAt: pubDate ? formatDateShort(pubDate) : undefined,
      provider,
    });
  }
  return out;
}

/* -------------------------------------------------------------------------- */
/*                                NEWS SEARCH                                 */
/* -------------------------------------------------------------------------- */

async function queryGoogleNewsRss(query: string, lang: 'ru' | 'en'): Promise<NewsResult[]> {
  const hl = lang === 'ru' ? 'ru' : 'en-US';
  const gl = lang === 'ru' ? 'RU' : 'US';
  const ceid = lang === 'ru' ? 'RU:ru' : 'US:en';
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=${hl}&gl=${gl}&ceid=${ceid}`;
  const res = await fetchText(url, { Accept: 'application/rss+xml, text/xml, application/xml' });
  if (!res.ok || !res.text) return [];
  return parseNewsRss(res.text, 'news_gn', 'Google News');
}

async function queryDdgNews(query: string, lang: 'ru' | 'en'): Promise<NewsResult[]> {
  const vqd = await getDdgVqd(query);
  if (!vqd) return [];
  const l = lang === 'ru' ? 'ru-ru' : 'wt-wt';
  const url = `https://duckduckgo.com/news.js?l=${l}&o=json&q=${encodeURIComponent(query)}&vqd=${encodeURIComponent(vqd)}&p=-1`;
  const data = await fetchJson<{
    results?: Array<{
      title?: string;
      url?: string;
      excerpt?: string;
      source?: string;
      date?: number;
      image?: string;
    }>;
  }>(url, { Referer: 'https://duckduckgo.com/' });

  return (data?.results || [])
    .filter((n) => n.title && n.url)
    .slice(0, 20)
    .map((n, i) => ({
      id: `news_ddg_${i}`,
      title: n.title!,
      url: n.url!,
      domain: extractDomain(n.url!),
      source: n.source || extractDomain(n.url!),
      snippet: n.excerpt || '',
      publishedAt: n.date ? formatDateShort(new Date(n.date * 1000).toISOString()) : undefined,
      thumbnailUrl: n.image || undefined,
      provider: 'Web News',
    }));
}

/* -------------------------------------------------------------------------- */
/*                              MAIN ENTRYPOINT                               */
/* -------------------------------------------------------------------------- */

export async function runAetherSearch(
  query: string,
  lens: SearchLens = 'all',
  antiSeoLevel: VantaSettings['antiSeoLevel'] = 'balanced',
): Promise<SearchResponse> {
  const startedAt = Date.now();
  const cleanQuery = query.trim();
  const lang = detectLanguage(cleanQuery);
  const providers: ProviderStatus[] = [];

  if (lens === 'images') {
    const [ddgRes, ovRes, wmRes] = await Promise.all([
      timed<ImageResult[]>('Web Images', () => queryDdgImages(cleanQuery, lang), []),
      timed<ImageResult[]>('Openverse', () => queryOpenverseImages(cleanQuery), []),
      timed<ImageResult[]>('Wikimedia', () => queryWikimediaImages(cleanQuery), []),
    ]);
    providers.push(ddgRes.status, ovRes.status, wmRes.status);

    const images = dedupeBy(
      [
        ...(Array.isArray(ddgRes.items) ? ddgRes.items : []),
        ...(Array.isArray(ovRes.items) ? ovRes.items : []),
        ...(Array.isArray(wmRes.items) ? wmRes.items : []),
      ],
      (item) => item.imageUrl,
    ).slice(0, 48);

    return {
      ...rankAndSynthesize({
        query: cleanQuery,
        lens,
        candidates: [],
        antiSeoLevel,
        providers,
        tookMs: Date.now() - startedAt,
        mode: images.length > 0 ? 'live' : 'index-fallback',
      }),
      images,
      videos: [],
      news: [],
    };
  }

  if (lens === 'videos') {
    const [ddgRes, dmRes, rtRes] = await Promise.all([
      timed<VideoResult[]>('Web Video', () => queryDdgVideos(cleanQuery, lang), []),
      timed<VideoResult[]>('Dailymotion', () => queryDailymotionVideos(cleanQuery, lang), []),
      lang === 'ru'
        ? timed<VideoResult[]>('RuTube', () => queryRutubeVideos(cleanQuery), [])
        : Promise.resolve({ items: [] as VideoResult[], status: { name: 'RuTube', status: 'empty' as const, count: 0, latencyMs: 0, origin: 'live' as const } }),
    ]);
    providers.push(ddgRes.status, dmRes.status);
    if (lang === 'ru') providers.push(rtRes.status);

    const videos = dedupeBy(
      [
        ...(Array.isArray(ddgRes.items) ? ddgRes.items : []),
        ...(Array.isArray(rtRes.items) ? rtRes.items : []),
        ...(Array.isArray(dmRes.items) ? dmRes.items : []),
      ],
      (v) => v.url,
    ).slice(0, 36);

    return {
      ...rankAndSynthesize({
        query: cleanQuery,
        lens,
        candidates: [],
        antiSeoLevel,
        providers,
        tookMs: Date.now() - startedAt,
        mode: videos.length > 0 ? 'live' : 'index-fallback',
      }),
      images: [],
      videos,
      news: [],
    };
  }

  if (lens === 'news') {
    const [gnRes, bnRes, ddgRes] = await Promise.all([
      timed<NewsResult[]>('Google News', () => queryGoogleNewsRss(cleanQuery, lang), []),
      timed<NewsResult[]>('Bing News', () => queryBingNewsRss(cleanQuery, lang), []),
      timed<NewsResult[]>('Web News', () => queryDdgNews(cleanQuery, lang), []),
    ]);
    providers.push(gnRes.status, bnRes.status, ddgRes.status);

    const news = dedupeBy(
      [
        ...(Array.isArray(ddgRes.items) ? ddgRes.items : []),
        ...(Array.isArray(gnRes.items) ? gnRes.items : []),
        ...(Array.isArray(bnRes.items) ? bnRes.items : []),
      ],
      (n) => n.url,
    ).slice(0, 32);

    return {
      ...rankAndSynthesize({
        query: cleanQuery,
        lens,
        candidates: [],
        antiSeoLevel,
        providers,
        tookMs: Date.now() - startedAt,
        mode: news.length > 0 ? 'live' : 'index-fallback',
      }),
      images: [],
      videos: [],
      news,
    };
  }

  // Default: ALL websites from the real internet!
  const [ddgHtml, ddgLite, braveRes, ddgInstant, wikiRes] = await Promise.all([
    timed<RawCandidate[]>('DuckDuckGo', () => queryDuckDuckGoWeb(cleanQuery, lang), []),
    timed<RawCandidate[]>('DDG Lite', () => queryDuckDuckGoLite(cleanQuery, lang), []),
    timed<RawCandidate[]>('Brave', () => queryBraveWeb(cleanQuery, lang), []),
    timed<RawCandidate[]>('DDG API', () => queryDuckDuckGoInstant(cleanQuery, lang), []),
    timed<{ candidates: RawCandidate[]; wikiCard?: WikiCard }>(
      'Wikipedia',
      () => queryWikipediaWebAndCard(cleanQuery, lang),
      { candidates: [] },
    ),
  ]);

  const wikiCandidates = Array.isArray(wikiRes.items?.candidates) ? wikiRes.items.candidates : [];
  const ddgHtmlItems = Array.isArray(ddgHtml.items) ? ddgHtml.items : [];
  const ddgLiteItems = Array.isArray(ddgLite.items) ? ddgLite.items : [];
  const braveItems = Array.isArray(braveRes.items) ? braveRes.items : [];
  const instantItems = Array.isArray(ddgInstant.items) ? ddgInstant.items : [];

  providers.push(
    ddgHtml.status,
    ddgLite.status,
    braveRes.status,
    ddgInstant.status,
    { ...wikiRes.status, count: wikiCandidates.length, status: wikiCandidates.length > 0 ? 'ok' : 'empty' },
  );

  // Use DDG Lite if HTML was empty
  const webCandidates = [
    ...(ddgHtmlItems.length > 0 ? ddgHtmlItems : ddgLiteItems),
    ...braveItems,
    ...instantItems,
    ...wikiCandidates,
  ];

  const ranked = rankAndSynthesize({
    query: cleanQuery,
    lens,
    candidates: webCandidates,
    antiSeoLevel,
    providers,
    tookMs: Date.now() - startedAt,
    mode: webCandidates.length > 0 ? 'live' : 'index-fallback',
  });

  return {
    ...ranked,
    images: [],
    videos: [],
    news: [],
    wikiCard: wikiRes.items?.wikiCard,
  };
}

export function getAetherSuggestions(query: string): string[] {
  const q = query.trim();
  if (!q) {
    return ['погода сегодня', 'последние новости', 'рецепты на ужин', 'youtube', 'википедия'];
  }
  return [q, `${q} картинки`, `${q} видео`, `${q} новости`, `${q} википедия`].slice(0, 5);
}

export async function fetchReaderArticle(rawUrl: string): Promise<ReaderArticle> {
  const domain = extractDomain(rawUrl);
  try {
    const res = await fetchText(rawUrl, { Accept: 'text/html' }, 6500);
    if (!res.ok || !res.text) throw new Error('Failed to load page');
    const html = res.text;
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch ? stripHtml(titleMatch[1]) : domain;
    const scriptCount = (html.match(/<script\b/gi) || []).length;
    const cleaned = html.replace(/<(script|style|noscript|svg|nav|footer|aside|header)[^>]*>[\s\S]*?<\/\1>/gi, ' ');

    const paragraphs: string[] = [];
    const pRegex = /<(p|h1|h2|h3|li)[^>]*>([\s\S]*?)<\/\1>/gi;
    let match: RegExpExecArray | null;
    while ((match = pRegex.exec(cleaned)) !== null && paragraphs.length < 40) {
      const text = stripHtml(match[2]).trim();
      if (text.length >= 28) paragraphs.push(text);
    }

    const totalWords = paragraphs.join(' ').split(/\s+/).length;
    return {
      url: rawUrl,
      domain,
      title,
      excerpt: paragraphs[0] || '',
      content:
        paragraphs.length > 0
          ? paragraphs
          : [`Страница ${domain} загружена, но её содержимое строится через JavaScript. Откройте сайт напрямую в Vanta-Aether.`],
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
      excerpt: '',
      content: [`Не удалось загрузить текст статьи с ${domain}. Нажмите «Открыть сайт», чтобы перейти напрямую.`],
      readingTimeMin: 1,
      blockedElements: 0,
      fetchedAt: Date.now(),
      live: false,
    };
  }
}

/* -------------------------------------------------------------------------- */
/*                                 HELPERS                                    */
/* -------------------------------------------------------------------------- */

async function timed<T>(
  name: string,
  fn: () => Promise<T>,
  fallback: T,
): Promise<{ items: T; status: ProviderStatus }> {
  const t0 = Date.now();
  try {
    const items = await fn();
    const count = Array.isArray(items)
      ? items.length
      : items && typeof items === 'object' && 'candidates' in items && Array.isArray((items as { candidates: unknown[] }).candidates)
        ? (items as { candidates: unknown[] }).candidates.length
        : items
          ? 1
          : 0;
    return {
      items,
      status: {
        name,
        status: count > 0 ? 'ok' : 'empty',
        count,
        latencyMs: Date.now() - t0,
        origin: 'live',
      },
    };
  } catch {
    return {
      items: fallback,
      status: {
        name,
        status: 'unavailable',
        count: 0,
        latencyMs: Date.now() - t0,
        origin: 'live',
      },
    };
  }
}

function dedupeBy<T>(items: T[], keyFn: (item: T) => string): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    const key = keyFn(item).toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

function unwrapDdgRedirect(href: string): string {
  if (href.includes('uddg=')) {
    try {
      const parsed = new URL(href.startsWith('//') ? `https:${href}` : href);
      const target = parsed.searchParams.get('uddg');
      if (target) return decodeURIComponent(target);
    } catch {
      // keep raw href
    }
  }
  if (href.startsWith('//')) return `https:${href}`;
  return href;
}

function extractXmlTag(xml: string, tag: string): string {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const m = xml.match(re);
  if (!m?.[1]) return '';
  return decodeEntities(m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')).trim();
}

function formatDurationSec(sec?: number): string | undefined {
  if (!sec || sec <= 0) return undefined;
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatViews(views?: number | null): string | undefined {
  if (!views || views <= 0) return undefined;
  if (views >= 1_000_000) return `${(views / 1_000_000).toFixed(1)}M`;
  if (views >= 1_000) return `${Math.round(views / 1_000)}K`;
  return String(views);
}

function formatDateShort(raw: string): string | undefined {
  const d = Date.parse(raw);
  if (Number.isNaN(d)) return undefined;
  return new Date(d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' });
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
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)));
}
