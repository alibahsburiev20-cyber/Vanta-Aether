import assert from 'node:assert/strict';
import test from 'node:test';
import { isSeoSpamUrl, matchTracker, stripTrackingParams } from '../src/core/blocklist.ts';
import { runAetherSearch, setNativeHttpFetcher } from '../src/core/search/engine.ts';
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
