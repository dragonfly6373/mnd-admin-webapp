// TASK-010 browser check: customer list, detail, store groups and the field policy at desktop and phone width (layout,
// overflow, axe).
import { axeViolations, expect, fail, ok, signIn, test } from './support/backend.js';

const at = '2026-11-19T10:00:00Z';
const ROW = {
  id: 'cus_01JD8ZK3M4N5P6Q7R8S9T0V1W2', hasAccount: true, createdAt: at, firstName: 'Nguyen Thi', lastName: 'Thanh Lan',
  companyName: 'Cong ty TNHH Thuong mai Dich vu Lan Nguyen', groups: [{ id: 'grp_vip', name: 'VIP customers', joinedAt: null }, { id: 'grp_ws', name: 'Wholesale partners', joinedAt: null }],
  firstOrderAt: at, lastOrderAt: at,
};
const address = (n) => ({
  id: `addr_${n}`, addressName: n === 1 ? 'Home' : 'Office', defaultShipping: n === 1, defaultBilling: n === 1, company: null, firstName: 'N***', lastName: 'T***',
  address1: '***', address2: null, city: 'Ho Chi Minh City', province: 'HCM', postalCode: '***', countryCode: 'vn', phone: '*******789', phoneVerifiedAt: at,
});
const DETAIL = {
  ...ROW, groups: ROW.groups.map((g) => ({ ...g, joinedAt: at })), email: 'n***@example.test', phone: '*******321', addresses: [address(1), address(2)],
  riskScore: 12.5, riskScoreUpdatedAt: at, contactMasked: true,
  policy: { storeId: 's1', email: true, phone: true, addresses: true, addressPhone: true, riskScore: true, updatedAt: at },
};

test.beforeEach(({ backend }) => {
  backend.signedInWith(['s1']);
  backend.on('GET /stores/s1/customers', ok({ data: [ROW], total: 1, page: 0, limit: 20 }));
  backend.on(`GET /stores/s1/customers/${ROW.id}`, ok(DETAIL));
});

const GROUP = { id: 'grp_vip', storeId: 's1', name: 'VIP customers', createdBy: 'i1', metadata: null, createdAt: at };

const openNav = async (page, name) => {
  const menu = page.getByRole('button', { name: 'Menu' });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name, exact: true }).click();
};
const noSidewaysScroll = async (page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

test('customer list and detail fit the screen and pass axe', async ({ page }, testInfo) => {
  await signIn(page);
  await openNav(page, 'Customers');
  await expect(page.getByRole('link', { name: 'Nguyen Thi Thanh Lan' })).toBeVisible();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('customers.png'), fullPage: true });
  expect(await axeViolations(page)).toEqual([]);

  await page.getByRole('link', { name: 'Nguyen Thi Thanh Lan' }).click();
  await expect(page.getByRole('heading', { name: 'Nguyen Thi Thanh Lan', level: 1 })).toBeVisible();
  await expect(page.getByText('Contact details are masked.')).toBeVisible();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('customer.png'), fullPage: true });
  expect(await axeViolations(page)).toEqual([]);
});

test('customer groups and a group with its add dialog fit the screen and pass axe', async ({ page, backend }, testInfo) => {
  backend.on('GET /customer-groups', ok([GROUP, { ...GROUP, id: 'grp_ws', name: 'Wholesale partners' }]), ok([GROUP]));
  backend.on('GET /stores/s1/customers', ok({ data: [ROW], total: 1, page: 0, limit: 20 }));
  await signIn(page);
  await openNav(page, 'Customer groups');
  await expect(page.getByRole('link', { name: 'Wholesale partners' })).toBeVisible();
  await noSidewaysScroll(page);
  expect(await axeViolations(page)).toEqual([]);

  await page.getByRole('link', { name: 'VIP customers' }).click();
  await expect(page.getByRole('heading', { name: 'VIP customers', level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Nguyen Thi Thanh Lan' })).toBeVisible();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('customer-group.png'), fullPage: true });
  expect(await axeViolations(page)).toEqual([]);

  await page.getByRole('button', { name: 'Add customer' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Add a customer to VIP customers' });
  await expect(dialog.getByRole('combobox', { name: 'Find a customer' })).toBeFocused();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('customer-group-add.png') });
  expect(await axeViolations(page)).toEqual([]);
});

test('customer field policy: edit, verify, save; the form fits the screen', async ({ page, backend }, testInfo) => {
  const policy = { storeId: 's1', email: true, phone: false, addresses: false, addressPhone: false, riskScore: false, updatedAt: at };
  backend.signedInWith(['s1'], { platformPermissions: ['platform.customer.field_policy.manage'] });
  backend.on('GET /stores/s1/customer-field-policy', ok(policy));
  await signIn(page);
  await openNav(page, 'Customer fields');
  const form = page.getByRole('form', { name: 'Customer field policy' });
  await expect(form.getByRole('switch', { name: 'Email' })).toBeChecked();
  await expect(form.getByRole('switch', { name: 'Address phones' })).toBeDisabled();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('customer-field-policy.png'), fullPage: true });
  expect(await axeViolations(page)).toEqual([]);

  await form.getByRole('switch', { name: 'Addresses' }).check();
  await form.getByRole('switch', { name: 'Address phones' }).check();
  const saved = { ...policy, addresses: true, addressPhone: true };
  let puts = 0;
  backend.on('PUT /stores/s1/customer-field-policy', () => (++puts === 1 ? fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required') : ok(saved)));
  backend.on('POST /auth/step-up/totp', ok({ stepUpToken: 'proof-1', action: 'STORE_SETTINGS_CHANGE', targetRef: 's1', method: 'TOTP', expiresAt: new Date(Date.now() + 300_000).toISOString() }));
  await form.getByRole('button', { name: 'Save policy' }).click();
  const dialog = page.getByRole('dialog', { name: "Confirm it's you" });
  await dialog.getByRole('button', { name: 'Use authenticator app' }).click();
  backend.on('GET /stores/s1/customer-field-policy', ok(saved));
  await dialog.getByLabel('Verification code').fill('123456');
  await dialog.getByRole('button', { name: 'Verify' }).click();
  await expect(page.getByRole('region', { name: 'Notifications' }).getByText('Customer field policy saved')).toBeVisible();
  await expect(form.getByRole('button', { name: 'Save policy' })).toBeDisabled();
  expect(puts).toBe(2);
});
