// TASK-011 browser check (backend E09-T06, E09-T08, E09-T11): the fulfillment list, one fulfillment with its header
// actions and the ship confirmation, an order's Fulfillments tab with the plan drawer, a pickup's handoff, the providers
// by location, and the shipping profiles page, at desktop and phone width (layout, overflow, real focus, axe). Long IDs
// and names on purpose.
import { axeViolations, expect, noSavedView, noSidewaysScroll, ok, openNav, paged, signIn, test } from './support/backend.js';

const at = '2026-11-27T08:00:00Z';
const FUL_ID = 'ful_01JD8ZK3M4N5P6Q7R8S9T0V1W2';
const ful = (overrides = {}) => ({
  id: FUL_ID, orderId: 'ord_1', storeId: 's1', locationId: 'loc_hanoi_main', providerId: 'ghtk_express_delivery', shippingOptionId: 'so_01JD8ZK3M4N5P6Q7R8S9T0V1W3',
  status: 'PACKED', packedAt: at, shippedAt: null, deliveredAt: null, canceledAt: null,
  items: [
    { id: 'fi1', lineItemId: 'li1', title: 'Linen shirt with a rather long name for a narrow screen', sku: 'SHIRT-S-WHT-0001', barcode: '8930000000011', quantity: 2 },
    { id: 'fi2', lineItemId: 'li2', title: 'Tote bag', sku: 'TOTE', barcode: null, quantity: '1.5' },
  ],
  ...overrides,
});
const item = (n, fulfilled) => ({ orderItemId: `oi${n}`, lineItemId: `li${n}`, title: `Linen shirt with a rather long name ${n}`, variantTitle: 'Small / White', sku: `SHIRT-S-WHT-${n}`, productId: 'p1', variantId: `v${n}`, unitPrice: 4000000, quantity: 2, fulfilledQuantity: fulfilled, shippedQuantity: 0, deliveredQuantity: 0, returnRequestedQuantity: 0 });
const ORDER = {
  id: 'ord_1', storeId: 's1', displayId: 1042, customDisplayId: null, status: 'pending', fulfillmentStatus: 'partially_fulfilled', paymentStatus: 'unreconciled', paymentStatusSource: 'oms_reconciled',
  currencyCode: 'vnd', total: 12500000, itemCount: 3, regionId: 'reg_vn', locale: 'vi-VN', salesChannelId: null, customerId: null, version: 1, createdAt: at, canceledAt: null,
  contactMasked: true, email: null, shippingAddress: null, billingAddress: null, totals: null, promotionIds: [], fulfillmentMode: 'DELIVERY', buyerNote: null,
  items: [item(1, 2), item(2, 0), item(3, 1)],
  shippingMethods: [{ id: 'sm1', name: 'Giao hang tiet kiem', amount: 500000, taxInclusive: true, shippingOptionId: 'so_01JD8ZK3M4N5P6Q7R8S9T0V1W3', providerId: 'ghtk_express_delivery' }],
  fulfillments: [{ id: FUL_ID, locationId: 'loc_hanoi_main', providerId: 'ghtk_express_delivery', packedAt: at, shippedAt: null, deliveredAt: null, canceledAt: null }],
};
const OPTION = { id: 'so_01JD8ZK3M4N5P6Q7R8S9T0V1W3', name: 'Giao hang tiet kiem', priceType: 'FLAT', serviceZoneId: 'sz_vietnam_north_01JD8ZK3M4N5', shippingProfileId: 'sp_default', providerId: 'ghtk_express_delivery', carrierId: 'ghtk', typeCode: 'standard', typeLabel: 'Standard delivery, 2 to 4 days', defaultProfilePriority: 1 };
const LOCATIONS = [{ id: 'loc_hanoi_main', name: 'Hanoi main warehouse, Long Bien district' }, { id: 'loc_danang', name: 'Da Nang shop' }];
const page1 = (rows, limit = 20) => ok({ data: rows, total: rows.length, page: 0, limit });

test.beforeEach(({ backend }) => {
  backend.signedInWith(['s1']);
  noSavedView(backend, 'fulfillments');
  backend.on('GET /stores/s1/fulfillments', page1([ful(), ful({ id: 'ful_01JD8ZK3M4N5P6Q7R8S9T0V1W9', status: 'AWAITING_RISK_CLEARANCE' })]));
  backend.on(`GET /stores/s1/fulfillments/${FUL_ID}`, ok(ful()));
  backend.on('GET /stores/s1/stock-locations', paged(LOCATIONS, LOCATIONS.length, 0, 100));
  for (const l of LOCATIONS) backend.on(`GET /stores/s1/stock-locations/${l.id}`, ok(l));
  backend.on('GET /stores/s1/orders/ord_1', ok(ORDER));
  backend.on('GET /stores/s1/sales-channels', ok([]));
  backend.on('GET /stores/s1/settings', ok({ storeId: 's1', name: 'Store S1', defaultCurrencyCode: 'VND', supportedCurrencies: [], supportedLocales: [], defaultRegionId: null, defaultSalesChannelId: null, defaultLocationId: 'loc_hanoi_main', reservationExpiryMinutes: null, incomplete: false }));
  backend.on('GET /stores/s1/shipping-options', page1([OPTION], 100));
  backend.on('GET /stores/s1/shipping-profiles', page1([{ id: 'sp_default', name: 'Default profile for every product', type: 'DEFAULT' }], 100));
});

test('the fulfillment list, one fulfillment and its ship confirmation fit the screen and pass axe', async ({ page }, testInfo) => {
  await signIn(page);
  await openNav(page, 'Fulfillments');
  await expect(page.getByRole('link', { name: FUL_ID }).first()).toBeVisible();
  await expect(page.getByRole('table').getByText('Held for risk review')).toBeVisible();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('fulfillments.png'), fullPage: true });
  expect(await axeViolations(page)).toEqual([]);

  await page.getByRole('link', { name: FUL_ID }).first().click();
  await expect(page.getByRole('heading', { name: `Fulfillment ${FUL_ID}`, level: 1 })).toBeVisible();
  await expect(page.getByText('Hanoi main warehouse, Long Bien district')).toBeVisible();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('fulfillment.png'), fullPage: true });
  expect(await axeViolations(page)).toEqual([]);

  const ship = page.getByRole('button', { name: 'Mark shipped' });
  await ship.click();
  const dialog = page.getByRole('dialog', { name: 'Mark this fulfillment as shipped?' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused(); // the safe choice first
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('ship.png') });
  expect(await axeViolations(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(ship).toBeFocused();
});

test('an order’s Fulfillments tab and the plan drawer fit the screen and pass axe', async ({ page }, testInfo) => {
  await signIn(page);
  await openNav(page, 'Fulfillments');
  await page.getByRole('link', { name: 'ord_1' }).first().click();
  await expect(page.getByRole('heading', { name: 'Order #1042', level: 1 })).toBeVisible();
  await page.getByRole('navigation', { name: 'Order sections' }).getByRole('link', { name: 'Fulfillments' }).click();
  await expect(page.getByRole('heading', { name: 'Fulfillments of order #1042', level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: FUL_ID })).toBeVisible();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('order-fulfillments.png'), fullPage: true });
  expect(await axeViolations(page)).toEqual([]);

  const plan = page.getByRole('button', { name: 'Plan fulfillment' });
  await plan.click();
  const drawer = page.getByRole('dialog', { name: 'Plan a fulfillment' });
  await expect(drawer.getByLabel(/^Shipping method/)).toBeFocused();
  await expect(drawer.getByLabel(/^Stock location/)).toHaveValue('loc_hanoi_main');
  await expect(drawer.getByLabel(/^Quantity: Linen shirt with a rather long name 2/)).toHaveValue('2');
  await expect(drawer.getByLabel(/^Quantity: Linen shirt with a rather long name 1/)).toHaveCount(0); // already fulfilled
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('plan.png') });
  expect(await axeViolations(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
  await expect(plan).toBeFocused();
});

test('a pickup’s fulfillment and its handoff confirmation fit the screen and pass axe', async ({ page, backend }, testInfo) => {
  const pickup = ful({ providerId: 'SELF_DELIVERY', shippingOptionId: null });
  backend.on('GET /stores/s1/orders/ord_1', ok({ ...ORDER, fulfillmentMode: 'PICKUP', shippingMethods: [{ id: 'sm9', name: 'Lay tai quay', amount: 0, taxInclusive: true, shippingOptionId: null, providerId: 'SELF_DELIVERY' }] }));
  backend.on('GET /stores/s1/fulfillments', page1([pickup]));
  backend.on(`GET /stores/s1/fulfillments/${FUL_ID}`, ok(pickup));
  await signIn(page);
  await openNav(page, 'Fulfillments');
  await page.getByRole('link', { name: 'ord_1' }).first().click();
  await page.getByRole('navigation', { name: 'Order sections' }).getByRole('link', { name: 'Fulfillments' }).click();
  await expect(page.getByText('The buyer collects this order.')).toBeVisible();
  await page.getByRole('link', { name: FUL_ID }).click();
  await expect(page.getByText('Ready for pickup.')).toBeVisible();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('pickup.png'), fullPage: true });
  expect(await axeViolations(page)).toEqual([]);

  const handoff = page.getByRole('button', { name: 'Hand over to buyer' });
  await handoff.click();
  const dialog = page.getByRole('dialog', { name: 'Hand this order over to the buyer?' });
  await expect(dialog.getByText(/If the buyer pays cash on delivery/)).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('handoff.png') });
  expect(await axeViolations(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(handoff).toBeFocused();
});

test('the providers by location fit the screen and pass axe', async ({ page, backend }, testInfo) => {
  backend.on('GET /stores/s1/stock-locations/loc_hanoi_main/fulfillment-providers', ok([{ id: 'SELF_DELIVERY', isSelfDelivery: true }, { id: 'ghtk_express_delivery', isSelfDelivery: false }]));
  backend.on('GET /stores/s1/stock-locations/loc_danang/fulfillment-providers', ok([]));
  await signIn(page);
  await openNav(page, 'Fulfillment providers');
  await expect(page.getByText('ghtk_express_delivery')).toBeVisible();
  await expect(page.getByText('No enabled provider.')).toBeVisible();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('providers.png'), fullPage: true });
  expect(await axeViolations(page)).toEqual([]);
});

test('the shipping profiles page fits the screen and passes axe', async ({ page }, testInfo) => {
  await signIn(page);
  await openNav(page, 'Shipping profiles');
  await expect(page.getByText('Standard delivery, 2 to 4 days')).toBeVisible();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('shipping.png'), fullPage: true });
  expect(await axeViolations(page)).toEqual([]);
});
