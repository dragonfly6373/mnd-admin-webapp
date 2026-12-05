// TASK-032 browser check: the platform role list and a role with its holders, at desktop and phone width (layout, overflow,
// axe with colour contrast, the confirmation before a removal). Behaviour and step-up are in Vitest (App.platform-roles.test.jsx).
// Stubbed backend, strict. A person with only `platform.roles.grant` does not land on the operations dashboard.
import { axeViolations, expect, noSidewaysScroll, ok, paged, openNav, signIn, test } from './support/backend.js';

const ADMIN = {
  id: 'r-admin', code: 'platform-admin', name: 'Platform admin', description: 'Every platform permission',
  permissions: ['platform.roles.grant', 'platform.roles.manage', 'platform.workflows.operate'], holderUserIds: ['u-1', 'u-2'],
};

async function checkScreen(page, testInfo, name) {
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: true });
  expect(await axeViolations(page), `axe on ${name}`).toEqual([]);
}

test('platform roles: list, role with holders, and the removal confirmation', async ({ page, backend }, testInfo) => {
  backend.signedInWith([], { platformPermissions: ['platform.roles.grant'], mfaEnabled: true });
  backend.on('GET /system/iam/platform-roles', ok([ADMIN]));
  await signIn(page);
  await openNav(page, 'Platform roles');
  await page.getByRole('link', { name: 'Edit role Platform admin' }).click();
  await expect(page.getByRole('list', { name: 'Permissions of Platform admin' })).toBeVisible();
  await expect(page.getByText('u-2', { exact: true })).toBeVisible();
  await checkScreen(page, testInfo, 'platform-role');
  await page.getByRole('button', { name: 'Remove Platform admin from u-2' }).click();
  await expect(page.getByRole('heading', { name: 'Remove this role?' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Remove this role?' })).toHaveCount(0);
});

test('platform roles: not listed without the role grant code', async ({ page, backend }) => {
  backend.signedInWith(['s1']);
  await signIn(page);
  await expect(page.getByRole('link', { name: 'Platform roles' })).toHaveCount(0);
});

// Slice c (TASK-032, mnd-iam-api only): playwright.config.js starts the dev server with VITE_IAM_ROUTES_LIVE=true, so the
// permission editor and the audit are shown. The switch-off behaviour is in Vitest (App.platform-role-permissions.test.jsx).
test('platform roles: permission editor and audit with the switch on', async ({ page, backend }, testInfo) => {
  backend.signedInWith([], { platformPermissions: ['platform.roles.grant', 'platform.roles.manage'], mfaEnabled: true });
  backend.on('GET /system/iam/platform-roles', ok([ADMIN]));
  backend.on('GET /system/iam/platform-permissions', ok([{ code: 'platform.catalog.read', description: 'Read the catalog' }]));
  backend.on('GET /system/iam/platform-roles/audit', paged([
    { at: '2026-12-03T10:00:00Z', action: 'permissionAdded', roleId: 'r-admin', roleCode: 'platform-admin', permission: 'platform.catalog.read', actorUserId: 'u-1' },
  ], 1, 0, 50));
  await signIn(page);
  await openNav(page, 'Platform roles');
  await page.getByRole('link', { name: 'Edit role Platform admin' }).click();
  await expect(page.getByRole('form', { name: 'Add permission' })).toBeVisible();
  await page.getByRole('button', { name: 'Remove permission platform.workflows.operate' }).click();
  await expect(page.getByRole('heading', { name: 'Remove this permission?' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await checkScreen(page, testInfo, 'platform-role-editor');
  await page.getByRole('link', { name: 'Back to roles' }).click();
  await page.getByRole('link', { name: 'Permission audit' }).click();
  await expect(page.getByText('Permission added')).toBeVisible();
  await checkScreen(page, testInfo, 'platform-role-audit');
});
