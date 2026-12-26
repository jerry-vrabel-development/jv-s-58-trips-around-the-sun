import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { renderPage } from './src/core/render.ts';
import { life } from './src/data/life.ts';
import { loadTimeline } from './src/data/load.ts';

/** Writes the timeline into index.html, so the page works before (or without) any script. */
function timeline(): Plugin {
  return {
    name: 'timeline',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => {
        const { moments, voyager, topics } = loadTimeline();
        return renderPage(html, life, moments, voyager, topics);
      },
    },
    configureServer(server) {
      server.watcher.on('change', (file) => {
        if (file.endsWith('.csv')) server.ws.send({ type: 'full-reload' });
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [timeline()],
  build: { assetsInlineLimit: 0 },
  test: {
    include: ['tests/**/*.test.ts'],
    coverage: {
      include: ['src/core/**/*.ts', 'src/data/**/*.ts'],
      thresholds: { lines: 95, functions: 95, branches: 90, statements: 95 },
    },
  },
});
