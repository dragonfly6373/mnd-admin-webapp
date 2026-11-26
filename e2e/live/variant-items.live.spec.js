// TASK-024 live check of an owned inventory item (backend E04-T12 Q1, E04-T10): the owner creates a product owned by
// the seeded store with one variant, then "New item for this variant" creates an item already linked to it. The backend
// echoes the link, the drawer reads it back, and the run deletes the item and the product again, so it leaves no live
// rows. No phone code is spent (catalog and inventory writes need no step-up).
import { STORE, USERS } from './support/dev-stack.js';
import { checkScreen, dataOf, expect, openNav, signInLive, test, useRole } from './support/live.js';

useRole(USERS.owner);

const isPost = (path) => (r) => r.request().method() === 'POST' && new URL(r.url()).pathname === `/api/stores/${STORE.id}${path}`;

test('an item created for a variant of an owned product is linked to it', async ({ page }, testInfo) => {
  const tag = Date.now().toString(36);
  const title = `Live jam ${tag}`;
  const sku = `LIVE-PULP-${tag}`.toUpperCase();
  await signInLive(page, USERS.owner);
  await openNav(page, 'Products');
  await page.getByRole('link', { name: 'New product' }).first().click();
  await page.getByRole('textbox', { name: /^Title/ }).fill(title);
  await page.getByRole('group', { name: 'Ownership' }).getByRole('radio', { name: 'Owned by this store' }).check();
  const productCreated = page.waitForResponse(isPost('/products'));
  await page.getByRole('button', { name: 'Create product' }).click();
  const product = await dataOf(await productCreated);
  expect(product.ownerStoreId).toBe(STORE.id);
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();

  await page.getByRole('button', { name: 'Add variant' }).first().click();
  const variantDrawer = page.getByRole('dialog', { name: /variant/i });
  await variantDrawer.getByRole('textbox', { name: /^Title/ }).fill('Jar');
  await variantDrawer.getByRole('button', { name: 'Add variant' }).click();
  await expect(variantDrawer).toBeHidden();

  await page.getByRole('button', { name: 'Actions for variant Jar' }).click();
  await page.getByRole('menuitem', { name: 'Inventory items' }).click();
  const drawer = page.getByRole('dialog', { name: 'Inventory items for Jar' });
  await expect(drawer.getByText('No items linked. Saving an empty list removes every link.')).toBeVisible();
  await drawer.getByRole('button', { name: 'New item for this variant' }).click();
  const form = page.getByRole('dialog', { name: 'New item for Jar' }); // the same drawer, retitled
  await form.getByRole('textbox', { name: /^Quantity per unit/ }).fill('0.25');
  await form.getByRole('textbox', { name: 'SKU' }).fill(sku);
  await form.getByRole('textbox', { name: 'Title' }).fill('Mango pulp');
  const itemCreated = page.waitForResponse(isPost('/inventory-items'));
  await form.getByRole('button', { name: 'Create item' }).click();
  const response = await itemCreated;
  expect(response.status()).toBe(200);
  expect(response.request().postDataJSON().variant).toEqual({ productId: product.id, variantId: expect.any(String), requiredQuantity: '0.25' });
  const item = await dataOf(response);
  expect(item.variants).toEqual([expect.objectContaining({ productId: product.id })]);
  expect(Number(item.variants[0].requiredQuantity)).toBe(0.25);

  // Read back through E04-T10.
  await expect(drawer.getByRole('rowheader', { name: `${sku} · Mango pulp` })).toBeVisible();
  await expect(drawer.getByRole('textbox', { name: `Quantity of ${sku} · Mango pulp` })).toHaveValue('0.25');
  await checkScreen(page, testInfo, 'live-variant-linked-item');
  await drawer.getByRole('button', { name: 'Cancel' }).click();

  // Clean up: the item first (deleting the product would leave it shared), then the product.
  await openNav(page, 'Inventory items');
  await page.getByRole('searchbox', { name: 'Search' }).fill(sku);
  await page.getByRole('link', { name: new RegExp(sku) }).click();
  await page.getByRole('button', { name: 'Delete item' }).click();
  await page.getByRole('dialog', { name: /^Delete / }).getByRole('button', { name: 'Delete item' }).click();
  await expect(page.getByRole('region', { name: 'Notifications' }).getByText(/deleted/i)).toBeVisible();
  await openNav(page, 'Products');
  await page.getByRole('link', { name: title }).click();
  await page.getByRole('button', { name: 'Delete product' }).click();
  await page.getByRole('dialog', { name: `Delete ${title}?` }).getByRole('button', { name: 'Delete product' }).click();
  await expect(page.getByRole('region', { name: 'Notifications' }).getByText('Product deleted')).toBeVisible();
});
