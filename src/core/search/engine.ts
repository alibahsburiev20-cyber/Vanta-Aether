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
 * Native HTTP bridge injected on Android APK (Capacitor HttpURLConnection) to bypass WebView CORS.
 */
type NativeHttpFetcher = (
  url: string,
  headers?: Record<string, string>,
) => Promise<{ ok: boolean; status: number; body: string }>;

/**
 * Real headless Chromium DOM extractor bridge:
 * - Android APK: offscreen Capacitor WebView (authentic Chrome TLS + V8 JS + cookies!)
 * - Electron Desktop: hidden BrowserWindow (authentic Chromium TLS + V8 JS + cookies!)
 */
type NativeDomExtractor = (options: {
  url: string;
  script: string;
  timeoutMs?: number;
  settleMs?: number;
  desktopUa?: boolean;
}) => Promise<{ ok: boolean; value: string }>;

let nativeHttpFetcher: NativeHttpFetcher | null = null;
let nativeDomExtractor: NativeDomExtractor | null = null;

export function setNativeHttpFetcher(fn: NativeHttpFetcher | null): void {
  nativeHttpFetcher = fn;
}

export function setNativeDomExtractor(fn: NativeDomExtractor | null): void {
  nativeDomExtractor = fn;
}

const DESKTOP_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

async function fetchText(
  url: string,
  headers: Record<string, string> = {},
  timeoutMs = 7000,
): Promise<{ ok: boolean; text: string }> {
  if (nativeHttpFetcher) {
    try {
      const res = await nativeHttpFetcher(url, {
        'Accept-Language': 'ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7',
        ...headers,
      });
      if (res && res.ok && res.body) {
        return { ok: true, text: res.body };
      }
      if (res && res.status > 0) {
        return { ok: false, text: res.body || '' };
      }
    } catch {
      // Fall through to standard fetch for CORS-enabled APIs
    }
  }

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

async function scrapeJson<T>(url: string, script: string, settleMs = 600, timeoutMs = 8000): Promise<T | null> {
  if (!nativeDomExtractor) return null;
  try {
    const res = await nativeDomExtractor({ url, script, settleMs, timeoutMs, desktopUa: true });
    if (!res?.ok || !res.value) return null;
    return JSON.parse(res.value) as T;
  } catch {
    return null;
  }
}

/* -------------------------------------------------------------------------- */
/*                         WEB SEARCH (ALL INTERNET)                          */
/* -------------------------------------------------------------------------- */

export function parseBingWebHtml(html: string): RawCandidate[] {
  const out: RawCandidate[] = [];
  if (!html) return out;
  const blocks = html.split(/<li[^>]*class="[^"]*\bb_algo\b[^"]*"[^>]*>/i).slice(1);
  for (let i = 0; i < blocks.length && out.length < 20; i++) {
    const block = blocks[i];
    const h2Link = block.match(/<h2[^>]*>[\s\S]*?<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!h2Link) continue;
    const rawHref = decodeEntities(h2Link[1]);
    const href = unwrapBingRedirect(rawHref);
    if (!href.startsWith('http') || isSearchEngineInternalUrl(href)) continue;
    const title = stripHtml(h2Link[2]);
    if (!title) continue;

    const snippetMatch =
      block.match(/<div[^>]*class="[^"]*b_caption[^"]*"[^>]*>[\s\S]*?<p[^>]*>([\s\S]*?)<\/p>/i) ||
      block.match(/<p[^>]*class="[^"]*b_lineclamp[^"]*"[^>]*>([\s\S]*?)<\/p>/i) ||
      block.match(/<div[^>]*class="[^"]*b_algoSlug[^"]*"[^>]*>([\s\S]*?)<\/div>/i);

    out.push({
      title,
      url: href,
      snippet: snippetMatch ? stripHtml(snippetMatch[1]) : '',
      provider: 'Bing',
      origin: 'live',
      cluster: 'web',
      engineRank: out.length,
      isMajorWeb: true,
    });
  }
  return out;
}

async function queryBingWeb(query: string, lang: 'ru' | 'en'): Promise<RawCandidate[]> {
  const setLang = lang === 'ru' ? 'ru' : 'en';
  const cc = lang === 'ru' ? 'RU' : 'US';
  const url = `https://www.bing.com/search?q=${encodeURIComponent(query)}&setlang=${setLang}&cc=${cc}&count=20`;
  const res = await fetchText(url, { Accept: 'text/html' });
  if (!res.ok || !res.text) return [];
  return parseBingWebHtml(res.text);
}

export function parseYahooWebHtml(html: string): RawCandidate[] {
  const out: RawCandidate[] = [];
  if (!html) return out;
  const blocks = html.split(/<div[^>]*class="[^"]*\balgo(?:-sr|\s)[^"]*"[^>]*>/i).slice(1);
  for (const block of blocks) {
    if (out.length >= 16) break;
    const linkMatch = block.match(/<a[^>]*href="(https?:\/\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!linkMatch) continue;
    const href = unwrapYahooRedirect(decodeEntities(linkMatch[1]));
    if (!href.startsWith('http') || isSearchEngineInternalUrl(href)) continue;
    const h3 = linkMatch[2].match(/<h3[^>]*>([\s\S]*?)<\/h3>/i);
    const title = stripHtml(h3 ? h3[1] : linkMatch[2]);
    if (!title || title.length < 3) continue;
    const snippetMatch = block.match(/<div[^>]*class="[^"]*compText[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
    out.push({
      title,
      url: href,
      snippet: snippetMatch ? stripHtml(snippetMatch[1]) : '',
      provider: 'Yahoo',
      origin: 'live',
      cluster: 'web',
      engineRank: out.length,
      isMajorWeb: true,
    });
  }
  return out;
}

async function queryYahooWeb(query: string, lang: 'ru' | 'en'): Promise<RawCandidate[]> {
  const host = lang === 'ru' ? 'ru.search.yahoo.com' : 'search.yahoo.com';
  const url = `https://${host}/search?p=${encodeURIComponent(query)}&n=15`;
  const res = await fetchText(url, { Accept: 'text/html' });
  if (!res.ok || !res.text) return [];
  return parseYahooWebHtml(res.text);
}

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
  while ((m = linkRe.exec(html)) !== null && links.length < 18) {
    const href = unwrapDdgRedirect(decodeEntities(m[1]));
    if (!href.startsWith('http') || isSearchEngineInternalUrl(href)) continue;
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
      provider: 'DuckDuckGo',
      origin: 'live',
      cluster: 'web',
      engineRank: idx,
      isMajorWeb: true,
    });
  });
  return out;
}

export function parseDuckDuckGoHtml(html: string): RawCandidate[] {
  const out: RawCandidate[] = [];
  if (!html) return out;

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
        provider: 'DuckDuckGo',
        origin: 'live',
        cluster: 'web',
        engineRank: out.length,
        isMajorWeb: true,
      });
    }
    if (out.length > 0) return out;
  }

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
      provider: 'DuckDuckGo',
      origin: 'live',
      cluster: 'web',
      engineRank: out.length,
      isMajorWeb: true,
    });
  }
  return out;
}

async function queryBraveWeb(query: string, lang: 'ru' | 'en'): Promise<RawCandidate[]> {
  const url = `https://search.brave.com/search?q=${encodeURIComponent(query)}&source=web&lang=${lang}`;
  const res = await fetchText(url, { Accept: 'text/html' });
  if (!res.ok || !res.text) return [];
  const html = res.text;
  const out: RawCandidate[] = [];
  const blocks = html.split(/data-type="web"/i).slice(1);
  for (const block of blocks) {
    if (out.length >= 16) break;
    const linkMatch = block.match(/<a[^>]*href="(https?:\/\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!linkMatch) continue;
    const href = decodeEntities(linkMatch[1]);
    if (href.includes('search.brave.com') || isSearchEngineInternalUrl(href)) continue;
    const title = stripHtml(linkMatch[2]);
    if (!title || title.length < 2) continue;
    const snippetMatch = block.match(/class="[^"]*(?:snippet-description|content)[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
    out.push({
      title: truncate(title, 120),
      url: href,
      snippet: snippetMatch ? truncate(stripHtml(snippetMatch[1]), 260) : '',
      provider: 'Brave',
      origin: 'live',
      cluster: 'web',
      engineRank: out.length,
      isMajorWeb: true,
    });
  }
  if (out.length > 0) return out;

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
      engineRank: out.length,
      isMajorWeb: true,
    });
  }
  return out;
}

/** Real headless Chromium DOM extraction from Google Search (all websites worldwide!) */
async function scrapeGoogleWeb(query: string, lang: 'ru' | 'en'): Promise<RawCandidate[]> {
  const url = `https://www.google.com/search?q=${encodeURIComponent(query)}&hl=${lang}&num=18&pws=0`;
  const script = `JSON.stringify((() => {
    const out = [];
    const seen = new Set();
    const heads = document.querySelectorAll('a h3');
    for (const h3 of heads) {
      if (out.length >= 20) break;
      const a = h3.closest('a');
      if (!a) continue;
      let href = a.href || '';
      try {
        const u = new URL(href);
        if ((u.hostname.includes('google.') && u.pathname === '/url')) {
          href = u.searchParams.get('q') || u.searchParams.get('url') || href;
        }
      } catch {}
      if (!href.startsWith('http') || href.includes('google.com/search') || seen.has(href)) continue;
      seen.add(href);
      const card = h3.closest('div.g, div[data-sokoban-container], div.MjjYud') || a.parentElement?.parentElement;
      const snipEl = card ? card.querySelector('div[data-sncf], div.VwiC3b, span.aCOpRe') : null;
      out.push({
        title: (h3.textContent || '').trim(),
        url: href,
        snippet: snipEl ? (snipEl.textContent || '').trim().slice(0, 280) : '',
      });
    }
    return out;
  })())`;

  const items = await scrapeJson<Array<{ title: string; url: string; snippet: string }>>(url, script, 650, 8000);
  if (!Array.isArray(items)) return [];
  return items
    .filter((it) => it.title && it.url && !isSearchEngineInternalUrl(it.url))
    .map((it, idx) => ({
      title: it.title,
      url: it.url,
      snippet: it.snippet || '',
      provider: 'Google',
      origin: 'live' as const,
      cluster: 'web' as const,
      engineRank: idx,
      isMajorWeb: true,
    }));
}

/** Real headless Chromium DOM extraction from Bing Search */
async function scrapeBingWeb(query: string, lang: 'ru' | 'en'): Promise<RawCandidate[]> {
  const url = `https://www.bing.com/search?q=${encodeURIComponent(query)}&setlang=${lang}&count=20`;
  const script = `JSON.stringify((() => {
    const out = [];
    for (const li of document.querySelectorAll('li.b_algo')) {
      if (out.length >= 20) break;
      const a = li.querySelector('h2 a');
      if (!a || !a.href) continue;
      const snip = li.querySelector('.b_caption p, p.b_lineclamp2, p.b_lineclamp3, p');
      out.push({
        title: (a.textContent || '').trim(),
        url: a.href,
        snippet: snip ? (snip.textContent || '').trim().slice(0, 280) : '',
      });
    }
    return out;
  })())`;

  const items = await scrapeJson<Array<{ title: string; url: string; snippet: string }>>(url, script, 650, 8000);
  if (!Array.isArray(items)) return [];
  return items
    .map((it, idx) => ({
      title: it.title,
      url: unwrapBingRedirect(it.url),
      snippet: it.snippet || '',
      provider: 'Bing',
      origin: 'live' as const,
      cluster: 'web' as const,
      engineRank: idx,
      isMajorWeb: true,
    }))
    .filter((it) => it.title && it.url.startsWith('http') && !isSearchEngineInternalUrl(it.url));
}

/** Real headless Chromium DOM extraction from Yandex (huge boost for Russian queries!) */
async function scrapeYandexWeb(query: string): Promise<RawCandidate[]> {
  const url = `https://ya.ru/search/?text=${encodeURIComponent(query)}`;
  const script = `JSON.stringify((() => {
    const out = [];
    const seen = new Set();
    for (const li of document.querySelectorAll('li.serp-item')) {
      if (out.length >= 18) break;
      const a = li.querySelector('a.OrganicTitle-Link, h2 a, a.Link[href^="http"]');
      if (!a || !a.href || !a.href.startsWith('http')) continue;
      if (a.href.includes('yandex.') || a.href.includes('ya.ru') || seen.has(a.href)) continue;
      seen.add(a.href);
      const titleEl = a.querySelector('.OrganicTitleContentSpan, span') || a;
      const snipEl = li.querySelector('.OrganicTextContentSpan, .TextContainer, .organic__content-wrapper');
      const title = (titleEl.textContent || '').trim();
      if (!title || title.length < 2) continue;
      out.push({
        title,
        url: a.href,
        snippet: snipEl ? (snipEl.textContent || '').trim().slice(0, 280) : '',
      });
    }
    return out;
  })())`;

  const items = await scrapeJson<Array<{ title: string; url: string; snippet: string }>>(url, script, 750, 8500);
  if (!Array.isArray(items)) return [];
  return items
    .filter((it) => it.title && it.url && !isSearchEngineInternalUrl(it.url))
    .map((it, idx) => ({
      title: it.title,
      url: it.url,
      snippet: it.snippet || '',
      provider: 'Yandex',
      origin: 'live' as const,
      cluster: 'web' as const,
      engineRank: idx,
      isMajorWeb: true,
    }));
}

async function queryWikipediaWebAndCard(
  query: string,
  lang: 'ru' | 'en',
): Promise<{ candidates: RawCandidate[]; wikiCard?: WikiCard }> {
  const apiUrl = `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&srlimit=2&origin=*`;
  const data = await fetchJson<{
    query?: { search?: Array<{ title: string; snippet: string; timestamp: string }> };
  }>(apiUrl);

  const items = data?.query?.search || [];
  // Keep max 2 Wiki links so Wikipedia supplements full-web search instead of dominating it
  const candidates: RawCandidate[] = items.slice(0, 2).map((item, idx) => ({
    title: `${item.title} — Википедия`,
    url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/\s+/g, '_'))}`,
    snippet: stripHtml(item.snippet),
    provider: 'Wikipedia',
    origin: 'live',
    cluster: 'reference',
    publishedAt: item.timestamp,
    engineRank: 4 + idx * 3,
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
/*                     IMAGE SEARCH (EVERYWHERE ON WEB)                       */
/* -------------------------------------------------------------------------- */

/** Parses Bing Images HTML containing <a class="iusc" m='{...}'> full-res image JSON from ANY website */
export function parseBingImagesHtml(html: string): ImageResult[] {
  const out: ImageResult[] = [];
  if (!html) return out;

  const re = /class="[^"]*\biusc\b[^"]*"[^>]*\bm=(?:"([^"]+)"|'([^']+)')/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null && out.length < 48) {
    try {
      const rawJson = decodeEntities(m[1] || m[2] || '');
      const obj = JSON.parse(rawJson) as {
        murl?: string;
        turl?: string;
        purl?: string;
        t?: string;
        desc?: string;
      };
      if (!obj.murl || !obj.murl.startsWith('http')) continue;
      const thumb = obj.turl && obj.turl.startsWith('http') ? obj.turl : obj.murl;
      const source = obj.purl && obj.purl.startsWith('http') ? obj.purl : obj.murl;
      out.push({
        id: `img_bing_${out.length}`,
        title: (obj.t || obj.desc || extractDomain(source)).replace(/[\uE000-\uF8FF]/g, '').trim(),
        imageUrl: obj.murl,
        thumbnailUrl: thumb,
        sourceUrl: source,
        domain: extractDomain(source),
        provider: 'Bing Images',
      });
    } catch {
      // skip malformed card
    }
  }
  return out;
}

async function queryBingImages(query: string, lang: 'ru' | 'en'): Promise<ImageResult[]> {
  const setLang = lang === 'ru' ? 'ru' : 'en';
  const url = `https://www.bing.com/images/search?q=${encodeURIComponent(query)}&form=HDRSC2&first=1&setlang=${setLang}`;
  const res = await fetchText(url, { Accept: 'text/html' });
  if (!res.ok || !res.text) return [];
  return parseBingImagesHtml(res.text);
}

/** Real headless Chromium extraction from Bing Images (ALL sites: Pinterest, shops, news, wallpapers, blogs!) */
async function scrapeBingImages(query: string, lang: 'ru' | 'en'): Promise<ImageResult[]> {
  const url = `https://www.bing.com/images/search?q=${encodeURIComponent(query)}&setlang=${lang}&first=1`;
  const script = `JSON.stringify((() => {
    const out = [];
    for (const a of document.querySelectorAll('a.iusc')) {
      if (out.length >= 48) break;
      try {
        const m = JSON.parse(a.getAttribute('m') || '{}');
        if (!m.murl || !m.murl.startsWith('http')) continue;
        out.push({
          title: (m.t || m.desc || '').replace(/[\\uE000-\\uF8FF]/g, '').trim(),
          imageUrl: m.murl,
          thumbnailUrl: m.turl || m.murl,
          sourceUrl: m.purl || m.murl,
        });
      } catch {}
    }
    return out;
  })())`;

  const items = await scrapeJson<Array<{ title: string; imageUrl: string; thumbnailUrl: string; sourceUrl: string }>>(
    url,
    script,
    800,
    8500,
  );
  if (!Array.isArray(items)) return [];
  return items.map((it, i) => ({
    id: `img_bs_${i}`,
    title: it.title || query,
    imageUrl: it.imageUrl,
    thumbnailUrl: it.thumbnailUrl || it.imageUrl,
    sourceUrl: it.sourceUrl || it.imageUrl,
    domain: extractDomain(it.sourceUrl || it.imageUrl),
    provider: 'Bing Images',
  }));
}

/** Real headless Chromium extraction from Google Images (inline AF_initDataCallback URLs!) */
async function scrapeGoogleImages(query: string, lang: 'ru' | 'en'): Promise<ImageResult[]> {
  const url = `https://www.google.com/search?q=${encodeURIComponent(query)}&udm=2&hl=${lang}`;
  const script = `JSON.stringify((() => {
    const out = [];
    const seen = new Set();
    const html = document.documentElement ? document.documentElement.innerHTML : '';
    const re = /\\["(https?:\\/\\/[^"\\s]+?\\.(?:jpg|jpeg|png|webp)(?:\\?[^"\\s]*)?)",\\s*(\\d{2,5}),\\s*(\\d{2,5})\\]/gi;
    let m;
    while ((m = re.exec(html)) !== null && out.length < 44) {
      let src = m[1].replace(/\\\\u003d/g, '=').replace(/\\\\u0026/g, '&').replace(/\\\\\\//g, '/');
      if (src.includes('gstatic.com') || src.includes('google.com') || src.includes('googleusercontent.com') || seen.has(src)) continue;
      const h = Number(m[2]), w = Number(m[3]);
      if (w < 160 || h < 120) continue;
      seen.add(src);
      out.push({ imageUrl: src, thumbnailUrl: src, sourceUrl: src, width: w, height: h });
    }
    return out;
  })())`;

  const items = await scrapeJson<
    Array<{ imageUrl: string; thumbnailUrl: string; sourceUrl: string; width?: number; height?: number }>
  >(url, script, 900, 9000);
  if (!Array.isArray(items)) return [];
  return items.map((it, i) => ({
    id: `img_gi_${i}`,
    title: `${query} · ${extractDomain(it.sourceUrl)}`,
    imageUrl: it.imageUrl,
    thumbnailUrl: it.thumbnailUrl,
    sourceUrl: it.sourceUrl,
    domain: extractDomain(it.sourceUrl),
    width: it.width,
    height: it.height,
    provider: 'Google Images',
  }));
}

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
      provider: 'DuckDuckGo Images',
    }));
}

async function queryOpenverseImages(query: string): Promise<ImageResult[]> {
  const url = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&page_size=16`;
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
  const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(query)}&gsrlimit=12&prop=imageinfo&iiprop=url|size&iiurlwidth=640&format=json&origin=*`;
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
/*                     VIDEO SEARCH (YOUTUBE, VK, WEB...)                     */
/* -------------------------------------------------------------------------- */

/** Brace-balanced JSON extractor for YouTube ytInitialData inside HTML */
function extractJsonObjectAfter(source: string, marker: string): unknown | null {
  const idx = source.indexOf(marker);
  if (idx === -1) return null;
  const start = source.indexOf('{', idx + marker.length);
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < source.length; i++) {
    const ch = source[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
    } else {
      if (ch === '"') {
        inString = true;
      } else if (ch === '{') {
        depth++;
      } else if (ch === '}') {
        depth--;
        if (depth === 0) {
          try {
            return JSON.parse(source.slice(start, i + 1));
          } catch {
            return null;
          }
        }
      }
    }
  }
  return null;
}

export function parseYouTubeInitialData(html: string): VideoResult[] {
  const out: VideoResult[] = [];
  if (!html) return out;

  const data =
    extractJsonObjectAfter(html, 'var ytInitialData =') ||
    extractJsonObjectAfter(html, 'window["ytInitialData"] =') ||
    extractJsonObjectAfter(html, 'ytInitialData =');
  if (!data) return out;

  const seen = new Set<string>();
  const walk = (node: unknown, depth: number): void => {
    if (!node || typeof node !== 'object' || depth > 14 || out.length >= 24) return;
    if (Array.isArray(node)) {
      for (const child of node) {
        walk(child, depth + 1);
        if (out.length >= 24) return;
      }
      return;
    }

    const rec = node as Record<string, unknown>;
    if (rec.videoRenderer && typeof rec.videoRenderer === 'object') {
      const vr = rec.videoRenderer as {
        videoId?: string;
        title?: { runs?: Array<{ text?: string }>; simpleText?: string };
        ownerText?: { runs?: Array<{ text?: string }> };
        longBylineText?: { runs?: Array<{ text?: string }> };
        lengthText?: { simpleText?: string };
        shortViewCountText?: { simpleText?: string };
        publishedTimeText?: { simpleText?: string };
        thumbnail?: { thumbnails?: Array<{ url?: string }> };
      };
      const id = vr.videoId;
      const title = vr.title?.runs?.map((r) => r.text || '').join('').trim() || vr.title?.simpleText || '';
      if (id && title && !seen.has(id)) {
        seen.add(id);
        const thumbs = vr.thumbnail?.thumbnails || [];
        const thumbUrl = thumbs[thumbs.length - 1]?.url || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
        out.push({
          id: `vid_yt_${id}`,
          title,
          url: `https://www.youtube.com/watch?v=${id}`,
          thumbnailUrl: thumbUrl.startsWith('//') ? `https:${thumbUrl}` : thumbUrl,
          channel: vr.ownerText?.runs?.[0]?.text || vr.longBylineText?.runs?.[0]?.text || 'YouTube',
          duration: vr.lengthText?.simpleText,
          published: vr.publishedTimeText?.simpleText,
          views: vr.shortViewCountText?.simpleText,
          domain: 'youtube.com',
          provider: 'YouTube',
        });
      }
    }

    for (const val of Object.values(rec)) {
      walk(val, depth + 1);
      if (out.length >= 24) return;
    }
  };

  walk(data, 0);
  return out;
}

async function queryYouTubeVideos(query: string, lang: 'ru' | 'en'): Promise<VideoResult[]> {
  const hl = lang === 'ru' ? 'ru' : 'en';
  const gl = lang === 'ru' ? 'RU' : 'US';
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&hl=${hl}&gl=${gl}`;
  const res = await fetchText(url, { Accept: 'text/html' });
  if (!res.ok || !res.text) return [];
  return parseYouTubeInitialData(res.text);
}

/** Real headless Chromium extraction from YouTube search results */
async function scrapeYouTubeVideos(query: string, lang: 'ru' | 'en'): Promise<VideoResult[]> {
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&hl=${lang}`;
  const script = `JSON.stringify((() => {
    const out = [];
    const seen = new Set();
    for (const el of document.querySelectorAll('ytd-video-renderer')) {
      if (out.length >= 24) break;
      const a = el.querySelector('a#video-title');
      if (!a || !a.href) continue;
      const m = a.href.match(/[?&]v=([A-Za-z0-9_-]{6,})/);
      const vid = m ? m[1] : '';
      if (!vid || seen.has(vid)) continue;
      seen.add(vid);
      const ch = el.querySelector('ytd-channel-name a, #channel-name a');
      const dur = el.querySelector('span.ytd-thumbnail-overlay-time-status-renderer, badge-shape .badge-shape-wiz__text');
      const metas = el.querySelectorAll('#metadata-line span');
      out.push({
        id: 'vid_yt_' + vid,
        title: (a.textContent || '').trim(),
        url: 'https://www.youtube.com/watch?v=' + vid,
        thumbnailUrl: 'https://i.ytimg.com/vi/' + vid + '/hqdefault.jpg',
        channel: ch ? (ch.textContent || '').trim() : 'YouTube',
        duration: dur ? (dur.textContent || '').trim() : undefined,
        views: metas[0] ? (metas[0].textContent || '').trim() : undefined,
        published: metas[1] ? (metas[1].textContent || '').trim() : undefined,
      });
    }
    return out;
  })())`;

  const items = await scrapeJson<
    Array<{
      id: string;
      title: string;
      url: string;
      thumbnailUrl: string;
      channel: string;
      duration?: string;
      views?: string;
      published?: string;
    }>
  >(url, script, 1200, 9500);
  if (!Array.isArray(items)) return [];
  return items
    .filter((it) => it.title && it.url)
    .map((it) => ({
      ...it,
      domain: 'youtube.com',
      provider: 'YouTube',
    }));
}

/** Parses Bing Videos HTML (vrhm JSON cards across YouTube, VK Video, RuTube, Vimeo, Dailymotion, TikTok!) */
export function parseBingVideosHtml(html: string): VideoResult[] {
  const out: VideoResult[] = [];
  if (!html) return out;
  const seen = new Set<string>();
  const re = /vrhm="([^"]+)"/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null && out.length < 28) {
    try {
      const obj = JSON.parse(decodeEntities(m[1])) as {
        murl?: string;
        ourl?: string;
        pgurl?: string;
        t?: string;
        du?: string;
        tu?: string;
        thumb?: string;
        vs?: string;
        pub?: string;
      };
      const videoUrl = obj.murl || obj.ourl || obj.pgurl || '';
      if (!videoUrl.startsWith('http') || seen.has(videoUrl)) continue;
      const thumb = obj.tu || obj.thumb || '';
      if (!thumb) continue;
      seen.add(videoUrl);
      out.push({
        id: `vid_bv_${out.length}`,
        title: (obj.t || extractDomain(videoUrl)).trim(),
        url: videoUrl,
        thumbnailUrl: thumb.startsWith('//') ? `https:${thumb}` : thumb,
        channel: obj.pub || extractDomain(videoUrl),
        duration: obj.du || undefined,
        views: obj.vs || undefined,
        domain: extractDomain(videoUrl),
        provider: obj.pub || 'Web Video',
      });
    } catch {
      // skip malformed video card
    }
  }
  return out;
}

async function queryBingVideos(query: string, lang: 'ru' | 'en'): Promise<VideoResult[]> {
  const url = `https://www.bing.com/videos/search?q=${encodeURIComponent(query)}&setlang=${lang}`;
  const res = await fetchText(url, { Accept: 'text/html' });
  if (!res.ok || !res.text) return [];
  return parseBingVideosHtml(res.text);
}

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
  const url = `https://api.dailymotion.com/videos?search=${encodeURIComponent(query)}&limit=12&fields=${fields}&languages=${lang}`;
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

/* -------------------------------------------------------------------------- */
/*                                NEWS SEARCH                                 */
/* -------------------------------------------------------------------------- */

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

async function queryGoogleNewsRss(query: string, lang: 'ru' | 'en'): Promise<NewsResult[]> {
  const hl = lang === 'ru' ? 'ru' : 'en-US';
  const gl = lang === 'ru' ? 'RU' : 'US';
  const ceid = lang === 'ru' ? 'RU:ru' : 'US:en';
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=${hl}&gl=${gl}&ceid=${ceid}`;
  const res = await fetchText(url, { Accept: 'application/rss+xml, text/xml, application/xml' });
  if (!res.ok || !res.text) return [];
  return parseNewsRss(res.text, 'news_gn', 'Google News');
}

async function queryBingNewsRss(query: string, lang: 'ru' | 'en'): Promise<NewsResult[]> {
  const setLang = lang === 'ru' ? 'ru' : 'en';
  const url = `https://www.bing.com/news/search?q=${encodeURIComponent(query)}&format=rss&setlang=${setLang}`;
  const res = await fetchText(url, { Accept: 'application/rss+xml, text/xml, application/xml' });
  if (!res.ok || !res.text) return [];
  return parseNewsRss(res.text, 'news_bn', 'Bing News');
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
      provider: 'DuckDuckGo News',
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

  /* ------------------------------ IMAGES ------------------------------ */
  if (lens === 'images') {
    const [bingRes, ddgRes] = await Promise.all([
      timed<ImageResult[]>('Bing Images', () => queryBingImages(cleanQuery, lang), []),
      timed<ImageResult[]>('DuckDuckGo Images', () => queryDdgImages(cleanQuery, lang), []),
    ]);
    providers.push(bingRes.status, ddgRes.status);

    let webImages = dedupeBy(
      [
        ...(Array.isArray(bingRes.items) ? bingRes.items : []),
        ...(Array.isArray(ddgRes.items) ? ddgRes.items : []),
      ],
      (item) => item.imageUrl,
    );

    // If HTTP was blocked or returned few images, pull LIVE photos via REAL Chromium WebView/BrowserWindow!
    if (nativeDomExtractor && webImages.length < 14) {
      const bingScrape = await timed<ImageResult[]>(
        'Bing Images DOM',
        () => scrapeBingImages(cleanQuery, lang),
        [],
      );
      providers.push(bingScrape.status);
      webImages = dedupeBy([...webImages, ...(Array.isArray(bingScrape.items) ? bingScrape.items : [])], (i) => i.imageUrl);

      if (webImages.length < 14) {
        const googleScrape = await timed<ImageResult[]>(
          'Google Images',
          () => scrapeGoogleImages(cleanQuery, lang),
          [],
        );
        providers.push(googleScrape.status);
        webImages = dedupeBy(
          [...webImages, ...(Array.isArray(googleScrape.items) ? googleScrape.items : [])],
          (i) => i.imageUrl,
        );
      }
    }

    // Openverse & Wikimedia are strictly supplemental when real web image engines return fewer than 16 photos
    if (webImages.length < 16) {
      const [ovRes, wmRes] = await Promise.all([
        timed<ImageResult[]>('Openverse', () => queryOpenverseImages(cleanQuery), []),
        timed<ImageResult[]>('Wikimedia', () => queryWikimediaImages(cleanQuery), []),
      ]);
      providers.push(ovRes.status, wmRes.status);
      webImages = dedupeBy(
        [
          ...webImages,
          ...(Array.isArray(ovRes.items) ? ovRes.items : []),
          ...(Array.isArray(wmRes.items) ? wmRes.items : []),
        ],
        (i) => i.imageUrl,
      );
    }

    const images = webImages.slice(0, 60);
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

  /* ------------------------------ VIDEOS ------------------------------ */
  if (lens === 'videos') {
    const [ytRes, bingRes, ddgRes, rtRes] = await Promise.all([
      timed<VideoResult[]>('YouTube', () => queryYouTubeVideos(cleanQuery, lang), []),
      timed<VideoResult[]>('Bing Videos', () => queryBingVideos(cleanQuery, lang), []),
      timed<VideoResult[]>('DuckDuckGo Videos', () => queryDdgVideos(cleanQuery, lang), []),
      lang === 'ru'
        ? timed<VideoResult[]>('RuTube', () => queryRutubeVideos(cleanQuery), [])
        : Promise.resolve({
            items: [] as VideoResult[],
            status: { name: 'RuTube', status: 'empty' as const, count: 0, latencyMs: 0, origin: 'live' as const },
          }),
    ]);
    providers.push(ytRes.status, bingRes.status, ddgRes.status);
    if (lang === 'ru') providers.push(rtRes.status);

    let videos = dedupeBy(
      [
        ...(Array.isArray(ytRes.items) ? ytRes.items : []),
        ...(Array.isArray(bingRes.items) ? bingRes.items : []),
        ...(Array.isArray(ddgRes.items) ? ddgRes.items : []),
        ...(Array.isArray(rtRes.items) ? rtRes.items : []),
      ],
      (v) => v.url,
    );

    // If HTTP yielded few real YouTube/web videos, pull live videos via REAL Chromium!
    if (nativeDomExtractor && videos.length < 8) {
      const ytScrape = await timed<VideoResult[]>(
        'YouTube DOM',
        () => scrapeYouTubeVideos(cleanQuery, lang),
        [],
      );
      providers.push(ytScrape.status);
      videos = dedupeBy([...videos, ...(Array.isArray(ytScrape.items) ? ytScrape.items : [])], (v) => v.url);
    }

    // Dailymotion strictly supplemental if web video engines returned fewer than 8 videos
    if (videos.length < 8) {
      const dmRes = await timed<VideoResult[]>('Dailymotion', () => queryDailymotionVideos(cleanQuery, lang), []);
      providers.push(dmRes.status);
      videos = dedupeBy([...videos, ...(Array.isArray(dmRes.items) ? dmRes.items : [])], (v) => v.url);
    }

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
      videos: videos.slice(0, 40),
      news: [],
    };
  }

  /* ------------------------------- NEWS ------------------------------- */
  if (lens === 'news') {
    const [gnRes, bnRes, ddgRes] = await Promise.all([
      timed<NewsResult[]>('Google News', () => queryGoogleNewsRss(cleanQuery, lang), []),
      timed<NewsResult[]>('Bing News', () => queryBingNewsRss(cleanQuery, lang), []),
      timed<NewsResult[]>('DuckDuckGo News', () => queryDdgNews(cleanQuery, lang), []),
    ]);
    providers.push(gnRes.status, bnRes.status, ddgRes.status);

    const news = dedupeBy(
      [
        ...(Array.isArray(ddgRes.items) ? ddgRes.items : []),
        ...(Array.isArray(gnRes.items) ? gnRes.items : []),
        ...(Array.isArray(bnRes.items) ? bnRes.items : []),
      ],
      (n) => n.url,
    ).slice(0, 36);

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

  /* -------------------------- ALL WEB SEARCH -------------------------- */
  const [bingRes, ddgHtml, ddgLite, yahooRes, braveRes, wikiRes] = await Promise.all([
    timed<RawCandidate[]>('Bing', () => queryBingWeb(cleanQuery, lang), []),
    timed<RawCandidate[]>('DuckDuckGo', () => queryDuckDuckGoWeb(cleanQuery, lang), []),
    timed<RawCandidate[]>('DDG Lite', () => queryDuckDuckGoLite(cleanQuery, lang), []),
    timed<RawCandidate[]>('Yahoo', () => queryYahooWeb(cleanQuery, lang), []),
    timed<RawCandidate[]>('Brave', () => queryBraveWeb(cleanQuery, lang), []),
    timed<{ candidates: RawCandidate[]; wikiCard?: WikiCard }>(
      'Wikipedia',
      () => queryWikipediaWebAndCard(cleanQuery, lang),
      { candidates: [] },
    ),
  ]);

  const wikiCandidates = Array.isArray(wikiRes.items?.candidates) ? wikiRes.items.candidates : [];
  const bingItems = Array.isArray(bingRes.items) ? bingRes.items : [];
  const ddgHtmlItems = Array.isArray(ddgHtml.items) ? ddgHtml.items : [];
  const ddgLiteItems = Array.isArray(ddgLite.items) ? ddgLite.items : [];
  const yahooItems = Array.isArray(yahooRes.items) ? yahooRes.items : [];
  const braveItems = Array.isArray(braveRes.items) ? braveRes.items : [];

  providers.push(
    bingRes.status,
    ddgHtml.status,
    yahooRes.status,
    braveRes.status,
    { ...wikiRes.status, count: wikiCandidates.length, status: wikiCandidates.length > 0 ? 'ok' : 'empty' },
  );

  let nonWikiWeb: RawCandidate[] = [
    ...bingItems,
    ...(ddgHtmlItems.length > 0 ? ddgHtmlItems : ddgLiteItems),
    ...yahooItems,
    ...braveItems,
  ];

  // If HTTP engines were bot-challenged or returned fewer than 6 real sites,
  // fire REAL HEADLESS CHROMIUM against Bing, Google, and (for RU) Yandex!
  if (nativeDomExtractor && nonWikiWeb.length < 6) {
    const bingScrape = await timed<RawCandidate[]>(
      'Bing DOM',
      () => scrapeBingWeb(cleanQuery, lang),
      [],
    );
    providers.push(bingScrape.status);
    nonWikiWeb = [...nonWikiWeb, ...(Array.isArray(bingScrape.items) ? bingScrape.items : [])];

    if (nonWikiWeb.length < 6) {
      const googleScrape = await timed<RawCandidate[]>(
        'Google DOM',
        () => scrapeGoogleWeb(cleanQuery, lang),
        [],
      );
      providers.push(googleScrape.status);
      nonWikiWeb = [...nonWikiWeb, ...(Array.isArray(googleScrape.items) ? googleScrape.items : [])];
    }

    if (lang === 'ru' && nonWikiWeb.length < 6) {
      const yandexScrape = await timed<RawCandidate[]>(
        'Yandex DOM',
        () => scrapeYandexWeb(cleanQuery),
        [],
      );
      providers.push(yandexScrape.status);
      nonWikiWeb = [...nonWikiWeb, ...(Array.isArray(yandexScrape.items) ? yandexScrape.items : [])];
    }
  }

  const webCandidates = [...nonWikiWeb, ...wikiCandidates];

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
      : items &&
          typeof items === 'object' &&
          'candidates' in items &&
          Array.isArray((items as { candidates: unknown[] }).candidates)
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

function isSearchEngineInternalUrl(href: string): boolean {
  try {
    const host = new URL(href).hostname.toLowerCase();
    return (
      host === 'www.bing.com' ||
      host === 'bing.com' ||
      host === 'go.microsoft.com' ||
      host === 'duckduckgo.com' ||
      host.endsWith('.yahoo.com') ||
      host === 'search.brave.com'
    );
  } catch {
    return true;
  }
}

/** Decodes Bing tracking redirect URLs (?u=a1<base64url>) into clean direct target URLs */
export function unwrapBingRedirect(href: string): string {
  if (!href.includes('bing.com/ck/a')) return href;
  try {
    const parsed = new URL(href);
    const u = parsed.searchParams.get('u');
    if (!u || !u.startsWith('a1')) return href;
    const b64 = u.slice(2).replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const decoded = new TextDecoder().decode(bytes);
    if (/^https?:\/\//i.test(decoded)) return decoded;
  } catch {
    // keep raw href
  }
  return href;
}

function unwrapYahooRedirect(href: string): string {
  const m = href.match(/\/RU=([^/]+)\//i);
  if (m?.[1]) {
    try {
      const target = decodeURIComponent(m[1]);
      if (/^https?:\/\//i.test(target)) return target;
    } catch {
      // keep raw
    }
  }
  return href;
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
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)));
}
