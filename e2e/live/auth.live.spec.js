// TASK-015 live check, build step 1 (backend E01-T16): the real OIDC wiring. The app redirects to the local
// Keycloak, Keycloak redirects back to /auth/callback, the app exchanges the code with PKCE and sends the ID
// token to POST /auth/login. The invitee has no IAM identity, so the backend answers 401 and the app shows its
// rejected-identity message. Device verification, MFA and the owner's sign-in follow with E02-T29 and E01-T17.
import { USERS } from './support/dev-stack.js';
import { checkScreen, expect, keycloakSignIn, test } from './support/live.js';

test('a Keycloak user without an IAM identity is rejected after the real redirect', async ({ page }, testInfo) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();

  // Listen before signing in: the app leaves /auth/callback as soon as it has handled the code.
  const callback = page.waitForRequest((r) => r.isNavigationRequest() && /\/auth\/callback\?.*\bcode=/.test(r.url()));
  const login = page.waitForResponse((r) => r.url().endsWith('/api/auth/login') && r.request().method() === 'POST');
  await keycloakSignIn(page, USERS.invitee);
  await callback;
  expect((await login).status()).toBe(401);

  await expect(page.getByRole('alert')).toContainText('This account could not be signed in. It may not be registered for admin access.');
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continue to sign in' })).toBeVisible();
  await checkScreen(page, testInfo, 'live-rejected-identity');
});
