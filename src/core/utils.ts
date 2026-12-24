import type { SearchLens, OrbitId } from './types.ts';

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function extractDomain(rawUrl: string): string {
  if (rawUrl.startsWith('aether://')) {
    return rawUrl.split('?')[0];
  }
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '');
  } catch {
    return rawUrl;
  }
}

export function isAetherUrl(url: string): boolean {
  return url.trim().toLowerCase().startsWith('aether://');
}

export function parseAetherUrl(url: string): {
  route: 'newtab' | 'search' | 'graph' | 'shield' | 'settings';
  params: URLSearchParams;
} {
  const trimmed = url.trim();
  const withoutScheme = trimmed.replace(/^aether:\/\//i, '');
  const [rawRoute, queryString = ''] = withoutScheme.split('?');
  const routeName = rawRoute.replace(/\/+$/, '').toLowerCase();
  const params = new URLSearchParams(queryString);

  if (routeName === 'search') return { route: 'search', params };
  if (routeName === 'graph') return { route: 'graph', params };
  if (routeName === 'shield') return { route: 'shield', params };
  if (routeName === 'settings') return { route: 'settings', params };
  return { route: 'newtab', params };
}

export function buildSearchUrl(query: string, lens: SearchLens = 'all'): string {
  const params = new URLSearchParams();
  params.set('q', query.trim());
  if (lens !== 'all') params.set('lens', lens);
  return `aether://search?${params.toString()}`;
}

export function resolveOmniboxInput(rawInput: string, defaultLens: SearchLens = 'all'): {
  url: string;
  isSearch: boolean;
  query?: string;
} {
  const input = rawInput.trim();
  if (!input) {
    return { url: 'aether://newtab', isSearch: false };
  }

  // Internal commands / shortcuts
  const lower = input.toLowerCase();
  if (lower.startsWith('aether://')) {
    return { url: input, isSearch: lower.startsWith('aether://search') };
  }
  if (lower === ':graph' || lower === 'graph') {
    return { url: 'aether://graph', isSearch: false };
  }
  if (lower === ':shield' || lower === 'shield') {
    return { url: 'aether://shield', isSearch: false };
  }
  if (lower === ':settings' || lower === 'settings') {
    return { url: 'aether://settings', isSearch: false };
  }
  if (lower === ':newtab') {
    return { url: 'aether://newtab', isSearch: false };
  }

  // Explicit HTTP/HTTPS URL
  if (/^https?:\/\//i.test(input)) {
    return { url: input, isSearch: false };
  }

  // Bare domain like github.com or docs.rs/tokio
  if (!input.includes(' ') && /^[a-z0-9-]+(\.[a-z0-9-]+)+([/:?#].*)?$/i.test(input)) {
    return { url: `https://${input}`, isSearch: false };
  }

  // Localhost URL
  if (/^(localhost|127\.0\.0\.1)(:\d+)?(\/.*)?$/i.test(input)) {
    return { url: `http://${input}`, isSearch: false };
  }

  // Category bangs: !img / !images / !video / !news
  let lens: SearchLens = defaultLens;
  let query = input;
  const bangMatch = input.match(/^!(all|images|img|videos|video|news)\s+(.+)$/i);
  if (bangMatch) {
    const rawBang = bangMatch[1].toLowerCase();
    if (rawBang === 'img' || rawBang === 'images') lens = 'images';
    else if (rawBang === 'video' || rawBang === 'videos') lens = 'videos';
    else if (rawBang === 'news') lens = 'news';
    else lens = 'all';
    query = bangMatch[2].trim();
  }

  return {
    url: buildSearchUrl(query, lens),
    isSearch: true,
    query,
  };
}

export function detectLanguage(text: string): 'ru' | 'en' {
  const cyrillic = (text.match(/[а-яё]/gi) || []).length;
  const latin = (text.match(/[a-z]/gi) || []).length;
  return cyrillic > latin * 0.4 ? 'ru' : 'en';
}

export function formatRelativeTime(timestamp: number, lang: 'ru' | 'en'): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return lang === 'ru' ? 'только что' : 'just now';
  if (diffSec < 3600) {
    const m = Math.floor(diffSec / 60);
    return lang === 'ru' ? `${m} мин назад` : `${m}m ago`;
  }
  if (diffSec < 86400) {
    const h = Math.floor(diffSec / 3600);
    return lang === 'ru' ? `${h} ч назад` : `${h}h ago`;
  }
  const d = Math.floor(diffSec / 86400);
  return lang === 'ru' ? `${d} дн назад` : `${d}d ago`;
}

export function labelForUrl(url: string, lang: 'ru' | 'en'): string {
  if (isAetherUrl(url)) {
    const { route, params } = parseAetherUrl(url);
    if (route === 'search') {
      const q = params.get('q') || '';
      return q ? `${q} — Aether` : lang === 'ru' ? 'Поиск Aether' : 'Aether Search';
    }
    if (route === 'graph') return lang === 'ru' ? 'Граф орбит' : 'Orbit Graph';
    if (route === 'shield') return lang === 'ru' ? 'Щит и радар' : 'Shield Radar';
    if (route === 'settings') return lang === 'ru' ? 'Настройки' : 'Settings';
    return 'Aether Canvas';
  }
  return extractDomain(url);
}

export function safeOrbitId(value: string | undefined | null): OrbitId {
  if (value === 'work' || value === 'ghost') return value;
  return 'aether';
}

export function truncate(str: string, maxLen: number): string {
  if (!str) return '';
  if (str.length <= maxLen) return str;
  return `${str.slice(0, Math.max(0, maxLen - 1)).trimEnd()}…`;
}
