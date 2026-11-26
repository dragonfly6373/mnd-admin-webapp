// TASK-015 live check of the current identity (TASK-005/TASK-020): GET /iam/me with the seeded grants, the store
// in the header, and navigation and write controls that follow each role's codes. The forced-403 refetch stays
// with the stubbed suite: the seeded roles give no live way to lose a grant mid-session without changing roles.
import { MODULE_OFF } from '../../src/features/localmarket/utils/stall-copy.js';
import { SEED_CATALOG, STORE, USERS } from './support/dev-stack.js';
import { checkScreen, dataOf, expect, openNav, signInLive, test, useRole } from './support/live.js';

const header = (page) => page.locator('header.app-header');
const nav = (page) => page.getByRole('navigation', { name: 'Main' });
const meAnswer = (page) => page.waitForResponse((r) => new URL(r.url()).pathname === '/api/iam/me' && r.status() === 200);

test.describe('owner', () => {
  useRole(USERS.owner);

  test('GET /iam/me grants the seeded store; the header names it and catalog writes are offered', async ({ page }, testInfo) => {
    const me = meAnswer(page);
    await signInLive(page, USERS.owner);
    const identity = await dataOf(await me);
    expect(identity.stores.map((s) => s.storeId)).toContain(STORE.id);
    expect(identity.stores.find((s) => s.storeId === STORE.id).permissions).toEqual(expect.arrayContaining(['catalog.manage', 'store.settings.manage', 'order.read']));
    await expect(header(page)).toContainText(`Store: ${STORE.name}`);
    for (const link of ['Products', 'Customers', 'Orders', 'Store']) await expect(nav(page).getByRole('link', { name: link, exact: true })).toBeAttached();
    await checkScreen(page, testInfo, 'live-owner-dashboard');

    await openNav(page, 'Products');
    await expect(page.getByRole('link', { name: 'New product' }).first()).toBeVisible();
  });
});

test.describe('manager', () => {
  useRole(USERS.manager);

  test('the default manager role reads the catalog but cannot change it', async ({ page }, testInfo) => {
    const me = meAnswer(page);
    await signInLive(page, USERS.manager);
    const grants = (await dataOf(await me)).stores.find((s) => s.storeId === STORE.id).permissions;
    expect(grants).toEqual(expect.arrayContaining(['catalog.read', 'store.settings.manage', 'customer.groups.manage']));
    expect(grants).not.toContain('catalog.manage');
    await expect(header(page)).toContainText(`Store: ${STORE.name}`);

    await openNav(page, 'Products');
    await page.getByRole('link', { name: SEED_CATALOG.product.title }).click();
    await expect(page.getByRole('heading', { level: 1, name: SEED_CATALOG.product.title })).toBeVisible();
    await expect(page.getByRole('link', { name: 'New product' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Delete product' })).toHaveCount(0);
    await checkScreen(page, testInfo, 'live-manager-product-read-only');
  });
});

test.describe('platform admin', () => {
  useRole(USERS.platformAdmin);

  test('MFA unlocks platform permissions; with no store the header says so and local market is reachable', async ({ page }, testInfo) => {
    const me = meAnswer(page);
    await signInLive(page, USERS.platformAdmin);
    const identity = await dataOf(await me);
    expect(identity.platformPermissions).toEqual(expect.arrayContaining(['platform.localmarket.manage']));
    expect(identity.stores).toEqual([]);
    await expect(header(page).getByText('No store access')).toBeVisible();

    await openNav(page, 'Market stalls');
    // `./run.sh dev-stack` leaves store.localmarket.enabled at its default (false), so every route answers 404.
    await expect(page.getByText(MODULE_OFF)).toBeVisible();
    await checkScreen(page, testInfo, 'live-admin-market-stalls-off');
  });
});
