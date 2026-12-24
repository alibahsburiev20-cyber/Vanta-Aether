import type { OrbitId, OrbitProfile, ShieldSettings, TrackerCategory } from './types.ts';

export const ORBITS: Record<OrbitId, OrbitProfile> = {
  aether: {
    id: 'aether',
    name: 'Aether',
    color: '#6ce5ff',
    glow: 'rgba(108, 229, 255, 0.28)',
    partition: 'persist:orbit-aether',
    ephemeral: false,
    description: {
      ru: 'Основной тихий контур с чистой выдачей и щитом трекеров',
      en: 'Primary serene orbit with anti-SEO search and active tracker shield',
    },
  },
  work: {
    id: 'work',
    name: 'Work',
    color: '#f5c16c',
    glow: 'rgba(245, 197, 108, 0.26)',
    partition: 'persist:orbit-work',
    ephemeral: false,
    description: {
      ru: 'Изолированные куки и сессии для рабочих аккаунтов и проектов',
      en: 'Isolated cookies and storage for work accounts and projects',
    },
  },
  ghost: {
    id: 'ghost',
    name: 'Ghost',
    color: '#c084fc',
    glow: 'rgba(192, 132, 252, 0.28)',
    partition: 'ghost-ephemeral',
    ephemeral: true,
    description: {
      ru: 'Чисто в оперативке: ноль истории, мгновенное испарение следов',
      en: 'Pure RAM session: zero disk history, instant one-click vaporize',
    },
  },
};

export interface TrackerRule {
  pattern: string;
  category: TrackerCategory;
}

export const TRACKER_RULES: TrackerRule[] = [
  // Analytics
  { pattern: 'google-analytics.com', category: 'analytics' },
  { pattern: 'googletagmanager.com', category: 'analytics' },
  { pattern: 'mc.yandex.ru', category: 'analytics' },
  { pattern: 'metrika.yandex.ru', category: 'analytics' },
  { pattern: 'top-fwz1.mail.ru', category: 'analytics' },
  { pattern: 'counter.yadro.ru', category: 'analytics' },
  { pattern: 'analytics.tiktok.com', category: 'analytics' },
  { pattern: 'hotjar.com', category: 'analytics' },
  { pattern: 'mixpanel.com', category: 'analytics' },
  { pattern: 'segment.io', category: 'analytics' },
  { pattern: 'segment.com', category: 'analytics' },
  { pattern: 'amplitude.com', category: 'analytics' },
  { pattern: 'heap.io', category: 'analytics' },
  { pattern: 'heapanalytics.com', category: 'analytics' },
  { pattern: 'clarity.ms', category: 'analytics' },
  { pattern: 'matomo.cloud', category: 'analytics' },
  { pattern: 'fullstory.com', category: 'analytics' },
  { pattern: 'mouseflow.com', category: 'analytics' },
  { pattern: 'crazyegg.com', category: 'analytics' },
  { pattern: 'chartbeat.com', category: 'analytics' },
  { pattern: 'scorecardresearch.com', category: 'analytics' },
  { pattern: 'quantserve.com', category: 'analytics' },
  { pattern: 'statcounter.com', category: 'analytics' },
  { pattern: 'omtrdc.net', category: 'analytics' },
  { pattern: 'demdex.net', category: 'analytics' },

  // Ads
  { pattern: 'doubleclick.net', category: 'ads' },
  { pattern: 'googlesyndication.com', category: 'ads' },
  { pattern: 'googleadservices.com', category: 'ads' },
  { pattern: 'adservice.google.com', category: 'ads' },
  { pattern: 'pagead2.googlesyndication.com', category: 'ads' },
  { pattern: 'an.yandex.ru', category: 'ads' },
  { pattern: 'ads.yandex.ru', category: 'ads' },
  { pattern: 'yandexadexchange.net', category: 'ads' },
  { pattern: 'adfox.ru', category: 'ads' },
  { pattern: 'target.my.com', category: 'ads' },
  { pattern: 'ad.mail.ru', category: 'ads' },
  { pattern: 'criteo.com', category: 'ads' },
  { pattern: 'criteo.net', category: 'ads' },
  { pattern: 'taboola.com', category: 'ads' },
  { pattern: 'outbrain.com', category: 'ads' },
  { pattern: 'pubmatic.com', category: 'ads' },
  { pattern: 'rubiconproject.com', category: 'ads' },
  { pattern: 'openx.net', category: 'ads' },
  { pattern: 'adnxs.com', category: 'ads' },
  { pattern: 'casalemedia.com', category: 'ads' },
  { pattern: 'advertising.com', category: 'ads' },
  { pattern: 'amazon-adsystem.com', category: 'ads' },
  { pattern: 'media.net', category: 'ads' },
  { pattern: 'propellerads.com', category: 'ads' },
  { pattern: 'mgid.com', category: 'ads' },
  { pattern: 'popads.net', category: 'ads' },

  // Fingerprinting
  { pattern: 'fpjs.io', category: 'fingerprint' },
  { pattern: 'fingerprintjs.com', category: 'fingerprint' },
  { pattern: 'iovation.com', category: 'fingerprint' },
  { pattern: 'threatmetrix.com', category: 'fingerprint' },
  { pattern: 'bluekai.com', category: 'fingerprint' },
  { pattern: 'krxd.net', category: 'fingerprint' },
  { pattern: 'tapad.com', category: 'fingerprint' },
  { pattern: 'crwdcntrl.net', category: 'fingerprint' },
  { pattern: 'agkn.com', category: 'fingerprint' },
  { pattern: 'rlcdn.com', category: 'fingerprint' },

  // Telemetry
  { pattern: 'browser-intake-datadoghq.com', category: 'telemetry' },
  { pattern: 'sentry.io', category: 'telemetry' },
  { pattern: 'bugsnag.com', category: 'telemetry' },
  { pattern: 'nr-data.net', category: 'telemetry' },
  { pattern: 'newrelic.com', category: 'telemetry' },
  { pattern: 'telemetry.mozilla.org', category: 'telemetry' },
  { pattern: 'events.data.microsoft.com', category: 'telemetry' },
  { pattern: 'vortex.data.microsoft.com', category: 'telemetry' },
  { pattern: 'logrocket.io', category: 'telemetry' },
  { pattern: 'rollbar.com', category: 'telemetry' },

  // Social trackers
  { pattern: 'connect.facebook.net', category: 'social' },
  { pattern: 'pixel.facebook.com', category: 'social' },
  { pattern: 'analytics.twitter.com', category: 'social' },
  { pattern: 'ads-twitter.com', category: 'social' },
  { pattern: 't.co/i/adsct', category: 'social' },
  { pattern: 'snap.licdn.com', category: 'social' },
  { pattern: 'px.ads.linkedin.com', category: 'social' },
  { pattern: 'vk.com/rtrg', category: 'social' },
  { pattern: 'ct.pinterest.com', category: 'social' },
  { pattern: 'bat.bing.com', category: 'social' },
];

export const TRACKING_QUERY_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_id',
  'fbclid',
  'gclid',
  'gclsrc',
  'dclid',
  'yclid',
  'ymclid',
  'ysclid',
  'msclkid',
  'twclid',
  'mc_cid',
  'mc_eid',
  'igshid',
  'si',
  'ref_src',
  'ref_url',
  'spm',
  '_openstat',
  'from',
  'feature',
]);

export const SEO_SPAM_DOMAINS = [
  'pinterest.com',
  'pinterest.ru',
  'w3schools.com',
  'geeksforgeeks.org',
  'quora.com',
  'medium.com/@seo',
  'softonic.com',
  'cnet.com/tech/services-and-software',
  'cyberleninka.ru/article/n/seo',
  'buzzfeed.com',
  'wikihow.com',
  'answers.com',
  'ehow.com',
  'ask.com',
];

export const TRUSTED_DOMAINS: Record<string, number> = {
  'github.com': 96,
  'developer.mozilla.org': 98,
  'wikipedia.org': 92,
  'ru.wikipedia.org': 92,
  'en.wikipedia.org': 93,
  'arxiv.org': 97,
  'openalex.org': 95,
  'nature.com': 97,
  'science.org': 97,
  'ieee.org': 96,
  'acm.org': 95,
  'rfc-editor.org': 98,
  'w3.org': 96,
  'rust-lang.org': 96,
  'doc.rust-lang.org': 97,
  'python.org': 95,
  'docs.python.org': 97,
  'nodejs.org': 95,
  'react.dev': 96,
  'electronjs.org': 96,
  'chromium.org': 96,
  'developer.chrome.com': 95,
  'typescriptlang.org': 96,
  'vitejs.dev': 95,
  'news.ycombinator.com': 88,
  'habr.com': 86,
  'stackoverflow.com': 90,
  'eff.org': 96,
  'privacyguides.org': 94,
  'torproject.org': 94,
  'archive.org': 95,
  'mit.edu': 97,
  'stanford.edu': 97,
};

export function matchTracker(rawUrl: string): { matched: boolean; category?: TrackerCategory; domain: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { matched: false, domain: '' };
  }

  const host = parsed.hostname.toLowerCase();
  const full = `${host}${parsed.pathname.toLowerCase()}`;

  for (const rule of TRACKER_RULES) {
    if (rule.pattern.includes('/')) {
      if (full.includes(rule.pattern)) {
        return { matched: true, category: rule.category, domain: host };
      }
    } else if (host === rule.pattern || host.endsWith(`.${rule.pattern}`)) {
      return { matched: true, category: rule.category, domain: host };
    }
  }

  // Heuristic for common tracking pixels / beacons
  if (/\/(collect|pixel|beacon|telemetry|track|analytics\.js|gtm\.js)(\?|$|\/)/i.test(parsed.pathname)) {
    if (host.includes('cdn') || host.includes('static')) {
      return { matched: false, domain: host };
    }
    return { matched: true, category: 'telemetry', domain: host };
  }

  return { matched: false, domain: host };
}

export function isCategoryBlocked(category: TrackerCategory, shield: ShieldSettings): boolean {
  if (!shield.enabled) return false;
  switch (category) {
    case 'ads':
      return shield.blockAds;
    case 'analytics':
      return shield.blockAnalytics;
    case 'fingerprint':
      return shield.blockFingerprinting;
    case 'telemetry':
      return shield.blockTelemetry;
    case 'social':
      return shield.blockSocialTrackers;
  }
}

export function stripTrackingParams(rawUrl: string): { url: string; removedCount: number; removedKeys: string[] } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { url: rawUrl, removedCount: 0, removedKeys: [] };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { url: rawUrl, removedCount: 0, removedKeys: [] };
  }

  const removedKeys: string[] = [];
  for (const key of Array.from(parsed.searchParams.keys())) {
    const lower = key.toLowerCase();
    if (TRACKING_QUERY_PARAMS.has(lower) || lower.startsWith('utm_') || lower.startsWith('ga_')) {
      removedKeys.push(key);
    }
  }

  if (removedKeys.length === 0) {
    return { url: rawUrl, removedCount: 0, removedKeys: [] };
  }

  for (const key of removedKeys) {
    parsed.searchParams.delete(key);
  }

  return { url: parsed.toString(), removedCount: removedKeys.length, removedKeys };
}

export function isSeoSpamUrl(url: string, title: string, snippet: string): boolean {
  const lowerUrl = url.toLowerCase();
  for (const spamDomain of SEO_SPAM_DOMAINS) {
    if (lowerUrl.includes(spamDomain)) return true;
  }

  // Clickbait / listicle SEO farm heuristics
  const combined = `${title} ${snippet}`.toLowerCase();
  const spamPhrases = [
    'top 10 best',
    'you won\'t believe',
    'ultimate guide 20',
    'shocking truth',
    'скачать бесплатно без регистрации',
    'лучших способов 20',
    'подписывайтесь на наш',
    'sponsored content',
    'buy now cheap',
  ];

  return spamPhrases.some((phrase) => combined.includes(phrase));
}
