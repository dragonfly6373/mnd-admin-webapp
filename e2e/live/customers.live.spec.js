// TASK-015 live check of customers (TASK-010). A customer belongs to a store's list only through its orders or the
// store's groups (backend CustomerStaffSpecifications), and the seed has neither (no orders: backend E07-T04/E07-T22).
// So the owner makes a uniquely named group and adds a seeded customer to it by ID. The customer then shows in the
// store's list, and its audited detail must not be fetched again when the window regains focus. Each run leaves
// one group behind; nothing assumes a count.
import { STORE, USERS } from './support/dev-stack.js';
import { checkScreen, expect, openNav, signInLive, test, useRole } from './support/live.js';

const CUSTOMER = { id: 'dev_cus_lan', name: 'Lan Nguyen' }; // docker/dev-seed/seed.sql

useRole(USERS.owner);

test('a group with a seeded customer, the customer list and the audited detail', async ({ page }, testInfo) => {
  const group = `Live check ${Date.now().toString(36)}`;
  await signInLive(page, USERS.owner);

  await openNav(page, 'Customer groups');
  await page.getByRole('button', { name: 'New group' }).first().click();
  const create = page.getByRole('dialog', { name: 'New customer group' });
  await create.getByLabel('Name').fill(group);
  await create.getByRole('button', { name: 'Create group' }).click();
  await expect(create).toBeHidden();
  await page.getByRole('link', { name: group }).click();
  await expect(page.getByRole('heading', { level: 1, name: group })).toBeVisible();

  await page.getByRole('button', { name: 'Add customer' }).first().click();
  const add = page.getByRole('dialog', { name: `Add a customer to ${group}` });
  await add.getByLabel('Customer ID').fill(CUSTOMER.id);
  await checkScreen(page, testInfo, 'live-customer-group-add');
  await add.getByRole('button', { name: 'Add to group' }).click();
  await expect(add).toBeHidden();
  await expect(page.getByRole('link', { name: CUSTOMER.name })).toBeVisible();
  await checkScreen(page, testInfo, 'live-customer-group');

  await openNav(page, 'Customers');
  await expect(page.getByRole('link', { name: CUSTOMER.name })).toBeVisible();
  await checkScreen(page, testInfo, 'live-customers');

  const detailPath = `/api/stores/${STORE.id}/customers/${CUSTOMER.id}`;
  let detailReads = 0;
  page.on('request', (r) => {
    if (r.method() === 'GET' && new URL(r.url()).pathname === detailPath) detailReads += 1;
  });
  await page.getByRole('link', { name: CUSTOMER.name }).click();
  await expect(page.getByRole('heading', { level: 1, name: CUSTOMER.name })).toBeVisible();
  await expect(page.getByText(group).first()).toBeVisible();
  await checkScreen(page, testInfo, 'live-customer');
  expect(detailReads).toBe(1);

  // Each read of the detail writes an audit entry, so focus must not trigger a refetch (TASK-010).
  await page.evaluate(() => {
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('focus'));
  });
  await page.waitForTimeout(1000);
  expect(detailReads).toBe(1);
});

test('the field policy as the backend returns it, read-only without the platform code', async ({ page }, testInfo) => {
  await signInLive(page, USERS.owner);
  await openNav(page, 'Customer fields');
  const policy = page.getByRole('form', { name: 'Customer field policy' });
  await expect(policy.getByRole('switch', { name: 'Email' })).toBeDisabled();
  await expect(policy.getByRole('button', { name: 'Save policy' })).toHaveCount(0);
  await checkScreen(page, testInfo, 'live-customer-field-policy');
});
