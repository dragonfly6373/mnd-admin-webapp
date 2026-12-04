// TASK-046 browser check (backend E07-T34): the reconciliation worklist at desktop and phone width (layout, overflow,
// real focus, axe), and "Check with the provider" from a row. Long IDs on purpose.
import { axeViolations, expect, noSavedView, noSidewaysScroll, openNav, paged, ok, signIn, test } from './support/backend.js';

const at = '2026-12-04T03:00:00Z';
const row = (n, overrides = {}) => ({
  orderId: `ord_${n}`, orderDisplayId: 1040 + n, operationKind: 'capture', operationId: `cap_01JD8ZK3M4N5P6Q7R8S9T0V1W${n}`, paymentId: 'pay_01JD8ZK3M4N5P6Q7R8S9T0V1W2',
  collectionId: 'pc_01JD8ZK3M4N5P6Q7R8S9T0V1W1', amount: 1500000, currencyCode: 'VND', providerId: 'momo', state: 'requires_reconciliation', createdAt: at, updatedAt: at, ...overrides,
});
const ROWS = [row(1), row(2, { operationKind: 'refund', operationId: 'ref_01JD8ZK3M4N5P6Q7R8S9T0V1W2' }), row(3, { orderId: null, orderDisplayId: null })];

test.beforeEach(({ backend }) => {
  backend.signedInWith(['s1']);
  noSavedView(backend, 'payments-reconciliation');
  backend.on('GET /stores/s1/payment-reconciliation-worklist', paged(ROWS, 3, 0, 30));
});

test('the worklist fits the screen and passes axe', async ({ page }, testInfo) => {
  await signIn(page);
  await openNav(page, 'Awaiting reconciliation');
  await expect(page.getByRole('link', { name: '#1041' })).toBeVisible();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('worklist.png'), fullPage: true });
  expect(await axeViolations(page)).toEqual([]);
});

test('a row is checked with the provider and the list is read again', async ({ page, backend }) => {
  await signIn(page);
  await openNav(page, 'Awaiting reconciliation');
  const trigger = page.getByRole('button', { name: 'Actions for capture cap_01JD8ZK3M4N5P6Q7R8S9T0V1W1' });
  await trigger.scrollIntoViewIfNeeded();
  await trigger.click();
  const item = page.getByRole('menuitem', { name: 'Check with the provider' });
  await expect(item).toBeInViewport();
  backend.on('POST /stores/s1/payments/pay_01JD8ZK3M4N5P6Q7R8S9T0V1W2/captures/cap_01JD8ZK3M4N5P6Q7R8S9T0V1W1/reconcile', ok({ id: 'cap_01JD8ZK3M4N5P6Q7R8S9T0V1W1', paymentId: 'pay_01JD8ZK3M4N5P6Q7R8S9T0V1W2', amount: 1500000, currencyCode: 'VND', status: 'succeeded' }));
  backend.on('GET /stores/s1/payment-reconciliation-worklist', paged(ROWS.slice(1), 2, 0, 30));
  await item.click();
  await expect(page.getByText('The capture went through')).toBeVisible();
  await expect(page.getByRole('link', { name: '#1041' })).toHaveCount(0);
  await noSidewaysScroll(page);
});

// TASK-053 (store E07-T35): the kind filter is sent only for capture or refund, resets the page and shows the filtered total.
test('the operation filter asks the store for one kind and shows its total', async ({ page, backend }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop only (task brief)');
  const asked = [];
  backend.on('GET /stores/s1/payment-reconciliation-worklist', async (request) => {
    const kind = new URL(request.url()).searchParams.get('operationKind');
    asked.push(kind);
    return kind === 'refund' ? paged([ROWS[1]], 1, 0, 30) : paged(ROWS, 3, 0, 30);
  });
  await signIn(page);
  await openNav(page, 'Awaiting reconciliation');
  await expect(page.getByRole('link', { name: '#1041' })).toBeVisible();
  await page.getByLabel('Operation', { exact: true }).selectOption('refund');
  await expect(page).toHaveURL(/\/payments\/reconciliation\?kind=refund$/);
  await expect(page.getByRole('link', { name: '#1041' })).toHaveCount(0);
  await expect(page.getByText('Showing 1–1 of 1')).toBeVisible();
  expect(asked).toEqual([null, 'refund']);
  await noSidewaysScroll(page);
});
