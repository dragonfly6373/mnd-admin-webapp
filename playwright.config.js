import { defineConfig, devices } from '@playwright/test';

// Browser UI tests (e2e/). They run the real dev build in Chromium and stub every /api/* call in the browser
// (e2e/support/backend.js), so no backend is needed. Unit and route tests stay in Vitest (`npm test`).
const PORT = 5199; // not Vite's default, so a running `npm run dev` (possibly with OIDC configured) is never reused
const IAM_PORT = 5198; // second dev server with the IAM cutover switch ON and an issuer (e2e/iam-signin.spec.js, TASK-059)

export default defineConfig({
  testDir: './e2e',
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
    { name: 'desktop', testIgnore: ['live/**', 'iam-signin.spec.js'], use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', testIgnore: ['live/**', 'iam-signin.spec.js'], use: { ...devices['Pixel 7'] } },
    { name: 'iam-desktop', testMatch: 'iam-signin.spec.js', use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${IAM_PORT}` } },
    { name: 'iam-mobile', testMatch: 'iam-signin.spec.js', use: { ...devices['Pixel 7'], baseURL: `http://localhost:${IAM_PORT}` } },
  ],
  webServer: [
    {
      command: `npx vite --port ${PORT} --strictPort`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: !process.env.CI,
      // Real env vars win over .env files in Vite: force the dev "paste an ID token" sign-in and the default API path.
      env: { VITE_OIDC_ISSUER: '', VITE_OIDC_CLIENT_ID: '', VITE_API_BASE_URL: '/api', VITE_IAM_ROUTES_LIVE: 'true' },
    },
    {
      // Cutover switch ON with an issuer: sign-in on the IAM access token (the issuer is stubbed in the spec).
      command: `npx vite --port ${IAM_PORT} --strictPort`,
      url: `http://localhost:${IAM_PORT}`,
      reuseExistingServer: !process.env.CI,
      env: { VITE_OIDC_ISSUER: 'https://iam.test', VITE_OIDC_CLIENT_ID: 'admin-web', VITE_API_BASE_URL: '/api', VITE_IAM_ROUTES_LIVE: 'true' },
    },
  ],
});
