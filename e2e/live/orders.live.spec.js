// TASK-015 live check of orders (TASK-011 delivered part). E01-T17's order script cannot place an order yet: checkout
// answers 409 `tax_destination_missing, shipping_quote_unavailable` until backend E07-T04/E07-T22 add the cart
// address and fulfillment routes (E01-T17, deferred criterion). So the live check is the store's real list
// answer and its empty state. The detail, change history and the payments tab (TASK-012) wait for an order.
import { STORE, USERS } from './support/dev-stack.js';
import { checkScreen, dataOf, expect, openNav, signInLive, test, useRole } from './support/live.js';

useRole(USERS.owner);

test('the store\'s order list as the backend answers it', async ({ page }, testInfo) => {
  await signInLive(page, USERS.owner);
  const list = page.waitForResponse((r) => r.request().method() === 'GET' && new URL(r.url()).pathname === `/api/stores/${STORE.id}/orders`);
  await openNav(page, 'Orders');
  const answer = await list;
  expect(answer.status()).toBe(200);
  const { data: rows, total } = await dataOf(answer);
  testInfo.annotations.push({ type: 'orders', description: `GET /stores/${STORE.id}/orders total=${total}` });
  if (total === 0) {
    await expect(page.getByRole('heading', { name: 'No orders yet' })).toBeVisible();
  } else {
    // Once the order script can run, the first row links to its order.
    await expect(page.locator(`a[href="/orders/${encodeURIComponent(rows[0].id)}"]`)).toBeVisible();
  }
  await checkScreen(page, testInfo, 'live-orders');
});
