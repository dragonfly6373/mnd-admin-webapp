// TASK-026 browser check: a market stall's read-only shared data, its owned-only product create, the links drawer
// that leads with "New item for this variant", the inventory pointer, and the read-only checkout defaults and sales
// channels, at desktop and phone width (layout, overflow, axe with colour contrast). A standard store does not list
// the stall profile. Behaviour is covered in Vitest (App.store-kind.test.jsx, App.localmarket.test.jsx).
import { axeViolations, expect, noSidewaysScroll, ok, openNav, paged, signIn, test, noSavedView } from './support/backend.js';

const at = '2026-11-27T10:00:00Z';
const VARIANT = { id: 'var1', title: 'Jar 200 g', sku: 'JAM-200', barcode: null, ean: null, upc: null, thumbnail: null, rank: 0, manageInventory: true, allowBackorder: false, weight: null, length: null, height: null, width: null, originCountry: null, hsCode: null, midCode: null, material: null, options: [], images: [] };
const PRODUCT = {
  id: 'p1', title: 'Mango jam from the Riverside market, small batch', handle: 'mango-jam', subtitle: null, description: null, status: 'published', thumbnail: null,
  giftcard: false, discountable: true, weight: null, length: null, height: null, width: null, originCountry: null, hsCode: null, midCode: null, material: null,
  collectionId: null, typeId: null, ownerStoreId: null, tagIds: [], categories: [], images: [], options: [], variants: [VARIANT], salesChannelIds: [], createdAt: at, updatedAt: at,
};
const SETTINGS = {
  storeId: 's1', name: 'Store S1', defaultCurrencyCode: 'VND', supportedCurrencies: [{ code: 'VND', precision: 0 }], supportedLocales: ['vi-VN'],
  defaultRegionId: 'reg_vn', defaultSalesChannelId: 'sc_cluster', defaultLocationId: 'loc_cluster', reservationExpiryMinutes: 15, incomplete: false,
};
const CHANNELS = [{ id: 'sc_cluster', name: 'Riverside cluster', description: 'Local market', disabled: false, stockLocationIds: ['loc_cluster'] }];
const STALL = { storeKinds: { s1: 'market_stall' } };

async function checkScreen(page, testInfo, name, { fullPage = true } = {}) {
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage });
  expect(await axeViolations(page), `axe on ${name}`).toEqual([]);
}

test.beforeEach(({ backend }) => {
  noSavedView(backend, 'products');
  backend.on('GET /stores/s1/products', paged([{ id: 'p1', title: PRODUCT.title, handle: 'mango-jam', status: 'published', thumbnail: null, collectionId: null, typeId: null, variantCount: 1, createdAt: at, updatedAt: at }]));
  backend.on('GET /stores/s1/products/p1', ok(PRODUCT));
  backend.on('GET /stores/s1/categories', paged([]));
  backend.on('GET /stores/s1/collections', paged([]));
  backend.on('GET /stores/s1/sales-channels', ok(CHANNELS));
  backend.on('GET /stores/s1/stock-locations', paged([{ id: 'loc_cluster', name: 'Riverside pickup point', address: null }]));
  backend.on('GET /stores/s1/stock-locations/loc_cluster', ok({ id: 'loc_cluster', name: 'Riverside pickup point' }));
  backend.on('GET /stores/s1/inventory-items', paged([]));
  backend.on('GET /stores/s1/settings', ok(SETTINGS));
  backend.on('GET /stores/s1/rating-summary', ok({ storeId: 's1', ratingCount: 0, averageRating: '0.00', ratingCounts: {} }));
  backend.on('GET /regions', ok([{ regionId: 'reg_vn', name: 'Vietnam', currencyCode: 'VND', currencyPrecision: 0, automaticTaxes: false, enabledPaymentProviderIds: [] }]));
});

test('catalog in a market stall: owned-only create, shared product read-only, links lead with a new item', async ({ page, backend }, testInfo) => {
  backend.signedInWith(['s1'], STALL);
  await signIn(page);
  await openNav(page, 'Products');
  await page.getByRole('link', { name: 'New product' }).first().click();
  const ownership = page.getByRole('group', { name: 'Ownership' });
  await expect(ownership.getByRole('radio', { name: 'Shared with every store' })).toBeDisabled();
  await expect(ownership.getByRole('radio', { name: 'Owned by this store' })).toBeChecked();
  await checkScreen(page, testInfo, 'stall-new-product');

  await openNav(page, 'Products');
  await page.getByRole('link', { name: PRODUCT.title }).click();
  await expect(page.getByText(/This product is shared by every store. A market stall cannot change shared products/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save product' })).toHaveCount(0);
  await checkScreen(page, testInfo, 'stall-shared-product');

  backend.on('GET /stores/s1/products/p1', ok({ ...PRODUCT, ownerStoreId: 's1' }));
  backend.on('GET /stores/s1/products/p1/variants/var1/inventory-items', ok({ productId: 'p1', variantId: 'var1', manageInventory: true, sellable: false, items: [] }));
  await signIn(page); // a new page load; the owned product is read again
  await openNav(page, 'Products');
  await page.getByRole('link', { name: PRODUCT.title }).click();
  await page.getByRole('button', { name: 'Actions for variant Jar 200 g' }).click();
  await page.getByRole('menuitem', { name: 'Inventory items' }).click();
  const drawer = page.getByRole('dialog', { name: 'Inventory items for Jar 200 g' });
  await expect(drawer.getByText(/This store is a market stall: it can link only items made for its own products/)).toBeVisible();
  await expect(drawer.getByRole('button', { name: 'New item for this variant' })).toBeVisible();
  await checkScreen(page, testInfo, 'stall-owned-links', { fullPage: false }); // a drawer is fixed to the viewport
  await page.keyboard.press('Escape');

  await openNav(page, 'Inventory items');
  await expect(page.getByText(/Items not linked to a product are shared, so a market stall cannot create them here/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'New inventory item' })).toHaveCount(0);
  await checkScreen(page, testInfo, 'stall-inventory-items');
});

test('settings in a market stall: read-only checkout defaults and sales channels, stall profile listed', async ({ page, backend }, testInfo) => {
  backend.signedInWith(['s1'], STALL);
  await signIn(page);
  await openNav(page, 'Store');
  await expect(page.getByText(/This store is a market stall. It keeps the default region, sales channel and stock location/)).toBeVisible();
  await expect(page.getByLabel('Default sales channel')).toBeDisabled();
  await expect(page.getByLabel('Add currencies')).toBeEnabled();
  await expect(page.getByRole('navigation', { name: 'Settings' }).getByRole('link', { name: 'Stall profile' })).toBeVisible();
  await checkScreen(page, testInfo, 'stall-settings');

  await page.getByRole('navigation', { name: 'Settings' }).getByRole('link', { name: 'Sales channels' }).click();
  await expect(page.getByText(/This store is a market stall. Sales channels are shared by every store/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'New sales channel' })).toHaveCount(0);
  await checkScreen(page, testInfo, 'stall-sales-channels');
});

test('a standard store does not list the stall profile, and the page sends no request', async ({ page, backend }, testInfo) => {
  backend.signedInWith(['s1']);
  await signIn(page);
  await openNav(page, 'Store');
  const settingsNav = page.getByRole('navigation', { name: 'Settings' });
  await expect(settingsNav.getByRole('link', { name: 'Sales channels' })).toBeVisible();
  await expect(settingsNav.getByRole('link', { name: 'Stall profile' })).toHaveCount(0);

  // The entry is not listed, so open the route in the app (a page load would sign out: tokens live in memory).
  await page.evaluate(() => {
    window.history.pushState({}, '', '/settings/stall');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await expect(page.getByText('This store is not a market stall')).toBeVisible();
  expect(backend.calls.filter((key) => key === 'GET /stores/s1/local-market/stall')).toHaveLength(0);
  await checkScreen(page, testInfo, 'standard-stall-page');
});
