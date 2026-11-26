// TASK-015 live check of catalog and inventory (TASK-007) on the seeded rows: products and variants, an inventory
// item's level, and a stock adjustment sent with the stocked quantity on screen (expectedStockedQuantity).
// The owner adds one unit and removes it again, so the seeded level ends where it started.
import { SEED_CATALOG, STORE, USERS } from './support/dev-stack.js';
import { checkScreen, expect, openNav, signInLive, test, useRole } from './support/live.js';

useRole(USERS.owner);

test('seeded products and variants', async ({ page }, testInfo) => {
  await signInLive(page, USERS.owner);
  await openNav(page, 'Products');
  for (const title of [SEED_CATALOG.product.title, ...SEED_CATALOG.otherProducts]) await expect(page.getByRole('link', { name: title })).toBeVisible();
  await checkScreen(page, testInfo, 'live-products');

  await page.getByRole('link', { name: SEED_CATALOG.product.title }).click();
  await expect(page.getByRole('heading', { level: 1, name: SEED_CATALOG.product.title })).toBeVisible();
  for (const variant of SEED_CATALOG.product.variants) await expect(page.getByRole('rowheader', { name: new RegExp(variant) })).toBeVisible();
  await checkScreen(page, testInfo, 'live-product');
});

test('an inventory level, adjusted up and back down with the quantity on screen', async ({ page }, testInfo) => {
  await signInLive(page, USERS.owner);
  await openNav(page, 'Inventory items');
  await page.getByRole('link', { name: SEED_CATALOG.inventoryItem.sku }).click();
  await expect(page.getByRole('rowheader', { name: STORE.location.name })).toBeVisible();
  await checkScreen(page, testInfo, 'live-inventory-item');

  const bodies = [];
  page.on('request', (r) => {
    if (r.method() === 'POST' && /\/api\/stores\/[^/]+\/inventory-items\/[^/]+\/levels\/[^/]+\/adjustments$/.test(new URL(r.url()).pathname)) bodies.push(r.postDataJSON());
  });
  const adjust = async (direction, reason) => {
    await page.getByRole('button', { name: `Actions for stock at ${STORE.location.name}` }).click();
    await page.getByRole('menuitem', { name: 'Adjust stock' }).click();
    const dialog = page.getByRole('dialog', { name: 'Adjust stock' });
    await dialog.getByRole('radio', { name: direction }).check();
    await dialog.getByLabel('Amount').fill('1');
    await dialog.getByLabel('Reason').selectOption({ label: reason });
    if (direction === 'Add stock') await checkScreen(page, testInfo, 'live-adjust-dialog');
    await dialog.getByRole('button', { name: 'Record change' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('region', { name: 'Notifications' }).getByText('Stock adjusted').last()).toBeVisible();
  };
  await adjust('Add stock', 'Received');
  await adjust('Remove stock', 'Count correction');

  expect(bodies).toHaveLength(2);
  // Each change carries the stocked quantity the screen showed; the second one sees the first one's result.
  const [up, down] = bodies;
  expect(up.expectedStockedQuantity).toEqual(expect.any(String));
  expect(Number(down.expectedStockedQuantity)).toBe(Number(up.expectedStockedQuantity) + 1);
});
