// TASK-023 live check of store-owned products (backend E04-T12): the owner creates a product owned by the seeded
// store through the create form, the backend echoes `ownerStoreId`, and the detail says so. The product is deleted
// again, so the run leaves no rows behind. No phone code is spent (product writes need no step-up).
import { STORE, USERS } from './support/dev-stack.js';
import { checkScreen, expect, openNav, signInLive, test, useRole } from './support/live.js';

useRole(USERS.owner);

test('a product owned by the current store, created and deleted again', async ({ page }, testInfo) => {
  const title = `Live owned ${Date.now().toString(36)}`;
  await signInLive(page, USERS.owner);
  await openNav(page, 'Products');
  await page.getByRole('link', { name: 'New product' }).first().click();
  await page.getByRole('textbox', { name: /^Title/ }).fill(title);
  await page.getByRole('group', { name: 'Ownership' }).getByRole('radio', { name: 'Owned by this store' }).check();

  const created = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === `/api/stores/${STORE.id}/products`);
  await page.getByRole('button', { name: 'Create product' }).click();
  const response = await created;
  expect(response.status()).toBe(200);
  expect(response.request().postDataJSON().ownerStoreId).toBe(STORE.id);
  expect((await response.json()).data.ownerStoreId).toBe(STORE.id);

  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
  await expect(page.getByText('Owned by this store')).toBeVisible();
  await checkScreen(page, testInfo, 'live-product-owned');

  await page.getByRole('button', { name: 'Delete product' }).click();
  await page.getByRole('dialog', { name: `Delete ${title}?` }).getByRole('button', { name: 'Delete product' }).click();
  await expect(page.getByRole('region', { name: 'Notifications' }).getByText('Product deleted')).toBeVisible();
});
