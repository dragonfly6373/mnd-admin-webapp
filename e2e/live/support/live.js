import { test as base, expect } from '@playwright/test';
import { axeViolations, noSidewaysScroll } from '../../support/backend.js';
import { KEYCLOAK_URL, PASSWORD_ENV } from './dev-stack.js';

// Fixtures and helpers of the live suite (TASK-015). Plain Playwright `test`: no /api stub. The layout and axe
// helpers come from the stubbed suite's module and are not copied; its `test` fixture is never used here.

export const test = base;
export { expect };

/** One screen of evidence: no sideways scroll, a full-page screenshot in test-results/, and no axe violations. */
export async function checkScreen(page, testInfo, name) {
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: true });
  expect(await axeViolations(page), `axe on ${name}`).toEqual([]);
}

/**
 * From the app's sign-in screen, through Keycloak's login form, back to the app's /auth/callback. Labels are
 * those of Keycloak 26.8.1's default login theme (the backend pins that tag). The password comes from the
 * environment and must never reach a trace, so the live config keeps traces off.
 */
export async function keycloakSignIn(page, user) {
  const password = process.env[PASSWORD_ENV];
  if (!password) throw new Error(`${PASSWORD_ENV} is not set.`);
  await page.getByRole('button', { name: 'Continue to sign in' }).click();
  await page.waitForURL((url) => url.origin === KEYCLOAK_URL);
  await page.getByLabel('Username or email').fill(user.username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign In' }).click();
}
