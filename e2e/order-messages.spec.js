// TASK-049 browser check: an order's Messages tab (thread and reply box) at desktop and phone width (layout, overflow,
// real focus, axe). Strict stubs: a call without an answer fails the test. Behaviour is covered in Vitest.
import { axeViolations, expect, noSidewaysScroll, ok, openNav, signIn, test, noSavedView } from './support/backend.js';

const at = '2026-12-02T10:00:00Z';
const ORDER = { id: 'ord_1', displayId: 1042, customDisplayId: null, status: 'pending', fulfillmentStatus: 'not_fulfilled', paymentStatus: 'unreconciled', paymentStatusSource: 'oms_reconciled', currencyCode: 'vnd', total: 150000, itemCount: 1, salesChannelId: 'sc1', customerId: 'cus_1', createdAt: at, canceledAt: null, storeId: 's1', regionId: 'reg_vn', locale: 'vi-VN', version: 1, contactMasked: true, email: 'l***@example.test', shippingAddress: null, billingAddress: null, totals: null, items: [], shippingMethods: [], promotionIds: [], fulfillments: [] };
const CONVERSATIONS = [{ id: 'conv_1', orderId: 'ord_1', storeId: 's1', createdAt: at, lastMessageAt: at }];
const MESSAGES = [
  { id: 'm2', sender: 'seller', text: 'It ships tomorrow morning, we will send the tracking code as soon as the carrier has it.', createdAt: '2026-12-02T10:05:00Z' },
  { id: 'm1', sender: 'buyer', text: 'Hello, can you ship before Friday?\nIt is a gift.', createdAt: '2026-12-02T10:01:00Z' },
];

test.beforeEach(({ backend }) => {
  noSavedView(backend, 'orders');
  backend.signedInWith(['s1']);
  backend.on('GET /stores/s1/orders', ok({ data: [ORDER], total: 1, page: 0, limit: 20 }));
  backend.on('GET /stores/s1/orders/ord_1', ok(ORDER));
  backend.on('GET /stores/s1/sales-channels', ok([{ id: 'sc1', name: 'Web shop', description: null, disabled: false, stockLocationIds: [] }]));
  backend.on('GET /stores/s1/order-conversations', ok(CONVERSATIONS));
  backend.on('GET /stores/s1/order-conversations/conv_1/messages', ok(MESSAGES));
});

test('the messages tab fits the screen, shows the limit and passes axe', async ({ page }, testInfo) => {
  await signIn(page);
  await openNav(page, 'Orders');
  await page.getByRole('link', { name: '#1042' }).click();
  await page.getByRole('navigation', { name: 'Order sections' }).getByRole('link', { name: 'Messages' }).click();
  await expect(page.getByRole('list', { name: 'Messages, oldest first' })).toBeVisible();
  await expect(page.getByText('0 / 1000 characters')).toBeVisible();
  await page.getByLabel('Your reply').fill('Thanks, it ships tomorrow.');
  await expect(page.getByText('26 / 1000 characters')).toBeVisible();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('messages.png'), fullPage: true });
  expect(await axeViolations(page)).toEqual([]);
});
