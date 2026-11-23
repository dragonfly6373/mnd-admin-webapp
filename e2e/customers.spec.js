// TASK-010 browser check: customer list, detail and store groups at desktop and phone width (layout, overflow, axe).
import { axeViolations, expect, ok, signIn, test } from './support/backend.js';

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
