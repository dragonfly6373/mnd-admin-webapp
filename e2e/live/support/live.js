import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test as base, expect } from '@playwright/test';
import { axeViolations, noSidewaysScroll, openNav } from '../../support/backend.js';
import { KEYCLOAK_URL, PASSWORD_ENV, adminTotpSecret, mailpitCode, phoneCodeWait } from './dev-stack.js';
import { nextTotp } from './totp.js';

// Fixtures and helpers of the live suite (TASK-015). Plain Playwright `test`: no /api stub. The layout and axe
// helpers come from the stubbed suite's module and are not copied; its `test` fixture is never used here.

export const test = base;
export { expect, openNav };

/**
 * Stored browser state per role, written by the setup project (`roles.setup.js`) and kept between runs. It is
 * not under test-results/, because Playwright empties that folder at the start of every run, and each new device
 * costs a phone code (ADR-029: 2 per 5 minutes, 5 per day, per phone). The folder is gitignored. Its files hold
 * a trusted-device token and a Keycloak SSO cookie for a local test user: never attach them to a report.
 */
export const STATE_DIR = fileURLToPath(new URL('../.state/', import.meta.url));
export const statePath = (role) => `${STATE_DIR}${role}.json`;
/** The last TOTP step used by this suite (a number, not a secret). See `nextTotp`. */
const TOTP_COUNTER = `${STATE_DIR}platformAdmin.totp-counter`;

/** Starts a spec from a role's stored state: its trusted device and its Keycloak session. */
export const useRole = (user) => test.use({ storageState: statePath(user.role) });

/** One screen of evidence: no sideways scroll, a full-page screenshot in test-results/, and no axe violations. */
export async function checkScreen(page, testInfo, name) {
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: true });
  expect(await axeViolations(page), `axe on ${name}`).toEqual([]);
}

/**
 * Fills Keycloak's login form, which the browser is already on. Labels are those of Keycloak 26.8.1's default
 * login theme (the backend pins that tag). The password comes from the environment and must never reach a
 * trace, so the live config keeps traces off.
 */
async function fillKeycloakForm(page, user) {
  const password = process.env[PASSWORD_ENV];
  if (!password) throw new Error(`${PASSWORD_ENV} is not set.`);
  await page.getByLabel('Username or email').fill(user.username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign In' }).click();
}

/** From the app's sign-in screen, through Keycloak's login form, back to the app's /auth/callback. */
export async function keycloakSignIn(page, user) {
  await page.getByRole('button', { name: 'Continue to sign in' }).click();
  await page.waitForURL((url) => url.origin === KEYCLOAK_URL);
  await fillKeycloakForm(page, user);
}

const isApiPost = (path) => (r) => r.request().method() === 'POST' && new URL(r.url()).pathname === `/api${path}`;
const dashboard = (page) => page.getByRole('heading', { level: 1, name: 'Dashboard' });

/** The data of an API answer (the envelope's `data`). Only IDs and states are read from it, never logged. */
export const dataOf = async (response) => (await response.json())?.data ?? {};

/**
 * Opens the app, starts the real sign-in and resolves with the `POST /auth/login` answer. With a stored Keycloak
 * session the IdP redirects straight back; otherwise its form is filled.
 */
export async function startSignIn(page, user) {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
  const login = page.waitForResponse(isApiPost('/auth/login'), { timeout: 30_000 });
  await page.getByRole('button', { name: 'Continue to sign in' }).click();
  const form = page.getByLabel('Username or email');
  const first = await Promise.race([form.waitFor({ timeout: 30_000 }).then(() => 'form', () => 'none'), login.then(() => 'login')]);
  if (first === 'form') await fillKeycloakForm(page, user);
  const answer = await login;
  expect(answer.status(), `POST /auth/login for ${user.username}`).toBe(200);
  return answer;
}

/**
 * The real browser sign-in (`startSignIn`), finished with whatever the backend asks for, up to the Dashboard:
 * - `DEVICE_VERIFICATION_PENDING`: "Send code", the code from Mailpit for that challenge, "Verify".
 * - `MFA_PENDING` (platform admin): a TOTP code for a step not used before (`nextTotp`).
 * `onScreen(name)` is called on each intermediate screen, for evidence. Resolves with the login state.
 */
export async function signInLive(page, user, { onScreen = async () => {} } = {}) {
  const { state } = await dataOf(await startSignIn(page, user));

  if (state === 'DEVICE_VERIFICATION_PENDING') {
    await expect(page.getByRole('heading', { level: 1, name: 'Verify this device' })).toBeVisible();
    await onScreen('device');
    const sent = page.waitForResponse(isApiPost('/auth/device-verification'));
    await page.getByRole('button', { name: 'Send code' }).click();
    const request = await sent;
    expect(request.status(), 'POST /auth/device-verification').toBe(200);
    const code = await mailpitCode(user, (await dataOf(request)).challengeId);
    await expect(page.getByLabel('Verification code')).toBeFocused();
    await onScreen('device-code');
    await page.getByLabel('Verification code').fill(code);
    await page.getByRole('button', { name: 'Verify' }).click();
  } else if (state === 'MFA_PENDING') {
    await expect(page.getByRole('heading', { level: 1, name: 'Two-step verification' })).toBeVisible();
    await onScreen('mfa');
    await page.getByLabel('Authentication code').fill(await adminTotp());
    await page.getByRole('button', { name: 'Verify' }).click();
  } else {
    expect(state, `login state for ${user.username}`).toBe('AUTHENTICATED');
  }
  await expect(dashboard(page)).toBeVisible();
  return state;
}

/** A fresh TOTP code for the platform admin (secret read at run time, never logged). */
export function adminTotp() {
  mkdirSync(STATE_DIR, { recursive: true });
  return nextTotp(adminTotpSecret(), { counterFile: TOTP_COUNTER });
}

/**
 * Completes the open "Confirm it's you" dialog by phone: "Text me a code", the code from Mailpit for the returned
 * challenge, "Verify". Each call spends one of the user's phone codes (ADR-029 limits). Before asking, it waits
 * until the backend will issue the code (`phoneCodeWait`), and records the wait as a `phone-code-wait`
 * annotation; a spec with more than two step-ups per phone needs a test timeout that covers the 5-minute window.
 */
export async function stepUpByPhone(page, user, { onScreen = async () => {} } = {}) {
  const dialog = page.getByRole('dialog', { name: "Confirm it's you" });
  await expect(dialog.getByRole('button', { name: 'Text me a code' })).toBeVisible();
  const wait = await phoneCodeWait(user, 'STEP_UP');
  if (wait) {
    test.info().annotations.push({ type: 'phone-code-wait', description: `${user.role}: ${Math.ceil(wait / 1000)} s` });
    await page.waitForTimeout(wait);
  }
  const sent = page.waitForResponse(isApiPost('/auth/step-up'));
  await dialog.getByRole('button', { name: 'Text me a code' }).click();
  const request = await sent;
  expect(request.status(), 'POST /auth/step-up').toBe(200);
  const code = await mailpitCode(user, (await dataOf(request)).challengeId);
  await expect(dialog.getByLabel('Verification code')).toBeFocused();
  await onScreen('step-up-code');
  await dialog.getByLabel('Verification code').fill(code);
  await dialog.getByRole('button', { name: 'Verify' }).click();
  await expect(dialog).toBeHidden();
}
