// TASK-048 browser check: the stall payee account form and the "Confirm transfer received" dialog at desktop and phone
// width (layout, overflow, real focus, axe). Strict stubs: a call without an answer fails the test.
import { axeViolations, expect, noSidewaysScroll, ok, openNav, signIn, test, noSavedView } from './support/backend.js';

const at = '2026-12-04T10:00:00Z';
const NOTICE = 'The account number and account holder name you save are shown to the buyers of your orders, in the VietQR code and the transfer instructions, so they can pay you directly. A change applies only to new orders.';
const PAYEE = { storeId: 's1', account: { bankBin: '970436', bankName: 'Vietcombank', accountNumber: '0123456789', accountName: 'NGUYEN VAN A', updatedAt: at }, consentNoticeCode: 'payment.payee.shownToBuyers', consentNotice: NOTICE };
const STALL = { id: 'st2', clusterId: 'clu1', applicantAuthIdentityId: 'auth_1', displayName: 'Cơm tấm 7', buildingBlock: 'Block A2', unitLabel: 'Unit 04.12', offersSelfDelivery: false, offersPickup: true, defaultOpening: '06:00:00', defaultClosing: '21:00:00', verificationStatus: 'VERIFIED', reviewReason: null, reviewedAt: at, storeId: 's1', stockLocationId: 'sloc_1', selfDeliveryFee: null, version: 2, createdAt: at, updatedAt: at };
const ORDER = { id: 'ord_1', displayId: 1042, customDisplayId: null, status: 'pending', fulfillmentStatus: 'not_fulfilled', paymentStatus: 'unreconciled', paymentStatusSource: 'oms_reconciled', currencyCode: 'vnd', total: 150000, itemCount: 1, salesChannelId: 'sc1', customerId: 'cus_1', createdAt: at, canceledAt: null, storeId: 's1', regionId: 'reg_vn', locale: 'vi-VN', version: 1, contactMasked: true, email: 'l***@example.test', shippingAddress: null, billingAddress: null, totals: null, items: [], shippingMethods: [], promotionIds: [], fulfillments: [] };
const PAYMENTS = {
  orderId: 'ord_1',
  storeId: 's1',
  collections: [{
    id: 'pc_1', storeId: 's1', currencyCode: 'VND', amount: 150000, authorizedAmount: 150000, capturedAmount: 0, refundedAmount: 0, status: 'awaiting', codStatus: 'PENDING_COLLECTION', providerIds: ['vietqr_direct'], createdAt: at,
    sessions: [{ id: 'ps_1', paymentCollectionId: 'pc_1', providerId: 'vietqr_direct', amount: 150000, currencyCode: 'VND', status: 'authorized', authorizedAt: at, paymentId: 'pay_1' }],
    payments: [{ id: 'pay_1', paymentCollectionId: 'pc_1', paymentSessionId: 'ps_1', providerId: 'vietqr_direct', amount: 150000, currencyCode: 'VND', capturedAt: null, canceledAt: null, createdAt: at, captures: [], refunds: [] }],
  }],
};

test.beforeEach(({ backend }) => {
  noSavedView(backend, 'orders');
  backend.signedInWith(['s1'], { storeKinds: { s1: 'market_stall' } });
});

test('the payee account form fits the screen, previews the normalized name and passes axe', async ({ page, backend }, testInfo) => {
  backend.on('GET /stores/s1/local-market/stall', ok(STALL));
  backend.on('GET /stores/s1/payments/payee-account', ok(PAYEE));
  await signIn(page);
  await openNav(page, 'Stall profile');
  await page.getByRole('link', { name: 'Payee account' }).click();
  await expect(page.getByRole('form', { name: 'Payee account' })).toBeVisible();
  await expect(page.getByText(NOTICE)).toBeVisible();
  await page.getByLabel(/^Account holder name/).fill('Nguyễn Văn Đức');
  await expect(page.getByTestId('payee-name-preview')).toHaveText('Will be saved as NGUYEN VAN DUC');
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('payee.png'), fullPage: true });
  expect(await axeViolations(page)).toEqual([]);
});

test('Confirm transfer received asks first and the dialog stays inside the viewport', async ({ page, backend }, testInfo) => {
  backend.on('GET /stores/s1/orders', ok({ data: [ORDER], total: 1, page: 0, limit: 20 }));
  backend.on('GET /stores/s1/orders/ord_1', ok(ORDER));
  backend.on('GET /stores/s1/orders/ord_1/payments', ok(PAYMENTS));
  backend.on('GET /stores/s1/sales-channels', ok([]));
  await signIn(page);
  await openNav(page, 'Orders');
  await page.getByRole('link', { name: '#1042' }).click();
  await page.getByRole('navigation', { name: 'Order sections' }).getByRole('link', { name: 'Payments' }).click();
  await page.getByRole('button', { name: /^Confirm transfer received for/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Confirm transfer received' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('confirm.png') });
  expect(await axeViolations(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});
