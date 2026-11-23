import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// jsconfig.json `paths` is the single source of truth for import aliases
// (editor, ESLint resolver, and Vite). Keep it plain JSON: no comments.
const { compilerOptions } = JSON.parse(
  readFileSync(new URL('./jsconfig.json', import.meta.url), 'utf8'),
);

// '@features/*': ['./src/features/*']  ->  { find: '@features', replacement: '<abs>/src/features' }
const alias = Object.entries(compilerOptions.paths).map(([key, [target]]) => ({
  find: key.replace(/\/\*$/, ''),
  replacement: fileURLToPath(new URL(target.replace(/\/\*$/, ''), import.meta.url)),
}));

export default defineConfig(({ mode }) => {
  // API_PROXY_TARGET has no VITE_ prefix on purpose: it is dev-server config, not shipped to the browser.
  const env = loadEnv(mode, fileURLToPath(new URL('.', import.meta.url)), '');
  const apiProxyTarget = env.API_PROXY_TARGET || 'http://localhost:8081';

  return {
    // Automatic JSX runtime (no `import React` needed) and Fast Refresh in dev.
    plugins: [react()],
    resolve: { alias },
    server: {
      // .rules/ holds docs only, and .rules/backend-api is a symlink into another repo: a symlink loop there
      // (e.g. a stray `.rules/.rules -> .rules`) crashed the dev server's file watcher with ELOOP.
      watch: { ignored: ['**/.rules/**'] },
      // Same-origin API in dev: /api/* -> backend /*. The backend has no CORS config yet
      // (ADMIN-REQ-2026-11-17-admin-origin-cors), so the browser must not call it cross-origin.
      // Anchored regex key: a plain '/api' key is a prefix match and would also proxy SPA routes like /api-keys.
      proxy: {
        '^/api(/|$)': {
          target: apiProxyTarget,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api(?=\/|$)/, '') || '/',
        },
      },
    },
    test: {
      environment: 'jsdom',
      include: ['src/**/*.test.{js,jsx}', 'tests/**/*.test.js'],
      restoreMocks: true,
      unstubGlobals: true,
    },
  };
});
