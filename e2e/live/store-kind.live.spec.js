// TASK-026 live check of the store kind (backend E03-T15): the seeded store's summary answers `kind: "standard"`,
// and the app renders it as an ordinary store: no stall profile entry, the shared ownership choice open, the checkout
// defaults editable. Reads only, so no rows are written and no phone code is spent. The seed has no market stall, so
// the stall side is covered by the stubbed tests (App.store-kind.test.jsx, e2e/store-kind.spec.js).
import { STORE, USERS } from './support/dev-stack.js';
import { checkScreen, dataOf, expect, openNav, signInLive, test, useRole } from './support/live.js';

useRole(USERS.owner);

test('the seeded store is standard, so it lists no stall profile and offers a shared product', async ({ page }, testInfo) => {
  const summary = page.waitForResponse((r) => r.request().method() === 'GET' && new URL(r.url()).pathname === `/api/stores/${STORE.id}`);
  await signInLive(page, USERS.owner);
  const response = await summary;
  expect(response.status()).toBe(200);
  expect((await dataOf(response)).kind).toBe('standard');

  await openNav(page, 'Store');
  const settingsNav = page.getByRole('navigation', { name: 'Settings' });
  await expect(settingsNav.getByRole('link', { name: 'Sales channels' })).toBeVisible();
  await expect(settingsNav.getByRole('link', { name: 'Stall profile' })).toHaveCount(0);
  await expect(page.getByLabel('Default region')).toBeEnabled();
  await expect(page.getByText(/This store is a market stall/)).toHaveCount(0);
  await checkScreen(page, testInfo, 'live-standard-settings');

  await openNav(page, 'Products');
  await page.getByRole('link', { name: 'New product' }).first().click();
  await expect(page.getByRole('group', { name: 'Ownership' }).getByRole('radio', { name: 'Shared with every store' })).toBeEnabled();
});
