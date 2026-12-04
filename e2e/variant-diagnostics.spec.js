// TASK-045 browser check (store E04-T11): the "Check sellability" drawer on a product's variant row at desktop and phone width
// (layout, overflow, real focus, axe): the drawer opens inside the viewport and sends nothing until the button is pressed.
import { axeViolations, expect, noSavedView, noSidewaysScroll, ok, openNav, signIn, test } from './support/backend.js';

const list = (rows) => ({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: rows, meta: { total: rows.length, page: 0, limit: 20 }, errors: [] }) });
const at = '2026-11-19T10:00:00Z';
const VARIANT = { id: 'var1', title: 'Small / White', sku: 'SHIRT-S-WHT', barcode: null, ean: null, upc: null, thumbnail: null, rank: 0, manageInventory: true, allowBackorder: false, weight: null, length: null, height: null, width: null, originCountry: null, hsCode: null, midCode: null, material: null, options: [], images: [] };
const PRODUCT = {
  id: 'p1', title: 'Linen shirt with a rather long name for small screens', handle: 'linen-shirt', subtitle: null, description: null, status: 'published', thumbnail: null, giftcard: false, discountable: true,
  weight: null, length: null, height: null, width: null, originCountry: null, hsCode: null, midCode: null, material: null, collectionId: null, typeId: null, tagIds: [], categories: [], images: [], options: [],
  variants: [VARIANT], salesChannelIds: ['sc1'], ownerStoreId: null, createdAt: at, updatedAt: at,
};
const check = (code, status = 'OK', reason = null) => ({ code, status, reason });
const RESULT = {
  productId: 'p1', variantId: 'var1', channelId: 'sc1', regionId: 'reg_vn', sellable: false,
  checks: [check('productPublished'), check('variantActive'), check('channelAvailable'), check('variantInChannel'), check('stock', 'FAILED', 'noStockAtChannelLocations'), check('shippingProfile', 'UNAVAILABLE', 'dependencyUnavailable'), check('priceSetActive'), check('priceInRegion', 'FAILED', 'noPriceInRegionCurrency')],
  stock: [{ locationId: 'loc_hanoi_main_warehouse_long_identifier', inventoryManaged: true, backorderAllowed: false, availableQuantity: 0 }],
  price: null,
};

test.beforeEach(({ backend }) => {
  noSavedView(backend, 'products');
  backend.signedInWith(['s1']);
  backend.on('GET /stores/s1/products', list([{ id: 'p1', title: PRODUCT.title, handle: 'linen-shirt', status: 'published', thumbnail: null, collectionId: null, typeId: null, variantCount: 1, createdAt: at, updatedAt: at }]));
  backend.on('GET /stores/s1/products/p1', ok(PRODUCT));
  backend.on('GET /stores/s1/categories', list([]));
  backend.on('GET /stores/s1/collections', list([]));
  backend.on('GET /stores/s1/sales-channels', ok([{ id: 'sc1', name: 'Web shop', description: null, disabled: false, stockLocationIds: ['loc_hanoi_main_warehouse_long_identifier'] }]));
  backend.on('GET /regions', ok([{ regionId: 'reg_vn', name: 'Vietnam', currencyCode: 'VND', currencyPrecision: 0, automaticTaxes: false, enabledPaymentProviderIds: [] }]));
  backend.on('GET /stores/s1/stock-locations/loc_hanoi_main_warehouse_long_identifier', ok({ id: 'loc_hanoi_main_warehouse_long_identifier', name: 'Hanoi main warehouse, Long Bien district', address: null }));
  backend.on('GET /stores/s1/settings', ok({ storeId: 's1', name: 'Store S1', defaultCurrencyCode: 'VND', supportedCurrencies: [], supportedLocales: [], defaultRegionId: null, defaultSalesChannelId: null, defaultLocationId: null, reservationExpiryMinutes: null, incomplete: false }));
});

test('the sellability drawer fits the screen, sends nothing until asked, and passes axe', async ({ page, backend }, testInfo) => {
  await signIn(page);
  await openNav(page, 'Products');
  await page.getByRole('link', { name: PRODUCT.title }).click();
  await page.getByRole('button', { name: 'Actions for variant Small / White' }).click();
  await page.getByRole('menuitem', { name: 'Check sellability' }).click();
  const drawer = page.getByRole('dialog', { name: 'Sellability of Small / White' });
  await expect(drawer).toBeInViewport();
  await drawer.getByLabel('Sales channel').selectOption('sc1');
  await drawer.getByLabel('Region').selectOption('reg_vn');
  backend.on('GET /stores/s1/products/p1/variants/var1/diagnostics', ok(RESULT));
  await drawer.getByRole('button', { name: 'Check sellability' }).click();
  await expect(drawer.getByText('Not sellable')).toBeVisible();
  await expect(drawer.getByText('Could not be checked').first()).toBeVisible();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('diagnostics.png') });
  expect(await axeViolations(page)).toEqual([]);
});
