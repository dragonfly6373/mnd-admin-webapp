import { defineConfig, devices } from '@playwright/test';
import { APP_PORT, BACKEND_URL, OIDC_CLIENT_ID, OIDC_ISSUER } from './e2e/live/support/dev-stack.js';

// Live browser tests (e2e/live/, `npm run test:e2e:live`): no /api stub. They run against the backend's local
// dev stack (mnd-store-api ADR-055: Keycloak, Mailpit, the backend on the host). The preflight stops the run
// when a piece of the stack is missing. The stubbed suite (playwright.config.js) ignores e2e/live/.
export default defineConfig({
  testDir: './e2e/live',
  globalSetup: './e2e/live/support/preflight.js',
  // One database, one Mailpit inbox and the backend's OTP rate limits are shared: run specs one at a time,
  // and never retry, because a retry would hide state left over by a failed attempt.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  // Sign-ins go through Keycloak, Mailpit and, for the admin, may wait up to 30 s for a fresh TOTP step.
  timeout: 120_000,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${APP_PORT}`,
    // No traces: a trace records typed values, and the Keycloak form gets the test-user password.
    trace: 'off',
    screenshot: 'only-on-failure',
  },
  // Phone-width layout evidence comes from the stubbed suite; the live run checks the contract and real data.
  // `setup` signs each role in once and stores its browser state (e2e/live/roles.setup.js); the specs start from it.
  projects: [
    { name: 'setup', testMatch: /roles\.setup\.js$/, use: { ...devices['Desktop Chrome'] } },
    { name: 'live-desktop', testMatch: /\.live\.spec\.js$/, dependencies: ['setup'], use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: `npx vite --port ${APP_PORT} --strictPort`,
    url: `http://localhost:${APP_PORT}`,
    // Never reuse a server: one on this port may be the stubbed suite's, in "paste an ID token" mode.
    reuseExistingServer: false,
    // Real env vars win over .env files in Vite. The Vite proxy keeps /api same-origin, so CORS is not tested.
    env: {
      VITE_OIDC_ISSUER: OIDC_ISSUER,
      VITE_OIDC_CLIENT_ID: OIDC_CLIENT_ID,
      VITE_API_BASE_URL: '/api',
      API_PROXY_TARGET: BACKEND_URL,
    },
  },
});
