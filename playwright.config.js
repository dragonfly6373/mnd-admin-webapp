import { defineConfig, devices } from '@playwright/test';

// Browser UI tests (e2e/). They run the real dev build in Chromium and stub every /api/* call in the browser
// (e2e/support/backend.js), so no backend is needed. Unit and route tests stay in Vitest (`npm test`).
const PORT = 5199; // not Vite's default, so a running `npm run dev` (possibly with OIDC configured) is never reused

export default defineConfig({
  testDir: './e2e',
  // e2e/live/ needs the backend's dev stack and has its own config (playwright.live.config.js).
  testIgnore: 'live/**',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `npx vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    // Real env vars win over .env files in Vite: force the dev "paste an ID token" sign-in and the default API path.
    env: { VITE_OIDC_ISSUER: '', VITE_OIDC_CLIENT_ID: '', VITE_API_BASE_URL: '/api', VITE_IAM_ROUTES_LIVE: 'true' },
  },
});
