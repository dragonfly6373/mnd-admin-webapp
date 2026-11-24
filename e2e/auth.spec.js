// TASK-004 browser check (TASK-015 evidence): the sign-in steps and the step-up dialog at desktop and phone width
// (layout, overflow, real focus, axe with colour contrast). Behaviour is covered in Vitest (App.auth.test.jsx).
import { axeViolations, expect, fail, noSidewaysScroll, ok, openNav, test } from './support/backend.js';

const LATER = () => new Date(Date.now() + 15 * 60 * 1000).toISOString();
const dashboard = (page) => expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();

/** Checks one screen: no sideways scroll, a full-page screenshot in test-results/, and no axe violations. */
async function checkScreen(page, testInfo, name) {
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: true });
  expect(await axeViolations(page), `axe on ${name}`).toEqual([]);
}

async function pasteToken(page, token = 'id-token') {
  await page.getByLabel(/^OIDC ID token/).fill(token);
  await page.getByRole('button', { name: 'Sign in with token' }).click();
}

test.beforeEach(({ backend }) => {
  backend.signedInWith(['s1']);
});

test('sign-in screen, and a rejected ID token, fit the screen and pass axe', async ({ page, backend }, testInfo) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
  await expect(page.getByText('Development sign-in.')).toBeVisible();
  await checkScreen(page, testInfo, 'sign-in');

  backend.on('POST /auth/login', fail(401, 'VALIDATION_ERROR', 'Invalid credentials'));
  await pasteToken(page, 'not-a-valid-token');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
  await checkScreen(page, testInfo, 'sign-in-rejected');
});

test('MFA: code screen, a wrong code, the recovery-code screen, then the app', async ({ page, backend }, testInfo) => {
  backend.on('POST /auth/login', ok({ state: 'MFA_PENDING', authIdentityId: 'i1', challengeToken: 'mfa-ch' }));
  await page.goto('/');
  await pasteToken(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Two-step verification' })).toBeVisible();
  await expect(page).toHaveURL(/\/login\/mfa$/);
  await expect(page.getByLabel('Authentication code')).toBeFocused();
  await checkScreen(page, testInfo, 'mfa');

  backend.on('POST /auth/mfa', fail(401, 'VALIDATION_ERROR', 'MFA verification failed'));
  await page.getByLabel('Authentication code').fill('000000');
  await page.getByRole('button', { name: 'Verify' }).click();
  await expect(page.getByRole('alert')).toContainText('code was not accepted');
  await checkScreen(page, testInfo, 'mfa-wrong-code');

  await page.getByRole('button', { name: 'Use a recovery code' }).click();
  await expect(page.getByLabel('Recovery code')).toBeFocused();
  await checkScreen(page, testInfo, 'mfa-recovery');

  backend.on('POST /auth/mfa', ok({ authIdentityId: 'i1', accessToken: 'session-1', expiresAt: LATER() }));
  await page.getByRole('button', { name: 'Use authenticator code' }).click();
  await page.getByLabel('Authentication code').fill('123456');
  await page.getByRole('button', { name: 'Verify' }).click();
  await dashboard(page);
});

test('device verification: send code, enter it, then the app', async ({ page, backend }, testInfo) => {
  backend.on('POST /auth/login', ok({ state: 'DEVICE_VERIFICATION_PENDING', authIdentityId: 'i1', challengeToken: 'dev-ch' }));
  await page.goto('/');
  await pasteToken(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Verify this device' })).toBeVisible();
  await checkScreen(page, testInfo, 'device');

  backend.on('POST /auth/device-verification', ok({ challengeId: 'c1', maskedPhone: '*******678', expiresAt: LATER() }));
  await page.getByRole('button', { name: 'Send code' }).click();
  await expect(page.getByText(/sent to \*{7}678/)).toBeVisible();
  await expect(page.getByLabel('Verification code')).toBeFocused();
  await checkScreen(page, testInfo, 'device-code');

  backend.on('POST /auth/device-verification/completion', ok({ authIdentityId: 'i1', accessToken: 'session-1', expiresAt: LATER(), deviceId: 'd1', deviceToken: 'dt-1' }));
  await page.getByLabel('Verification code').fill('123456');
  await page.getByRole('button', { name: 'Verify' }).click();
  await dashboard(page);
});

test('invite link: sign in, then the accept screen, then the app', async ({ page, backend }, testInfo) => {
  await page.goto('/accept-invite?token=inv-1');
  await expect(page.getByText('Sign in to accept your invitation.')).toBeVisible();
  await pasteToken(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Accept invitation' })).toBeVisible();
  await checkScreen(page, testInfo, 'invite');

  backend.on('POST /invites/accept', ok({ userId: 'u1', activeRoleIds: ['r1'] }));
  await page.getByRole('button', { name: 'Accept invitation' }).click();
  await dashboard(page);
  await expect(page.getByRole('region', { name: 'Notifications' }).getByText('Invitation accepted')).toBeVisible();
});

test('step-up dialog: method choice, phone code sent, a wrong code; it fits the screen and passes axe', async ({ page, backend }, testInfo) => {
  const at = '2026-11-19T10:00:00Z';
  const policy = { storeId: 's1', email: true, phone: false, addresses: false, addressPhone: false, riskScore: false, updatedAt: at };
  backend.signedInWith(['s1'], { platformPermissions: ['platform.customer.field_policy.manage'] });
  backend.on('GET /stores/s1/customer-field-policy', ok(policy));
  backend.on('PUT /stores/s1/customer-field-policy', fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required'));
  await page.goto('/');
  await pasteToken(page);
  await dashboard(page);
  await openNav(page, 'Customer fields');
  const form = page.getByRole('form', { name: 'Customer field policy' });
  await form.getByRole('switch', { name: 'Phone', exact: true }).check();
  await form.getByRole('button', { name: 'Save policy' }).click();

  const dialog = page.getByRole('dialog', { name: "Confirm it's you" });
  await expect(dialog.getByRole('button', { name: 'Text me a code' })).toBeVisible();
  await checkScreen(page, testInfo, 'step-up');

  backend.on('POST /auth/step-up', ok({ challengeId: 'su-1', maskedPhone: '*******678', expiresAt: LATER() }));
  await dialog.getByRole('button', { name: 'Text me a code' }).click();
  await expect(dialog.getByText(/sent to \*{7}678/)).toBeVisible();
  await expect(dialog.getByLabel('Verification code')).toBeFocused();
  backend.on('POST /auth/step-up/completion', fail(400, 'VALIDATION_ERROR', 'Invalid code'));
  await dialog.getByLabel('Verification code').fill('111111');
  await dialog.getByRole('button', { name: 'Verify' }).click();
  await expect(dialog.getByRole('alert')).toContainText('code is not correct');
  await checkScreen(page, testInfo, 'step-up-wrong-code');

  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
});
