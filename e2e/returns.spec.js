// TASK-038 browser check (backend order returns routes): the returns list, one return with its inspection form and the
// confirmation, and a cancel, at desktop and phone width (layout, overflow, real focus, axe). Stubbed backend.
import { axeViolations, expect, noSidewaysScroll, ok, openNav, paged, signIn, test, noSavedView } from './support/backend.js';

const at = '2026-12-01T08:00:00Z';
const RET_ID = 'ret_01JD8ZK3M4N5P6Q7R8S9T0V1W2';
const line = (n, received = 0, damaged = 0) => ({ id: `ri${n}`, lineItemId: `li${n}`, quantity: 3, receivedQuantity: received, damagedQuantity: damaged, reasonId: 'defective' });
const ret = (overrides = {}) => ({ id: RET_ID, orderId: 'ord_1', displayId: 1042, status: 'requested', refundAmount: 0, requestedAt: at, receivedAt: null, items: [line(1), line(2)], ...overrides });

test.beforeEach(({ backend }) => {
  noSavedView(backend, 'returns');
  backend.signedInWith(['s1']);
  backend.on('GET /stores/s1/returns', paged([ret(), ret({ id: 'ret_2', status: 'canceled' })], 2));
  backend.on(`GET /stores/s1/returns/${RET_ID}`, ok(ret()));
  backend.on('GET /stores/s1/settings', ok({ storeId: 's1', name: 'Store S1', defaultCurrencyCode: 'VND', supportedCurrencies: [], supportedLocales: [], defaultRegionId: null, defaultSalesChannelId: null, defaultLocationId: null, reservationExpiryMinutes: null, incomplete: false }));
});

test('the returns list, one return and the inspection confirmation fit the screen and pass axe', async ({ page, backend }, testInfo) => {
  await signIn(page);
  await openNav(page, 'Returns');
  await expect(page.getByRole('link', { name: RET_ID })).toBeVisible();
  await noSidewaysScroll(page);
  expect(await axeViolations(page)).toEqual([]);

  await page.getByRole('link', { name: RET_ID }).click();
  await expect(page.getByRole('heading', { name: 'Return #1042', level: 1 })).toBeVisible();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('return.png'), fullPage: true });
  expect(await axeViolations(page)).toEqual([]);

  await page.getByRole('textbox', { name: 'Received' }).first().fill('2');
  await page.getByRole('button', { name: 'Review inspection' }).click();
  const dialog = page.getByRole('dialog', { name: 'Record this inspection?' });
  await expect(dialog.getByText(/refund goes to the original payment method/)).toBeVisible();
  expect(await axeViolations(page)).toEqual([]);
  backend.on(`POST /stores/s1/returns/${RET_ID}/inspect`, ok(ret({ status: 'partially_received', refundAmount: 800000, items: [line(1, 2), line(2)] })));
  await dialog.getByRole('button', { name: 'Record inspection' }).click();
  await expect(page.getByText('Inspection recorded')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Received' }).first()).toHaveValue('2');
});

test('a return nothing was inspected on can be canceled', async ({ page, backend }) => {
  await signIn(page);
  await openNav(page, 'Returns');
  await page.getByRole('link', { name: RET_ID }).click();
  await page.getByRole('button', { name: 'Cancel return' }).click();
  const dialog = page.getByRole('dialog', { name: 'Cancel this return?' });
  backend.on(`POST /stores/s1/returns/${RET_ID}/cancel`, ok(ret({ status: 'canceled' })));
  await dialog.getByRole('button', { name: 'Cancel return' }).click();
  await expect(page.getByText('Return canceled')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cancel return' })).toHaveCount(0);
});
