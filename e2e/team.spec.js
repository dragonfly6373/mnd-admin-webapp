// TASK-047 slice 1 browser check: the read-only Team page at desktop and phone width (layout, overflow, axe).
import { axeViolations, expect, noSidewaysScroll, ok, openNav, signIn, test } from './support/backend.js';

const ROLES = [
  { id: 'r1', storeId: 's1', code: 'owner', name: 'Owner', description: 'Full access to the store and its team', permissions: ['order.manage', 'order.read', 'payment.manage', 'store.roles.manage', 'store.settings.manage'], holderUserIds: ['usr_01HZX3K9Q2M5N7P8R4T6V8W0Y1', 'u2'] },
  { id: 'r2', storeId: 's1', code: 'warehouse_packer_with_a_long_code', name: 'Warehouse packer', description: null, permissions: ['fulfillment.warehouse'], holderUserIds: ['u2'] },
];

test('the team page lists roles and members read only, fits the screen and passes axe', async ({ page, backend }, testInfo) => {
  backend.signedInWith(['s1']);
  backend.on('GET /iam/stores/s1/roles', ok(ROLES));
  await signIn(page);
  await openNav(page, 'Team');
  await expect(page.getByRole('table', { name: 'Store roles' })).toBeVisible();
  await expect(page.getByRole('table', { name: 'Store members' })).toBeVisible();
  await page.getByText('5 permissions').click();
  await expect(page.getByText('store.settings.manage')).toBeVisible();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('team.png'), fullPage: true });
  expect(await axeViolations(page)).toEqual([]);
});
