// TASK-005 / TASK-004 browser check (TASK-015 evidence): denied, expired, signed-out, error and not-found states at
// desktop and phone width (layout, overflow, axe with colour contrast). Behaviour is covered in Vitest
// (App.routes.test.jsx, App.auth.test.jsx).
import { axeViolations, expect, fail, meResponse, noSidewaysScroll, ok, openNav, signIn, test, noSavedView } from './support/backend.js';

const ROW = { id: 'ord_1', displayId: 1042, customDisplayId: null, status: 'pending', fulfillmentStatus: 'not_fulfilled', paymentStatus: 'captured', paymentStatusSource: 'oms_reconciled', currencyCode: 'vnd', total: 500000, itemCount: 1, salesChannelId: 'sc1', customerId: 'cus_1', createdAt: '2026-11-19T10:00:00Z', canceledAt: null };
const ORDERS = ok({ data: [ROW], total: 1, page: 0, limit: 20 });
const expiredNotice = (page) => expect(page.getByText('Your session expired. Sign in again to continue.')).toBeVisible();
const title = (page, name) => expect(page.getByRole('heading', { level: 1, name })).toBeVisible();

async function checkScreen(page, testInfo, name) {
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: true });
  expect(await axeViolations(page), `axe on ${name}`).toEqual([]);
}

async function pasteToken(page) {
  await page.getByLabel(/^OIDC ID token/).fill('id-token');
  await page.getByRole('button', { name: 'Sign in with token' }).click();
}

test.beforeEach(({ backend }) => {
  noSavedView(backend, 'orders');
  backend.signedInWith(['s1']);
  backend.on('GET /stores/s1/sales-channels', ok([{ id: 'sc1', name: 'Web shop', description: null, disabled: false, stockLocationIds: [] }]));
});

test('a deep link while signed out returns to the same page and query after sign-in', async ({ page, backend }) => {
  backend.on('GET /stores/s1/orders', ORDERS);
  await page.goto('/orders?status=pending');
  await title(page, 'Sign in');
  await expect(page).toHaveURL(/\/login$/);
  await pasteToken(page);
  await title(page, 'Orders');
  await expect(page).toHaveURL(/\/orders\?status=pending$/);
});

test('a route without permission is denied in place, without a sign-in prompt', async ({ page, backend }, testInfo) => {
  backend.on('GET /iam/me', ok({ ...meResponse(['s1']), stores: [{ storeId: 's1', permissions: ['customer.groups.manage'] }] }));
  await page.goto('/feedback/reviews');
  await pasteToken(page);
  await title(page, 'Reviews'); // the shell title from the route table
  await expect(page.getByRole('heading', { level: 2, name: "You don't have access to this page" })).toBeVisible();
  await expect(page).toHaveURL(/\/feedback\/reviews$/);
  await checkScreen(page, testInfo, 'denied-in-place');

  const menu = page.getByRole('button', { name: 'Menu' });
  if (await menu.isVisible()) await menu.click();
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Reviews', exact: true })).toHaveCount(0);
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('main').getByRole('link', { name: 'Go to the dashboard' }).click();
  await title(page, 'Dashboard');
});

test('the standalone access-denied page fits the screen and passes axe', async ({ page }, testInfo) => {
  await page.goto('/unauthorized');
  await title(page, "You don't have access to this page");
  await checkScreen(page, testInfo, 'unauthorized');
});

test('a backend 403 shows access denied in the page and keeps the session', async ({ page, backend }, testInfo) => {
  backend.on('GET /stores/s1/orders', fail(403, 'VALIDATION_ERROR', 'Access is denied'));
  await signIn(page);
  await openNav(page, 'Orders');
  await expect(page.getByRole('alert')).toContainText('Access denied');
  await title(page, 'Orders');
  await expect(page.getByText('Your session expired')).toHaveCount(0);
  await checkScreen(page, testInfo, 'backend-403');
});

test('a 401 on a data request expires the session; signing in again returns to the page', async ({ page, backend }, testInfo) => {
  let calls = 0;
  backend.on('GET /stores/s1/orders', () => (++calls === 1 ? fail(401, 'VALIDATION_ERROR', 'Invalid credentials') : ORDERS));
  await signIn(page);
  await openNav(page, 'Orders');
  await expiredNotice(page);
  await title(page, 'Sign in');
  await checkScreen(page, testInfo, 'session-expired');

  await pasteToken(page);
  await title(page, 'Orders');
  await expect(page).toHaveURL(/\/orders$/);
  await expect(page.getByRole('link', { name: '#1042' })).toBeVisible();
});

test('the session expires by itself when its 15 minutes are up', async ({ page }) => {
  await page.clock.install();
  await signIn(page);
  await page.clock.fastForward('14:00');
  await page.getByRole('button', { name: 'Account' }).click(); // a render after 14 minutes: still signed in
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.clock.fastForward('01:00'); // 15 minutes (the timer fires a few seconds early)
  await expiredNotice(page);
  await title(page, 'Sign in');
});

test('signing out shows a notice that fits the screen and passes axe', async ({ page }, testInfo) => {
  await signIn(page);
  await page.getByRole('button', { name: 'Account' }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByText('You signed out.')).toBeVisible();
  await checkScreen(page, testInfo, 'signed-out');
});

test('a server error shows a retryable error state; retrying loads the page', async ({ page, backend }, testInfo) => {
  let calls = 0;
  // Queries retry a 5xx twice (createQueryClient), so the first three answers fail.
  backend.on('GET /stores/s1/orders', () => (++calls <= 3 ? fail(500, 'INTERNAL_ERROR', 'boom') : ORDERS));
  await signIn(page);
  await openNav(page, 'Orders');
  const alert = page.getByRole('alert');
  await expect(alert).toContainText('Something went wrong', { timeout: 10_000 });
  await checkScreen(page, testInfo, 'server-error');

  await alert.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('link', { name: '#1042' })).toBeVisible();
  expect(calls).toBe(4);
});

test('an unknown path shows "not found" inside the shell', async ({ page }, testInfo) => {
  await page.goto('/no/such/page');
  await pasteToken(page);
  await title(page, 'Page not found');
  await checkScreen(page, testInfo, 'not-found');
});
