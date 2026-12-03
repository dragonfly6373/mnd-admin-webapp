// TASK-011 browser check: order list, detail and change history at desktop and phone width (layout, overflow, axe).
import { axeViolations, expect, noSidewaysScroll, ok, openNav, signIn, test, noSavedView } from './support/backend.js';

const at = '2026-11-19T10:00:00Z';
const ROW = { id: 'ord_1', displayId: 1042, customDisplayId: null, status: 'requires_action', fulfillmentStatus: 'partially_shipped', paymentStatus: 'partially_refunded', paymentStatusSource: 'oms_reconciled', currencyCode: 'vnd', total: 12500000, itemCount: 3, salesChannelId: 'sc1', customerId: 'cus_1', createdAt: at, canceledAt: null };
const address = { firstName: 'Lan', lastName: 'Nguyen', company: 'Cong ty TNHH Thuong mai Dich vu Lan Nguyen', address1: '1*** Le Loi', address2: null, city: 'Ho Chi Minh City', province: 'HCM', provinceId: null, districtId: null, wardId: null, countryCode: 'vn', postalCode: '7****', phone: '*******789' };
const item = (n) => ({ orderItemId: `oi${n}`, lineItemId: `li${n}`, title: `Linen shirt with a rather long name ${n}`, variantTitle: 'Small / White', sku: `SHIRT-S-WHT-${n}`, productId: 'p1', variantId: `var${n}`, unitPrice: 4000000, quantity: 2, fulfilledQuantity: 2, shippedQuantity: 1, deliveredQuantity: 0, returnRequestedQuantity: 0 });
const DETAIL = {
  ...ROW, storeId: 's1', regionId: 'reg_vn', locale: 'vi-VN', version: 3, contactMasked: true, email: 'l***@example.test', shippingAddress: address, billingAddress: address,
  totals: { summaryVersion: 3, currencyCode: 'vnd', total: 12500000, merchandiseSubtotal: 12000000, merchandiseDiscount: 0, merchandiseTax: 0, shippingSubtotal: 500000, shippingDiscount: 0, shippingTax: 0, creditTotal: 0, capturedTotal: 12500000, refundedTotal: 4000000, netPaidTotal: 8500000 },
  items: [item(1), item(2), item(3)],
  shippingMethods: [{ id: 'sm1', name: 'Giao hang tiet kiem', amount: 500000, taxInclusive: true, shippingOptionId: 'so1' }],
  promotionIds: ['promo_black_friday_2026'],
  fulfillments: [{ id: 'ful_01JD8ZK3M4N5P6Q7R8S9T0V1W2', locationId: 'loc_hanoi_main', providerId: 'manual', packedAt: at, shippedAt: at, deliveredAt: null, canceledAt: null }],
};
const CHANGES = {
  orderId: 'ord_1', storeId: 's1',
  changes: [{ id: 'ch1', version: 2, changeType: 'return', status: 'confirmed', description: 'Customer returned one shirt', internalNote: 'Checked by the warehouse', createdBy: 'aid_01JD8ZK3M4N5P6Q7R8S9T0V1W2', createdAt: at, requestedBy: null, requestedAt: null, confirmedBy: 'aid_01JD8ZK3M4N5P6Q7R8S9T0V1W3', confirmedAt: at, declinedBy: null, declinedAt: null, declinedReason: null, canceledBy: null, canceledAt: null, actions: [{ id: 'a1', ordering: 1, version: 2, action: 'RETURN_ITEM', reference: 'return', referenceId: 'ret_01JD8ZK3M4N5P6Q7R8S9T0V1W4', amount: 4000000, applied: true, internalNote: null }] }],
};

test.beforeEach(({ backend }) => {
  noSavedView(backend, 'orders');
  backend.signedInWith(['s1']);
  backend.on('GET /stores/s1/orders', ok({ data: [ROW], total: 1, page: 0, limit: 20 }));
  backend.on('GET /stores/s1/orders/ord_1', ok(DETAIL));
  backend.on('GET /stores/s1/orders/ord_1/changes', ok(CHANGES));
  backend.on('GET /stores/s1/sales-channels', ok([{ id: 'sc1', name: 'Web shop', description: null, disabled: false, stockLocationIds: [] }]));
});

test('order list, detail and change history fit the screen and pass axe', async ({ page }, testInfo) => {
  await signIn(page);
  await openNav(page, 'Orders');
  await expect(page.getByRole('link', { name: '#1042' })).toBeVisible();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('orders.png'), fullPage: true });
  expect(await axeViolations(page)).toEqual([]);

  await page.getByRole('link', { name: '#1042' }).click();
  await expect(page.getByRole('heading', { name: 'Order #1042', level: 1 })).toBeVisible();
  await expect(page.getByText('Contact details are masked.')).toBeVisible();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('order.png'), fullPage: true });
  expect(await axeViolations(page)).toEqual([]);

  await page.getByRole('navigation', { name: 'Order sections' }).getByRole('link', { name: 'Change history' }).click();
  await expect(page.getByRole('heading', { name: 'Version 2: return' })).toBeVisible();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('changes.png'), fullPage: true });
  expect(await axeViolations(page)).toEqual([]);
});

test('cancel uncollected: the header action and its dialog fit the screen and pass axe (backend E08-T15)', async ({ page, backend }, testInfo) => {
  const pending = { ...DETAIL, status: 'pending', fulfillmentStatus: 'fulfilled', paymentStatus: 'unreconciled', fulfillments: [{ ...DETAIL.fulfillments[0], shippedAt: null }] };
  backend.on('GET /stores/s1/orders/ord_1', ok(pending));
  await signIn(page);
  await openNav(page, 'Orders');
  await page.getByRole('link', { name: '#1042' }).click();
  const action = page.getByRole('button', { name: 'Cancel uncollected order' });
  await expect(action).toBeVisible();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('order-cancel-action.png'), fullPage: true });

  await action.click();
  const dialog = page.getByRole('dialog', { name: 'Cancel this uncollected order?' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('textbox', { name: /Reason/ })).toBeFocused();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('order-cancel-dialog.png') });
  expect(await axeViolations(page)).toEqual([]);

  backend.on('POST /stores/s1/orders/ord_1/cancel-uncollected', ok({ ...pending, status: 'canceled', canceledAt: at }));
  await dialog.getByRole('textbox', { name: /Reason/ }).fill('Buyer never came');
  await dialog.getByRole('button', { name: 'Cancel order' }).click();
  await expect(dialog).toBeHidden();
  await expect(action).toBeHidden();
  await expect(page.getByRole('region', { name: 'Order' }).getByText('Canceled').first()).toBeVisible();
});
