// TASK-054 (backlog from run 26, TASK-052): the sales channel region dialog against a stubbed backend: set a region (with the
// step-up prompt), clear it, and the "Not linked" badge. Both projects; the dialog is a modal, not a table, so it fits a phone.
import { axeViolations, expect, noSidewaysScroll, ok, signIn, test } from './support/backend.js';

const REGIONS = [
  { regionId: 'reg_vn', name: 'Vietnam', currencyCode: 'VND', currencyPrecision: 0, automaticTaxes: true, enabledPaymentProviderIds: ['cod'] },
  { regionId: 'reg_intl', name: 'International', currencyCode: 'USD', currencyPrecision: 2, automaticTaxes: false, enabledPaymentProviderIds: [] },
];
const WEB = { id: 'sc_web', name: 'Web shop', description: null, disabled: false, stockLocationIds: [], regionId: 'reg_vn' };
const POP = { id: 'sc_pop', name: 'Pop-up', description: null, disabled: false, stockLocationIds: [], regionId: null };
const SETTINGS = { storeId: 's1', name: 'Store S1', defaultCurrencyCode: 'VND', supportedCurrencies: [{ code: 'VND', precision: 0 }], supportedLocales: ['vi-VN'], defaultRegionId: 'reg_vn', defaultSalesChannelId: 'sc_web', defaultLocationId: null, reservationExpiryMinutes: 15, incomplete: false };
const proof = () => ({ stepUpToken: 'proof-1', action: 'STORE_SETTINGS_CHANGE', targetRef: 's1', method: 'TOTP', expiresAt: new Date(Date.now() + 300_000).toISOString() });
const stepUpRequired = { status: 403, contentType: 'application/json', body: JSON.stringify({ data: null, errors: [{ code: 'STEP_UP_REQUIRED', message: 'Step-up verification is required' }] }) };
const rowOf = (page, name) => page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: new RegExp(name) }) });

test.beforeEach(({ backend }) => {
  backend.signedInWith(['s1']);
  backend.on('GET /stores/s1/settings', ok(SETTINGS));
  backend.on('GET /stores/s1/rating-summary', ok({ storeId: 's1', ratingCount: 0, averageRating: 0, ratingCounts: {} }));
  backend.on('GET /regions', ok(REGIONS));
  backend.on('GET /stores/s1/sales-channels', ok([WEB, POP]));
  backend.on('GET /stores/s1/stock-locations', { status: 200, contentType: 'application/json', body: JSON.stringify({ data: [], meta: { total: 0, page: 0, limit: 100 }, errors: [] }) });
});

const openChannels = async (page) => {
  const menu = page.getByRole('button', { name: 'Menu' });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Sales channels', exact: true }).click();
};

test('an unlinked channel shows the "Not linked" badge, a linked one its region name', async ({ page }) => {
  await signIn(page);
  await openChannels(page);
  await expect(rowOf(page, 'Pop-up').getByText('Not linked')).toBeVisible();
  await expect(rowOf(page, 'Web shop').getByText('Vietnam')).toBeVisible();
  await expect(rowOf(page, 'Web shop').getByText('Not linked')).toHaveCount(0);
  await noSidewaysScroll(page);
});

test('setting a region asks for step-up, then links it and the badge goes', async ({ page, backend }) => {
  const bodies = [];
  let puts = 0;
  backend.on('PUT /stores/s1/sales-channels/sc_pop/region', (request) => {
    bodies.push(request.postDataJSON());
    return ++puts === 1 ? stepUpRequired : ok({ ...POP, regionId: 'reg_intl' });
  });
  backend.on('POST /auth/step-up/totp', ok(proof()));
  await signIn(page);
  await openChannels(page);
  await page.getByRole('button', { name: 'Actions for sales channel Pop-up' }).click();
  await page.getByRole('menuitem', { name: 'Set region' }).click();
  const dialog = page.getByRole('dialog', { name: 'Region of Pop-up' });
  await expect(dialog.getByRole('button', { name: 'Save region' })).toBeDisabled();
  await expect(dialog.getByText(/Until a channel is linked to a region, search shows no prices/)).toBeVisible();
  await dialog.getByLabel('Region', { exact: true }).selectOption('reg_intl');
  expect(await axeViolations(page)).toEqual([]);

  await dialog.getByRole('button', { name: 'Save region' }).click();
  const stepUp = page.getByRole('dialog', { name: "Confirm it's you" });
  await expect(stepUp).toBeVisible();
  await stepUp.getByRole('button', { name: 'Use authenticator app' }).click();
  backend.on('GET /stores/s1/sales-channels', ok([WEB, { ...POP, regionId: 'reg_intl' }]));
  await stepUp.getByLabel('Verification code').fill('123456');
  await stepUp.getByRole('button', { name: 'Verify' }).click();

  await expect(page.getByRole('region', { name: 'Notifications' }).getByText('Region linked')).toBeVisible();
  await expect(dialog).toBeHidden();
  await expect(rowOf(page, 'Pop-up').getByText('International')).toBeVisible();
  await expect(rowOf(page, 'Pop-up').getByText('Not linked')).toHaveCount(0);
  expect(bodies).toEqual([{ regionId: 'reg_intl' }, { regionId: 'reg_intl' }]);
});

test('clearing a region sends a blank id and the "Not linked" badge appears', async ({ page, backend }) => {
  const bodies = [];
  backend.on('PUT /stores/s1/sales-channels/sc_web/region', (request) => {
    bodies.push(request.postDataJSON());
    return ok({ ...WEB, regionId: null });
  });
  await signIn(page);
  await openChannels(page);
  await page.getByRole('button', { name: 'Actions for sales channel Web shop' }).click();
  await page.getByRole('menuitem', { name: 'Set region' }).click();
  const dialog = page.getByRole('dialog', { name: 'Region of Web shop' });
  await expect(dialog.getByLabel('Region', { exact: true })).toHaveValue('reg_vn');
  await dialog.getByLabel('Region', { exact: true }).selectOption('');
  backend.on('GET /stores/s1/sales-channels', ok([{ ...WEB, regionId: null }, POP]));
  await dialog.getByRole('button', { name: 'Save region' }).click();
  await expect(page.getByRole('region', { name: 'Notifications' }).getByText('Region cleared')).toBeVisible();
  await expect(dialog).toBeHidden();
  await expect(rowOf(page, 'Web shop').getByText('Not linked')).toBeVisible();
  expect(bodies).toEqual([{ regionId: '' }]);
});
