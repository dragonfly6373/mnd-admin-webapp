// TASK-015 live check of authentication (TASK-004) through the real OIDC wiring: the app redirects to the local
// Keycloak, Keycloak redirects back to /auth/callback, the app exchanges the code with PKCE and sends the ID token
// to POST /auth/login. Device verification with a Mailpit code is checked by the setup project (roles.setup.js),
// which every role passes on its first run. These cases cover what follows from it.
import { USERS } from './support/dev-stack.js';
import { adminTotp, checkScreen, dataOf, expect, keycloakSignIn, signInLive, startSignIn, test, useRole } from './support/live.js';

const signInTitle = (page) => expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();

test('a Keycloak user without an IAM identity is rejected after the real redirect', async ({ page }, testInfo) => {
  await page.goto('/');
  await signInTitle(page);

  // Listen before signing in: the app leaves /auth/callback as soon as it has handled the code.
  const callback = page.waitForRequest((r) => r.isNavigationRequest() && /\/auth\/callback\?.*\bcode=/.test(r.url()));
  const login = page.waitForResponse((r) => r.url().endsWith('/api/auth/login') && r.request().method() === 'POST');
  await keycloakSignIn(page, USERS.invitee);
  await callback;
  expect((await login).status()).toBe(401);

  await expect(page.getByRole('alert')).toContainText('This account could not be signed in. It may not be registered for admin access.');
  await signInTitle(page);
  await expect(page.getByRole('button', { name: 'Continue to sign in' })).toBeVisible();
  await checkScreen(page, testInfo, 'live-rejected-identity');
});

test.describe('the owner, on its trusted device', () => {
  useRole(USERS.owner);

  test('signs in through the redirect with no device step, then signs out', async ({ page }, testInfo) => {
    expect(await signInLive(page, USERS.owner)).toBe('AUTHENTICATED');
    await page.getByRole('button', { name: 'Account' }).click();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page.getByText('You signed out.')).toBeVisible();
    await signInTitle(page);
    await checkScreen(page, testInfo, 'live-signed-out');
  });

  test('the 15-minute client timer ends a real session', async ({ page }) => {
    // The server-side 401 path stays with the stubbed suite: waiting 15 real minutes is not worth it.
    await page.clock.install();
    await signInLive(page, USERS.owner);
    await page.clock.fastForward('14:00');
    await page.getByRole('button', { name: 'Account' }).click(); // a render after 14 minutes: still signed in
    await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
    await page.keyboard.press('Escape');
    await page.clock.fastForward('01:00');
    await expect(page.getByText('Your session expired. Sign in again to continue.')).toBeVisible();
    await signInTitle(page);
  });
});

test.describe('the platform admin', () => {
  useRole(USERS.platformAdmin);

  test('MFA: a wrong code is refused, then a fresh TOTP code reaches the app', async ({ page }, testInfo) => {
    expect((await dataOf(await startSignIn(page, USERS.platformAdmin))).state).toBe('MFA_PENDING');
    await expect(page.getByRole('heading', { level: 1, name: 'Two-step verification' })).toBeVisible();
    await expect(page.getByLabel('Authentication code')).toBeFocused();

    const code = await adminTotp();
    // A code that cannot be the current one: the backend counts it as a failed attempt, which a later success resets.
    await page.getByLabel('Authentication code').fill(code === '000000' ? '111111' : '000000');
    await page.getByRole('button', { name: 'Verify' }).click();
    await expect(page.getByRole('alert')).toContainText('code was not accepted');
    await checkScreen(page, testInfo, 'live-mfa-wrong-code');

    await page.getByLabel('Authentication code').fill(code);
    await page.getByRole('button', { name: 'Verify' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();
  });
});
