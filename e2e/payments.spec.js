// TASK-012 browser check: an order's Payments tab and the capture dialog at desktop and phone width
// (layout, overflow, real focus, axe).
import { axeViolations, expect, ok, signIn, test } from './support/backend.js';

const at = '2026-11-19T10:00:00Z';
const ORDER = { id: 'ord_1', displayId: 1042, customDisplayId: null, status: 'pending', fulfillmentStatus: 'not_fulfilled', paymentStatus: 'unreconciled', paymentStatusSource: 'oms_reconciled', currencyCode: 'vnd', total: 12500000, itemCount: 1, salesChannelId: 'sc1', customerId: 'cus_1', createdAt: at, canceledAt: null, storeId: 's1', regionId: 'reg_vn', locale: 'vi-VN', version: 1, contactMasked: true, email: 'l***@example.test', shippingAddress: null, billingAddress: null, totals: null, items: [], shippingMethods: [], promotionIds: [], fulfillments: [] };
const op = (kind, n, overrides) => ({ id: `${kind}_01JD8ZK3M4N5P6Q7R8S9T0V1W${n}`, paymentId: 'pay_01JD8ZK3M4N5P6Q7R8S9T0V1W2', amount: 4000000, currencyCode: 'VND', status: 'succeeded', createdBy: 'aid_01JD8ZK3M4N5P6Q7R8S9T0V1W3', createdAt: at, ...overrides });
const PAYMENTS = {
  orderId: 'ord_1',
  storeId: 's1',
  collections: [{
    id: 'pc_01JD8ZK3M4N5P6Q7R8S9T0V1W1', storeId: 's1', currencyCode: 'VND', amount: 12500000, authorizedAmount: 12500000, capturedAmount: 8000000, refundedAmount: 4000000, status: 'partially_captured', codStatus: null, providerIds: ['vnpay'], createdAt: at,
    sessions: [{ id: 'ps_01JD8ZK3M4N5P6Q7R8S9T0V1W1', paymentCollectionId: 'pc_01JD8ZK3M4N5P6Q7R8S9T0V1W1', providerId: 'vnpay', amount: 12500000, currencyCode: 'VND', status: 'authorized', authorizedAt: at, paymentId: 'pay_01JD8ZK3M4N5P6Q7R8S9T0V1W2' }],
    payments: [{
      id: 'pay_01JD8ZK3M4N5P6Q7R8S9T0V1W2', paymentCollectionId: 'pc_01JD8ZK3M4N5P6Q7R8S9T0V1W1', paymentSessionId: 'ps_01JD8ZK3M4N5P6Q7R8S9T0V1W1', providerId: 'vnpay', amount: 12500000, currencyCode: 'VND', capturedAt: null, canceledAt: null, createdAt: at,
      captures: [op('cap', 1), op('cap', 2, { status: 'requires_reconciliation' })],
      refunds: [op('ref', 3, { refundReasonId: 'rr1', reasonCode: 'damaged_in_transit', note: 'The customer sent photos of a torn seam on the left sleeve' })],
    }],
  }],
};

test.beforeEach(({ backend }) => {
  backend.signedInWith(['s1']);
  backend.on('GET /stores/s1/orders', ok({ data: [ORDER], total: 1, page: 0, limit: 20 }));
  backend.on('GET /stores/s1/orders/ord_1', ok(ORDER));
  backend.on('GET /stores/s1/orders/ord_1/payments', ok(PAYMENTS));
  backend.on('GET /stores/s1/sales-channels', ok([]));
});

const openNav = async (page, name) => {
  const menu = page.getByRole('button', { name: 'Menu' });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name, exact: true }).click();
};
const noSidewaysScroll = async (page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

test('the payments tab and the capture dialog fit the screen and pass axe', async ({ page }, testInfo) => {
  await signIn(page);
  await openNav(page, 'Orders');
  await page.getByRole('link', { name: '#1042' }).click();
  await page.getByRole('navigation', { name: 'Order sections' }).getByRole('link', { name: 'Payments' }).click();
  await expect(page.getByRole('heading', { name: /^Payment 1/ })).toBeVisible();
  await expect(page.getByText('Waiting for the provider.')).toBeVisible();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('payments.png'), fullPage: true });
  expect(await axeViolations(page)).toEqual([]);

  await page.getByRole('button', { name: 'Capture payment 1' }).click();
  const dialog = page.getByRole('dialog', { name: 'Capture payment' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel(/^Amount \(VND\)/)).toBeFocused();
  await expect(dialog.getByLabel(/^Amount \(VND\)/)).toHaveValue('4500000'); // 12.500.000 − 4.000.000 captured − 4.000.000 awaiting
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('capture.png') });
  expect(await axeViolations(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: 'Capture payment 1' })).toBeFocused();
});
