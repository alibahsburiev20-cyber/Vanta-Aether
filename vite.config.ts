import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { fetchReaderArticle, getAetherSuggestions, runAetherSearch } from './src/core/search/engine.ts';
import type { SearchLens, VantaSettings } from './src/core/types.ts';

function aetherApiPlugin(): Plugin {
  return {
    name: 'vanta-aether-api',
    configureServer(server) {
      server.middlewares.use('/api/aether/search', async (req, res) => {
        try {
          const url = new URL(req.url || '/', 'http://localhost');
          const query = url.searchParams.get('q') || '';
          const lens = (url.searchParams.get('lens') || 'all') as SearchLens;
          const antiSeo = (url.searchParams.get('antiSeo') || 'strict') as VantaSettings['antiSeoLevel'];
          const result = await runAetherSearch(query, lens, antiSeo);
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.statusCode = 200;
          res.end(JSON.stringify(result));
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Search error' }));
        }
      });

      server.middlewares.use('/api/aether/suggest', (req, res) => {
        const url = new URL(req.url || '/', 'http://localhost');
        const query = url.searchParams.get('q') || '';
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.statusCode = 200;
        res.end(JSON.stringify({ suggestions: getAetherSuggestions(query) }));
      });

      server.middlewares.use('/api/aether/reader', async (req, res) => {
        try {
          const url = new URL(req.url || '/', 'http://localhost');
          const target = url.searchParams.get('url') || '';
          if (!target || !/^https?:\/\//i.test(target)) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'Invalid URL' }));
            return;
          }
          const article = await fetchReaderArticle(target);
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.statusCode = 200;
          res.end(JSON.stringify(article));
        } catch (err) {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Reader error' }));
        }
      });

      server.middlewares.use('/api/aether/health', (_req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.statusCode = 200;
        res.end(JSON.stringify({ ok: true, engine: 'vanta-aether-core', runtime: 'web-preview' }));
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), aetherApiPlugin()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: true,
    cors: true,
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
  },
});
