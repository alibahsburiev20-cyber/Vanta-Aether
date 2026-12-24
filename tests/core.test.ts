import assert from 'node:assert/strict';
import test from 'node:test';
import { isSeoSpamUrl, matchTracker, stripTrackingParams } from '../src/core/blocklist.ts';
import { parseDuckDuckGoHtml, parseNewsRss, runAetherSearch, setNativeHttpFetcher } from '../src/core/search/engine.ts';
import { rankAndSynthesize } from '../src/core/search/ranker.ts';
import { detectLanguage, resolveOmniboxInput } from '../src/core/utils.ts';

test('matchTracker detects analytics, ads, and fingerprinting domains', () => {
  const ga = matchTracker('https://www.google-analytics.com/g/collect?v=2');
  assert.equal(ga.matched, true);
  assert.equal(ga.category, 'analytics');

  const ads = matchTracker('https://stats.g.doubleclick.net/r/collect');
  assert.equal(ads.matched, true);
  assert.equal(ads.category, 'ads');

  const fp = matchTracker('https://cdn.fpjs.io/v3/agent');
  assert.equal(fp.matched, true);
  assert.equal(fp.category, 'fingerprint');

  const clean = matchTracker('https://developer.mozilla.org/en-US/docs/Web');
  assert.equal(clean.matched, false);
});

test('stripTrackingParams removes utm and click tracking params cleanly', () => {
  const res = stripTrackingParams(
    'https://habr.com/ru/articles/123/?utm_source=tg&utm_medium=post&fbclid=abc&page=2',
  );
  assert.equal(res.removedCount, 3);
  assert.equal(res.url, 'https://habr.com/ru/articles/123/?page=2');
});

test('resolveOmniboxInput handles URLs, commands, lens bangs, and plain queries', () => {
  assert.equal(resolveOmniboxInput(':graph').url, 'aether://graph');
  assert.equal(resolveOmniboxInput(':shield').url, 'aether://shield');
  assert.equal(resolveOmniboxInput('github.com').url, 'https://github.com');
  assert.equal(resolveOmniboxInput('https://arxiv.org/').url, 'https://arxiv.org/');

  const imgBang = resolveOmniboxInput('!img sunset ocean');
  assert.equal(imgBang.isSearch, true);
  assert.equal(imgBang.url, 'aether://search?q=sunset+ocean&lens=images');

  const vidBang = resolveOmniboxInput('!video cats');
  assert.equal(vidBang.isSearch, true);
  assert.equal(vidBang.url, 'aether://search?q=cats&lens=videos');
});

test('detectLanguage differentiates Russian and English queries', () => {
  assert.equal(detectLanguage('как создать свой браузер'), 'ru');
  assert.equal(detectLanguage('chromium multi process architecture'), 'en');
});

test('rankAndSynthesize filters SEO spam, strips params, merges dupes, and builds graph', () => {
  const response = rankAndSynthesize({
    query: 'chromium privacy browser',
    lens: 'all',
    antiSeoLevel: 'maximum',
    mode: 'index-fallback',
    tookMs: 12,
    providers: [{ name: 'Test', status: 'ok', count: 4, latencyMs: 12, origin: 'index' }],
    candidates: [
      {
        title: 'Chromium Multi-Process Architecture',
        url: 'https://www.chromium.org/arch?utm_source=feed',
        snippet: 'Chromium isolates renderer processes and sandboxes every tab for strong browser security.',
        provider: 'Test',
        origin: 'index',
        cluster: 'official',
      },
      {
        title: 'Chromium Multi-Process Architecture Duplicate',
        url: 'https://www.chromium.org/arch/',
        snippet: 'Duplicate entry.',
        provider: 'Test',
        origin: 'index',
        cluster: 'official',
      },
      {
        title: 'Top 10 Best Privacy Browsers Ultimate Guide 2026',
        url: 'https://softonic.com/top-10-best',
        snippet: 'Sponsored content and download free now.',
        provider: 'Test',
        origin: 'index',
      },
      {
        title: 'EFF Privacy Research',
        url: 'https://www.eff.org/issues/privacy',
        snippet: 'Research on tracking protection and browser anti-fingerprinting.',
        provider: 'Test',
        origin: 'index',
        cluster: 'research',
      },
    ],
  });

  assert.equal(response.seoFilteredCount, 1);
  assert.equal(response.duplicatesRemovedCount, 1);
  assert.equal(response.trackersRemovedCount, 1);
  assert.equal(response.results.length, 2);
  assert.ok(response.synthesis.confidence > 60);
  assert.ok(response.graph.nodes.length >= 4);
  assert.ok(isSeoSpamUrl('https://softonic.com/app', 'Top 10 Best', 'sponsored content'));
});

test('runAetherSearch never crashes when all providers throw network errors', async () => {
  setNativeHttpFetcher(async () => {
    throw new Error('offline');
  });
  try {
    for (const lens of ['all', 'images', 'videos', 'news'] as const) {
      const res = await runAetherSearch('test query', lens, 'balanced');
      assert.ok(Array.isArray(res.results));
      assert.ok(Array.isArray(res.images));
      assert.ok(Array.isArray(res.videos));
      assert.ok(Array.isArray(res.news));
    }
  } finally {
    setNativeHttpFetcher(null);
  }
});

test('parseDuckDuckGoHtml and parseNewsRss extract real results accurately', () => {
  const ddgSample = `
    <div class="result results_links results_links_deep web-result">
      <a class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fexample.com%2Fone">Example One</a>
    </div>
    <div class="result results_links results_links_deep web-result">
      <a class="result__a" href="https://example.org/two">Example Two</a>
      <a class="result__snippet" href="https://example.org/two">Second description text here</a>
    </div>
  `;
  const web = parseDuckDuckGoHtml(ddgSample);
  assert.equal(web.length, 2);
  assert.equal(web[0].url, 'https://example.com/one');
  assert.equal(web[0].title, 'Example One');
  assert.equal(web[0].snippet, '');
  assert.equal(web[1].url, 'https://example.org/two');
  assert.equal(web[1].snippet, 'Second description text here');

  const rssSample = `
    <rss><channel>
      <item>
        <title>Breaking Story - BBC News</title>
        <link>https://www.bbc.com/news/world-1</link>
        <pubDate>Thu, 24 Dec 2026 12:00:00 GMT</pubDate>
        <source url="https://www.bbc.com">BBC News</source>
        <description><![CDATA[<p>Summary line</p>]]></description>
      </item>
    </channel></rss>
  `;
  const news = parseNewsRss(rssSample, 'news_gn', 'Google News');
  assert.equal(news.length, 1);
  assert.equal(news[0].title, 'Breaking Story');
  assert.equal(news[0].source, 'BBC News');
  assert.equal(news[0].snippet, 'Summary line');
});

test('runAetherSearch returns live results across all 4 tabs via nativeFetch bridge', async () => {
  setNativeHttpFetcher(async (url) => {
    if (url.includes('html.duckduckgo.com')) {
      return {
        ok: true,
        status: 200,
        body: '<div class="result results_links"><a class="result__a" href="https://example.com/a">Real Site</a><a class="result__snippet">Full snippet from live web</a></div>',
      };
    }
    if (url.includes('wikipedia.org/w/api.php')) {
      return {
        ok: true,
        status: 200,
        body: JSON.stringify({ query: { search: [{ title: 'Москва', snippet: 'Столица России', timestamp: '2026-01-01T00:00:00Z' }] } }),
      };
    }
    if (url.includes('wikipedia.org/api/rest_v1/page/summary')) {
      return {
        ok: true,
        status: 200,
        body: JSON.stringify({
          title: 'Москва',
          extract: 'Москва — столица России, город федерального значения, административный центр Центрального федерального округа.',
          content_urls: { desktop: { page: 'https://ru.wikipedia.org/wiki/Москва' } },
        }),
      };
    }
    if (url.includes('duckduckgo.com/?q=')) {
      return { ok: true, status: 200, body: '<script>var vqd="4-123456";</script>' };
    }
    if (url.includes('duckduckgo.com/i.js')) {
      return {
        ok: true,
        status: 200,
        body: JSON.stringify({ results: [{ title: 'Photo', image: 'https://img.example/1.jpg', thumbnail: 'https://img.example/1t.jpg', url: 'https://site.example/p' }] }),
      };
    }
    if (url.includes('duckduckgo.com/v.js')) {
      return {
        ok: true,
        status: 200,
        body: JSON.stringify({ results: [{ title: 'Video', content: 'https://video.example/1', images: { medium: 'https://video.example/t.jpg' }, duration: '3:15', uploader: 'Chan' }] }),
      };
    }
    if (url.includes('bing.com/news/search')) {
      return {
        ok: true,
        status: 200,
        body: '<rss><channel><item><title>Свежая новость - ТАСС</title><link>https://tass.ru/1</link><description>Короткий текст</description></item></channel></rss>',
      };
    }
    return { ok: false, status: 404, body: '' };
  });

  try {
    const all = await runAetherSearch('москва', 'all', 'strict');
    assert.ok(all.results.length >= 2);
    assert.ok(all.wikiCard?.title === 'Москва');

    const imgs = await runAetherSearch('москва', 'images', 'strict');
    assert.equal(imgs.images?.length, 1);

    const vids = await runAetherSearch('москва', 'videos', 'strict');
    assert.equal(vids.videos?.length, 1);

    const news = await runAetherSearch('москва', 'news', 'strict');
    assert.equal(news.news?.length, 1);
  } finally {
    setNativeHttpFetcher(null);
  }
});
