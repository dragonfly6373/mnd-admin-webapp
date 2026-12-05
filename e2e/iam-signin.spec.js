// TASK-059 browser check: sign-in on the IAM ACCESS token (cutover switch ON: VITE_IAM_ROUTES_LIVE=true plus an issuer).
// Runs in the `iam-*` projects against a second dev server (playwright.config.js, port 5198) built with
// VITE_OIDC_ISSUER=https://iam.test and VITE_OIDC_CLIENT_ID=admin-web. The issuer is stubbed in the browser; no network.
// The switch-OFF path (ID token -> POST /auth/login) is covered by auth.spec.js and the Vitest session-store tests.
import { axeViolations, expect, meResponse, noSidewaysScroll, ok, test } from './support/backend.js';

const ISSUER = 'https://iam.test';
const b64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const ACCESS_TOKEN = `${b64({ alg: 'RS256' })}.${b64({ sub: 'iam-user-1', aud: ['store-api', 'admin-web'], exp: Math.floor(Date.now() / 1000) + 900 })}.sig`;
// The real IAM returns an ID token for the openid scope; oidc-client-ts refuses a token response without one.
const now = () => Math.floor(Date.now() / 1000);
const ID_TOKEN = `${b64({ alg: 'RS256' })}.${b64({ iss: 'https://iam.test', sub: 'iam-user-1', aud: 'admin-web', iat: now(), exp: now() + 900 })}.sig`;
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,OPTIONS' };

/** The issuer, answered in the browser: discovery, the authorize redirect straight back to the app, the token exchange. */
async function stubIssuer(page, seen) {
  await page.route(`${ISSUER}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    if (url.pathname === '/.well-known/openid-configuration') {
      return route.fulfill({
        status: 200, headers: CORS, contentType: 'application/json',
        body: JSON.stringify({ issuer: ISSUER, authorization_endpoint: `${ISSUER}/oauth2/authorize`, token_endpoint: `${ISSUER}/oauth2/token`, revocation_endpoint: `${ISSUER}/oauth2/revoke`, jwks_uri: `${ISSUER}/oauth2/jwks`, end_session_endpoint: `${ISSUER}/connect/logout` }),
      });
    }
    if (url.pathname === '/oauth2/authorize') {
      seen.authorize = Object.fromEntries(url.searchParams);
      const back = new URL('/auth/callback', page.url());
      back.searchParams.set('code', 'auth-code');
      back.searchParams.set('state', url.searchParams.get('state'));
      return route.fulfill({ status: 302, headers: { location: back.href } });
    }
    if (url.pathname === '/oauth2/token') {
      seen.token = request.postData();
      return route.fulfill({
        status: 200, headers: CORS, contentType: 'application/json',
        body: JSON.stringify({ access_token: ACCESS_TOKEN, id_token: ID_TOKEN, token_type: 'Bearer', expires_in: 900, scope: 'openid email profile' }),
      });
    }
    if (url.pathname === '/oauth2/revoke') {
      seen.revoke = request.postData();
      return route.fulfill({ status: seen.revokeStatus ?? 200, headers: CORS, contentType: 'application/json', body: '{}' });
    }
    if (url.pathname === '/connect/logout') {
      // End-session: IAM sends the browser back to the registered post-logout URI.
      seen.endSession = Object.fromEntries(url.searchParams);
      return route.fulfill({ status: 302, headers: { location: url.searchParams.get('post_logout_redirect_uri') } });
    }
    return route.fulfill({ status: 404, headers: CORS });
  });
}

test('the app signs in at the IAM issuer and sends the IAM access token, never POST /auth/login', async ({ page, backend }, testInfo) => {
  const seen = {};
  const bearers = [];
  await stubIssuer(page, seen);
  backend.signedInWith(['s1']);
  backend.on('GET /iam/me', async (request) => {
    bearers.push(request.headers().authorization);
    return ok(meResponse(['s1']));
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
  await expect(page.getByText('Development sign-in.')).toHaveCount(0);
  await noSidewaysScroll(page);
  expect(await axeViolations(page), 'axe on sign-in').toEqual([]);

  await page.getByRole('button', { name: 'Continue to sign in' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('signed-in.png'), fullPage: true });

  expect(seen.authorize).toMatchObject({ client_id: 'admin-web', response_type: 'code', code_challenge_method: 'S256' });
  expect(seen.token).toContain('code_verifier=');
  expect(bearers.length).toBeGreaterThan(0);
  expect(bearers.every((value) => value === `Bearer ${ACCESS_TOKEN}`)).toBe(true);
  expect(backend.calls).not.toContain('POST /auth/login');
  // Nothing from the sign-in is kept in browser storage and the URL is clean.
  const stored = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]));
  expect(stored).not.toContain('access_token');
  expect(stored).not.toContain(ACCESS_TOKEN);
  expect(page.url()).not.toContain('code=');
});

// Sign-out on the IAM path (user decision 2026-12-05, batch item 12): revoke the access token, then end the IAM session.
for (const revokeStatus of [200, 500]) {
  test(`sign-out revokes the access token, ends the IAM session and returns to the admin origin (revoke answers ${revokeStatus})`, async ({ page, backend }) => {
    const seen = { revokeStatus };
    await stubIssuer(page, seen);
    backend.signedInWith(['s1']);
    await page.goto('/');
    await page.getByRole('button', { name: 'Continue to sign in' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();

    await page.getByRole('button', { name: 'Account' }).click();
    await page.getByRole('button', { name: 'Sign out' }).click();

    // A failed revoke does not block sign-out: the browser still goes through end-session and lands on the sign-in page.
    // The end-session stub sends the browser back to the admin origin `/`; signed out, the app's route guard shows `/login`.
    await expect.poll(() => seen.endSession).toBeTruthy();
    await page.waitForURL((url) => url.pathname === '/login');
    await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
    expect(Object.fromEntries(new URLSearchParams(seen.revoke))).toEqual({ client_id: 'admin-web', token: ACCESS_TOKEN, token_type_hint: 'access_token' });
    expect(seen.endSession).toEqual({ id_token_hint: ID_TOKEN, post_logout_redirect_uri: new URL('/', page.url()).href });
  });
}
