import type { ResultCluster } from '../types.ts';

export interface SeedDocument {
  id: string;
  title: string;
  url: string;
  snippet: string;
  cluster: ResultCluster;
  language: 'ru' | 'en';
  tags: string[];
  publishedAt?: string;
}

export const AETHER_SEED_INDEX: SeedDocument[] = [
  {
    id: 'seed-chromium-arch',
    title: 'Chromium Multi-Process Architecture',
    url: 'https://www.chromium.org/developers/design-documents/multi-process-architecture/',
    snippet:
      'Chromium separates the browser process, renderer processes, GPU process, and network service into isolated sandboxes so a single tab crash or exploit cannot compromise the entire browser.',
    cluster: 'official',
    language: 'en',
    tags: ['browser', 'chromium', 'sandbox', 'architecture', 'security', 'браузер', 'хромиум', 'архитектура'],
    publishedAt: '2026-01-12',
  },
  {
    id: 'seed-electron-docs',
    title: 'Electron Security & Isolated Sessions Guide',
    url: 'https://www.electronjs.org/docs/latest/tutorial/security',
    snippet:
      'Official security checklist for Electron apps: enable contextIsolation, disable nodeIntegration in renderers, use strict IPC preload bridges, configure session partitions, and enforce Content Security Policy.',
    cluster: 'docs',
    language: 'en',
    tags: ['electron', 'desktop', 'chromium', 'security', 'ipc', 'webview', 'privacy', 'электрон', 'приложение'],
    publishedAt: '2026-02-18',
  },
  {
    id: 'seed-privacy-guides',
    title: 'Privacy Guides — Browsers & Anti-Fingerprinting',
    url: 'https://www.privacyguides.org/en/desktop-browsers/',
    snippet:
      'Independent comparison of hardened browsers, container isolation, tracker blocking strategies, and ways to reduce cross-site fingerprinting without breaking modern web apps.',
    cluster: 'reference',
    language: 'en',
    tags: ['privacy', 'browser', 'fingerprint', 'tracker', 'security', 'приватность', 'браузер', 'трекеры', 'антислежка'],
    publishedAt: '2026-03-04',
  },
  {
    id: 'seed-eff-cover',
    title: 'EFF — Tracking Protection & Browser Privacy Research',
    url: 'https://www.eff.org/issues/privacy',
    snippet:
      'Research from the Electronic Frontier Foundation covering third-party cookies, browser fingerprinting entropy, heuristic tracker blocking, and open web standards for user autonomy.',
    cluster: 'research',
    language: 'en',
    tags: ['eff', 'privacy', 'tracking', 'cookies', 'research', 'приватность', 'исследование', 'куки'],
    publishedAt: '2026-02-09',
  },
  {
    id: 'seed-mdn-web',
    title: 'MDN Web Docs — Modern Web Platform & APIs',
    url: 'https://developer.mozilla.org/en-US/docs/Web',
    snippet:
      'Comprehensive reference for HTML, CSS, JavaScript, Web Workers, Canvas, WebGPU, Content Security Policy, and browser security headers maintained by the open web community.',
    cluster: 'docs',
    language: 'en',
    tags: ['web', 'html', 'css', 'javascript', 'mdn', 'api', 'docs', 'разработка', 'документация'],
    publishedAt: '2026-03-10',
  },
  {
    id: 'seed-react-docs',
    title: 'React Documentation — Building Composable Interfaces',
    url: 'https://react.dev/learn',
    snippet:
      'Learn modern React architecture with hooks, concurrent transitions, state management patterns, and zero-jank UI composition for complex desktop and web applications.',
    cluster: 'docs',
    language: 'en',
    tags: ['react', 'ui', 'typescript', 'frontend', 'javascript', 'интерфейс', 'фронтенд'],
    publishedAt: '2026-01-25',
  },
  {
    id: 'seed-vite-docs',
    title: 'Vite — Next Generation Frontend Tooling',
    url: 'https://vitejs.dev/guide/',
    snippet:
      'Instant HMR dev server backed by native ES modules and Rollup production bundling. Ideal renderer bundler for Electron desktop shells and modern web applications.',
    cluster: 'docs',
    language: 'en',
    tags: ['vite', 'build', 'typescript', 'electron', 'frontend', 'сборка'],
    publishedAt: '2026-02-02',
  },
  {
    id: 'seed-github-actions',
    title: 'GitHub Actions — Cross-Platform Release Automation',
    url: 'https://docs.github.com/en/actions',
    snippet:
      'Automate builds, tests, and multi-OS desktop installers (Windows NSIS, macOS DMG, Linux AppImage) on every push or tag with downloadable workflow artifacts and releases.',
    cluster: 'docs',
    language: 'en',
    tags: ['github', 'actions', 'ci', 'build', 'windows', 'macos', 'linux', 'сборка', 'автосборка'],
    publishedAt: '2026-03-01',
  },
  {
    id: 'seed-rust-lang',
    title: 'Rust — Memory-Safe Systems Programming',
    url: 'https://doc.rust-lang.org/book/',
    snippet:
      'Rust delivers predictable native performance without garbage collection, making it a leading choice for high-speed search indexers, crawlers, and browser engine components.',
    cluster: 'code',
    language: 'en',
    tags: ['rust', 'systems', 'search', 'indexer', 'crawler', 'performance', 'раст', 'поисковик'],
    publishedAt: '2026-01-19',
  },
  {
    id: 'seed-openalex',
    title: 'OpenAlex — Open Index of Scholarly Works',
    url: 'https://openalex.org/',
    snippet:
      'A fully open, queryable catalog of hundreds of millions of scientific papers, authors, citations, and concepts — powering transparent research synthesis without paywalled black boxes.',
    cluster: 'research',
    language: 'en',
    tags: ['research', 'science', 'papers', 'search', 'openalex', 'наука', 'статьи', 'поиск'],
    publishedAt: '2026-02-27',
  },
  {
    id: 'seed-arxiv-cs-ir',
    title: 'arXiv — Information Retrieval & Search Ranking Papers',
    url: 'https://arxiv.org/list/cs.IR/recent',
    snippet:
      'Latest preprints on neural ranking, hybrid BM25 + dense retrieval, anti-spam filtering, query understanding, and grounded synthesis for independent search engines.',
    cluster: 'research',
    language: 'en',
    tags: ['search', 'ranking', 'ir', 'bm25', 'ai', 'papers', 'arxiv', 'ранжирование', 'поисковик'],
    publishedAt: '2026-03-14',
  },
  {
    id: 'seed-ru-habr-search',
    title: 'Как устроен свой поисковик: краулер, индекс и ранжирование без SEO-шума',
    url: 'https://habr.com/ru/articles/',
    snippet:
      'Практический разбор построения независимого поиска: обход страниц, очистка HTML от рекламы и SEO-воды, инвертированный индекс, BM25 и прозрачная формула сигнала источника.',
    cluster: 'community',
    language: 'ru',
    tags: ['поиск', 'поисковик', 'краулер', 'индекс', 'seo', 'хабр', 'bm25', 'search', 'crawler'],
    publishedAt: '2026-03-08',
  },
  {
    id: 'seed-ru-wiki-browser',
    title: 'Браузер — архитектура, движки рендеринга и изоляция вкладок',
    url: 'https://ru.wikipedia.org/wiki/Браузер',
    snippet:
      'Современный браузер объединяет движок рендеринга (Blink/Chromium, Gecko, WebKit), JS-рантайм, менеджер процессов, подсистему безопасности и сетевой стек HTTP/3.',
    cluster: 'reference',
    language: 'ru',
    tags: ['браузер', 'chromium', 'blink', 'движок', 'вкладки', 'википедия', 'browser'],
    publishedAt: '2026-02-14',
  },
  {
    id: 'seed-ru-wiki-search',
    title: 'Поисковая система — принципы индексации и метапоиска',
    url: 'https://ru.wikipedia.org/wiki/Поисковая_система',
    snippet:
      'Метапоисковые системы агрегируют результаты из нескольких независимых индексов, удаляют дубликаты и применяют собственное ранжирование для защиты от манипуляций выдачей.',
    cluster: 'reference',
    language: 'ru',
    tags: ['поиск', 'поисковик', 'метапоиск', 'ранжирование', 'индекс', 'википедия', 'search'],
    publishedAt: '2026-01-30',
  },
  {
    id: 'seed-ru-privacy',
    title: 'Блокировка трекеров, изоляция куки и защита от фингерпринтинга',
    url: 'https://www.eff.org/pages/cover-your-tracks',
    snippet:
      'Перехват сетевых запросов, удаление utm/fbclid/yclid параметров и разделение сессий по контейнерам (орбитам) резко снижают отслеживание между сайтами.',
    cluster: 'research',
    language: 'ru',
    tags: ['приватность', 'трекеры', 'реклама', 'стелс', 'орбиты', 'фингерпринт', 'privacy', 'shield'],
    publishedAt: '2026-03-02',
  },
  {
    id: 'seed-ru-electron-gh',
    title: 'Автосборка десктоп-браузера на Chromium через Electron и GitHub Actions',
    url: 'https://www.electronjs.org/docs/latest/tutorial/tutorial-packaging',
    snippet:
      'Конфигурация electron-builder позволяет в одном workflow собирать установщики для Windows (.exe), macOS (.dmg) и Linux (.AppImage) без локальной настройки компиляторов.',
    cluster: 'docs',
    language: 'ru',
    tags: ['electron', 'chromium', 'github', 'actions', 'сборка', 'приложение', 'windows', 'macos', 'linux', 'exe'],
    publishedAt: '2026-03-11',
  },
  {
    id: 'seed-vanta-design',
    title: 'Spatial UI & Liquid Glass Design Principles for Next-Gen Browsers',
    url: 'https://developer.apple.com/design/human-interface-guidelines/',
    snippet:
      'Modern spatial browsers replace cramped horizontal tab strips with vertical constellations, translucent obsidian depth, crisp typographic hierarchy, and command-first navigation.',
    cluster: 'official',
    language: 'en',
    tags: ['design', 'ui', 'glass', 'spatial', 'browser', 'ux', 'дизайн', 'интерфейс', 'вкладки'],
    publishedAt: '2026-02-21',
  },
  {
    id: 'seed-hn-front',
    title: 'Hacker News — Independent Engineering & Search Discussions',
    url: 'https://news.ycombinator.com/',
    snippet:
      'High-signal discussions on independent search engines, custom browsers, privacy tools, local-first software, and open-source infrastructure.',
    cluster: 'community',
    language: 'en',
    tags: ['hackernews', 'engineering', 'indie', 'search', 'browser', 'opensource', 'новости', 'код'],
    publishedAt: '2026-03-15',
  },
  {
    id: 'seed-github-vanta',
    title: 'GitHub — Open Source Repositories & Browser Projects',
    url: 'https://github.com/topics/browser',
    snippet:
      'Explore open-source Chromium shells, privacy-first browsers, meta-search engines, crawler frameworks, and minimalist tab managers built by independent developers.',
    cluster: 'code',
    language: 'en',
    tags: ['github', 'code', 'opensource', 'browser', 'search', 'код', 'репозитории', 'гитхаб'],
    publishedAt: '2026-03-12',
  },
  {
    id: 'seed-ru-ai-local',
    title: 'Локальный ИИ и приватный синтез ответов без передачи истории в облако',
    url: 'https://github.com/ollama/ollama',
    snippet:
      'Экстрактивный синтез на основе проверенных источников и опциональные локальные модели позволяют получать краткие выжимки по теме с прозрачными ссылками и без утечки запросов.',
    cluster: 'code',
    language: 'ru',
    tags: ['ии', 'ai', 'локал', 'синтез', 'приватность', 'поиск', 'ollama', 'модели'],
    publishedAt: '2026-03-09',
  },
  {
    id: 'seed-typescript-docs',
    title: 'TypeScript Handbook — Strict Architecture at Scale',
    url: 'https://www.typescriptlang.org/docs/handbook/',
    snippet:
      'End-to-end static typing across Electron main process, IPC preload bridge, React renderer, and shared search ranking core.',
    cluster: 'docs',
    language: 'en',
    tags: ['typescript', 'javascript', 'electron', 'code', 'types', 'код', 'тайпскрипт'],
    publishedAt: '2026-01-28',
  },
  {
    id: 'seed-rfc-http3',
    title: 'RFC 9114 — HTTP/3 & QUIC Transport Protocol',
    url: 'https://www.rfc-editor.org/rfc/rfc9114.html',
    snippet:
      'Modern encrypted transport reducing handshake latency, eliminating head-of-line blocking, and improving resilience across mobile and unstable connections.',
    cluster: 'research',
    language: 'en',
    tags: ['http3', 'quic', 'network', 'protocol', 'rfc', 'сеть', 'протокол', 'интернет'],
    publishedAt: '2026-01-10',
  },
  {
    id: 'seed-ru-cyber-security',
    title: 'Zero-Trust изоляция в браузерах: песочницы, CSP и раздельные профили',
    url: 'https://developer.chrome.com/docs/web-platform/',
    snippet:
      'Современные принципы защиты в браузере: строгая изоляция процессов, политика Content Security Policy, временные Ghost-сессии в памяти и аудит сетевых запросов.',
    cluster: 'official',
    language: 'ru',
    tags: ['безопасность', 'песочница', 'csp', 'браузер', 'стелс', 'security', 'zero-trust'],
    publishedAt: '2026-02-26',
  },
  {
    id: 'seed-space-web',
    title: 'W3C Web Standards — Accessibility, Performance & Open Specs',
    url: 'https://www.w3.org/TR/',
    snippet:
      'Technical recommendations defining the open web platform: layout engines, WebAssembly, cryptography, privacy standards, and semantic metadata.',
    cluster: 'official',
    language: 'en',
    tags: ['w3c', 'standards', 'web', 'wasm', 'privacy', 'стандарты', 'веб'],
    publishedAt: '2026-02-05',
  },
];
