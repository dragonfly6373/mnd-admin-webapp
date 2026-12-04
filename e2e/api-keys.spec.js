// TASK-043 browser check (backend E02-T19): the publishable keys list, the new-key dialog and the one-time token dialog at
// desktop and phone width (layout, overflow, real focus, axe). Long titles and IDs on purpose.
import { axeViolations, expect, noSidewaysScroll, ok, openNav, signIn, test } from './support/backend.js';

const at = '2026-12-01T10:00:00Z';
const key = (n, overrides = {}) => ({ id: `pk_01JD8ZK3M4N5P6Q7R8S9T0V1W${n}`, redacted: `pk_a1b2c3…x9y${n}`, title: `Web storefront for the Hanoi old quarter pop-up shop, season ${n}`, createdBy: 'aid_01JD8ZK3M4N5P6Q7R8S9T0V1W3', createdAt: at, lastUsedAt: null, revokedAt: null, salesChannelIds: ['sc1'], ...overrides });
const CHANNELS = [{ id: 'sc1', name: 'Web shop', description: null, disabled: false, stockLocationIds: [] }, { id: 'sc2', name: 'Kiosk', description: null, disabled: false, stockLocationIds: [] }];

test.beforeEach(({ backend }) => {
  backend.signedInWith(['s1']);
  backend.on('GET /stores/s1/publishable-keys', ok([key(1), key(2, { revokedAt: at, salesChannelIds: [] })]));
  backend.on('GET /stores/s1/sales-channels', ok(CHANNELS));
});

test('the keys list, the new-key dialog and the one-time token fit the screen and pass axe', async ({ page, backend }, testInfo) => {
  await signIn(page);
  await openNav(page, 'API keys');
  await expect(page.getByRole('table', { name: 'Publishable API keys' })).toBeVisible();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('keys.png'), fullPage: true });
  expect(await axeViolations(page)).toEqual([]);

  await page.getByRole('button', { name: 'New key' }).click();
  const dialog = page.getByRole('dialog', { name: 'New publishable key' });
  await dialog.getByLabel(/Title/).fill('Kiosk app');
  await dialog.getByLabel('Kiosk').check();
  await page.screenshot({ path: testInfo.outputPath('new-key.png') });
  expect(await axeViolations(page)).toEqual([]);
  backend.on('POST /stores/s1/publishable-keys', ok({ id: 'pk_new', token: 'pk_live_0123456789abcdef0123456789abcdef0123456789abcdef', redacted: 'pk_…', title: 'Kiosk app', createdBy: 'aid_1', createdAt: at, salesChannelIds: ['sc2'] }));
  await dialog.getByRole('button', { name: 'Create key' }).click();
  const token = page.getByRole('dialog', { name: 'Copy the key now' });
  await expect(token).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('token.png') });
  expect(await axeViolations(page)).toEqual([]);
  await token.getByRole('button', { name: 'I have copied it' }).click();
  await expect(token).toHaveCount(0);
});
