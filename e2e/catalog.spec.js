// TASK-007 browser check: catalog and inventory screens at desktop and phone width (layout, overflow, axe).
import { axeViolations, expect, noSidewaysScroll, ok, openNav, signIn, test } from './support/backend.js';

const list = (rows) => ({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: rows, meta: { total: rows.length, page: 0, limit: 20 }, errors: [] }) });
const at = '2026-11-19T10:00:00Z';
const VARIANT = { id: 'var1', title: 'Small / White', sku: 'SHIRT-S-WHT', barcode: null, ean: null, upc: null, thumbnail: null, rank: 0, manageInventory: true, allowBackorder: true, weight: null, length: null, height: null, width: null, originCountry: null, hsCode: null, midCode: null, material: null, options: [{ id: 'v1', value: 'S', rank: 0 }], images: [] };
const PRODUCT = {
  id: 'p1', title: 'Linen shirt with a rather long name for small screens', handle: 'linen-shirt', subtitle: 'Summer', description: 'Breathable linen.', status: 'published', thumbnail: null,
  giftcard: false, discountable: true, weight: 180, length: null, height: null, width: null, originCountry: 'VN', hsCode: null, midCode: null, material: 'Linen',
  collectionId: 'col1', typeId: null, tagIds: [], categories: [{ id: 'c1', name: 'Shirts', handle: 'shirts', active: true, internal: false }], images: [],
  options: [{ id: 'o1', title: 'Size', exclusive: true, values: [{ id: 'v1', value: 'S', rank: 0 }, { id: 'v2', value: 'M', rank: 1 }] }],
  variants: [VARIANT], salesChannelIds: ['sc1'], createdAt: at, updatedAt: at,
};
const LEVEL = { id: 'lv1', inventoryItemId: 'it1', sku: 'SHIRT-S-WHT', title: 'Shirt S white', locationId: 'loc1', stockedQuantity: 120.5, reservedQuantity: 12, incomingQuantity: 40, availableQuantity: 108.5, overcommitted: false, createdAt: at, updatedAt: at };
const ITEM = { id: 'it1', sku: 'SHIRT-S-WHT', title: 'Shirt S white', description: null, thumbnail: null, requiresShipping: true, unitOfMeasure: 'piece', originCountry: null, hsCode: null, midCode: null, material: null, weight: 180, length: null, height: null, width: null, levels: [LEVEL, { ...LEVEL, id: 'lv2', locationId: 'loc2', stockedQuantity: 1, reservedQuantity: 3, availableQuantity: 0, overcommitted: true }], variants: [{ variantId: 'var1', productId: 'p1', requiredQuantity: 1 }], createdAt: at, updatedAt: at };

test.beforeEach(({ backend }) => {
  backend.signedInWith(['s1']);
  backend.on('GET /stores/s1/products', list([{ id: 'p1', title: PRODUCT.title, handle: 'linen-shirt', status: 'published', thumbnail: null, collectionId: 'col1', typeId: null, variantCount: 1, createdAt: at, updatedAt: at }]));
  backend.on('GET /stores/s1/products/p1', ok(PRODUCT));
  backend.on('GET /stores/s1/categories', list([{ id: 'c1', name: 'Shirts', description: '', handle: 'shirts', parentCategoryId: null, depth: 0, active: true, internal: false, rank: 0, createdAt: at, updatedAt: at }]));
  backend.on('GET /stores/s1/collections', list([{ id: 'col1', title: 'Summer', handle: 'summer', createdAt: at, updatedAt: at }]));
  backend.on('GET /stores/s1/sales-channels', ok([{ id: 'sc1', name: 'Web shop', description: null, disabled: false, stockLocationIds: ['loc1'] }]));
  backend.on('GET /stores/s1/stock-locations', list([{ id: 'loc1', name: 'Hanoi warehouse', address: null }, { id: 'loc2', name: 'Saigon shop', address: null }]));
  backend.on('GET /stores/s1/inventory-items', list([{ id: 'it1', sku: ITEM.sku, title: ITEM.title, thumbnail: null, requiresShipping: true, unitOfMeasure: 'piece', createdAt: at, updatedAt: at }]));
  backend.on('GET /stores/s1/inventory-items/it1', ok(ITEM));
});

test('product list and editor fit the screen and pass axe', async ({ page }, testInfo) => {
  await signIn(page);
  await openNav(page, 'Products');
  await page.getByRole('link', { name: PRODUCT.title }).click();
  await expect(page.getByRole('heading', { name: PRODUCT.title, level: 1 })).toBeVisible();
  await expect(page.getByRole('rowheader', { name: /Small \/ White/ })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Categories' }).getByRole('button', { name: 'Remove Shirts' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('product.png'), fullPage: true });
  await noSidewaysScroll(page);
  expect(await axeViolations(page)).toEqual([]);
});

test('inventory item: levels, the adjust dialog, and the over-reserved flag', async ({ page }, testInfo) => {
  await signIn(page);
  await openNav(page, 'Inventory items');
  await page.getByRole('link', { name: 'SHIRT-S-WHT' }).click();
  await expect(page.getByRole('rowheader', { name: 'Saigon shop' })).toBeVisible();
  await expect(page.getByText('Over-reserved')).toBeVisible();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('item.png'), fullPage: true });
  expect(await axeViolations(page)).toEqual([]);
  await page.getByRole('button', { name: 'Actions for stock at Hanoi warehouse' }).click();
  await page.getByRole('menuitem', { name: 'Adjust stock' }).click();
  const dialog = page.getByRole('dialog', { name: 'Adjust stock' });
  await expect(dialog).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: testInfo.outputPath('adjust.png') });
  expect(await axeViolations(page)).toEqual([]);
});

// TASK-008 slice 1: the variant prices drawer (backend E04-T13). Tiered rows must fit a phone without sideways
// scrolling, and a client-side error moves real focus to the summary.
const PRICES = { productId: 'p1', variantId: 'var1', priceSetId: 'ps1', prices: [
  { id: 'pr1', currencyCode: 'VND', amount: 1250000, minQuantity: null, maxQuantity: 9 },
  { id: 'pr2', currencyCode: 'VND', amount: 1100000, minQuantity: 10, maxQuantity: null },
  { id: 'pr3', currencyCode: 'USD', amount: 49.5, minQuantity: null, maxQuantity: null },
] };
const SETTINGS = { storeId: 's1', name: 'Store S1', defaultCurrencyCode: 'VND', supportedCurrencies: [{ code: 'VND', precision: 0 }, { code: 'USD', precision: 2 }], supportedLocales: ['vi-VN'], defaultRegionId: null, defaultSalesChannelId: null, defaultLocationId: null, reservationExpiryMinutes: null, incomplete: false };

test('variant prices drawer: tiers fit the screen, errors take focus, the save sends exact strings', async ({ page, backend }, testInfo) => {
  let sent = null;
  backend.on('GET /stores/s1/settings', ok(SETTINGS));
  backend.on('GET /stores/s1/products/p1/variants/var1/prices', ok(PRICES));
  backend.on('PUT /stores/s1/products/p1/variants/var1/prices', (request) => {
    sent = request.postDataJSON();
    return ok({ ...PRICES, prices: sent.prices.map((p, i) => ({ id: `pr${i + 1}`, minQuantity: null, maxQuantity: null, ...p })) });
  });
  await signIn(page);
  await openNav(page, 'Products');
  await page.getByRole('link', { name: PRODUCT.title }).click();
  await page.getByRole('button', { name: 'Actions for variant Small / White' }).click();
  await page.getByRole('menuitem', { name: 'Prices' }).click();
  const drawer = page.getByRole('dialog', { name: 'Prices for Small / White' });
  await expect(drawer.getByRole('group', { name: 'Price 3' })).toBeVisible();
  await expect(drawer.getByRole('group', { name: 'Price 3' }).getByLabel('Amount')).toHaveValue('49.50');
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('variant-prices.png'), fullPage: true });
  expect(await axeViolations(page)).toEqual([]);

  await drawer.getByRole('group', { name: 'Price 1' }).getByLabel('Amount').fill('1250000.5');
  await drawer.getByRole('button', { name: 'Save prices' }).click();
  const summary = drawer.getByRole('region', { name: 'Fix the following, then try again' });
  await expect(summary).toBeFocused();
  expect(sent).toBeNull();
  expect(await axeViolations(page)).toEqual([]);

  await drawer.getByRole('group', { name: 'Price 1' }).getByLabel('Amount').fill('1200000');
  await drawer.getByRole('button', { name: 'Save prices' }).click();
  await expect(page.getByRole('region', { name: 'Notifications' }).getByText('Prices saved')).toBeVisible();
  expect(sent).toEqual({ prices: [
    { currencyCode: 'VND', amount: '1200000', maxQuantity: '9' },
    { currencyCode: 'VND', amount: '1100000', minQuantity: '10' },
    { currencyCode: 'USD', amount: '49.50' },
  ] });
});
