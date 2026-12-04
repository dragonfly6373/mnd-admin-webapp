// TASK-009 browser check: store settings and sales channels at desktop and phone width.
import { axeViolations, expect, fail, noSidewaysScroll, ok, signIn, test } from './support/backend.js';

const SETTINGS = {
  storeId: 's1',
  name: 'Store S1',
  defaultCurrencyCode: 'VND',
  supportedCurrencies: [{ code: 'VND', precision: 0 }, { code: 'USD', precision: 2 }],
  supportedLocales: ['vi-VN', 'en-US'],
  defaultRegionId: 'reg_vn',
  defaultSalesChannelId: 'sc_web',
  defaultLocationId: 'loc_hn',
  reservationExpiryMinutes: 15,
  incomplete: false,
};
const REGIONS = [
  { regionId: 'reg_vn', name: 'Vietnam', currencyCode: 'VND', currencyPrecision: 0, automaticTaxes: true, enabledPaymentProviderIds: ['cod', 'vnpay', 'momo'] },
  { regionId: 'reg_intl', name: 'International', currencyCode: 'USD', currencyPrecision: 2, automaticTaxes: false, enabledPaymentProviderIds: [] },
];
const CHANNELS = [
  { id: 'sc_web', name: 'Web shop', description: 'Main storefront', disabled: false, stockLocationIds: ['loc_hn', 'loc_sg'] },
  { id: 'sc_pos', name: 'Pop-up', description: null, disabled: false, stockLocationIds: ['loc_sg'] },
  { id: 'sc_old', name: 'Old catalogue', description: 'Retired in 2025', disabled: true, stockLocationIds: [] },
];
const LOCATIONS = [
  { id: 'loc_hn', name: 'Hanoi warehouse' },
  { id: 'loc_sg', name: 'Saigon warehouse' },
  { id: 'loc_dn', name: 'Da Nang depot' },
];

test.beforeEach(({ backend }) => {
  backend.signedInWith(['s1']);
  backend.on('GET /stores/s1/settings', ok(SETTINGS));
  backend.on('GET /stores/s1/rating-summary', ok({ storeId: 's1', ratingCount: 12, averageRating: 4.58, ratingCounts: { 5: 8, 4: 3, 3: 1 } }));
  backend.on('GET /regions', ok(REGIONS));
  backend.on('GET /stores/s1/sales-channels', ok(CHANNELS));
  backend.on('GET /stores/s1/stock-locations', {
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ data: LOCATIONS, meta: { total: LOCATIONS.length, page: 0, limit: 100 }, errors: [] }),
  });
  for (const location of LOCATIONS) backend.on(`GET /stores/s1/stock-locations/${location.id}`, ok(location));
});

/** In-app navigation (a reload would sign out: the session lives in memory). At phone width the menu is collapsed. */
const openSettings = async (page, name) => {
  const menu = page.getByRole('button', { name: 'Menu' });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name, exact: true }).click();
};

test('store settings: edit, verify, save; the form fits the screen', async ({ page, backend }, testInfo) => {
  await signIn(page);
  await openSettings(page, 'Store');
  const form = page.getByRole('form', { name: 'Store settings' });
  await expect(form.getByLabel('Default region')).toHaveValue('reg_vn');
  await expect(form.getByLabel('Default stock location').locator('option:checked')).toHaveText('Hanoi warehouse');
  await page.screenshot({ path: testInfo.outputPath('settings.png'), fullPage: true });

  // Nothing overflows sideways at this width.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);

  await form.getByLabel('Add locales').fill('fr-FR');
  let patches = 0;
  backend.on('PATCH /stores/s1/settings', () => (++patches === 1 ? fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required') : ok({ ...SETTINGS, supportedLocales: [...SETTINGS.supportedLocales, 'fr-FR'] })));
  backend.on('POST /auth/step-up/totp', ok({ stepUpToken: 'proof-1', action: 'STORE_SETTINGS_CHANGE', targetRef: 's1', method: 'TOTP', expiresAt: new Date(Date.now() + 300_000).toISOString() }));
  await form.getByRole('button', { name: 'Save changes' }).click();
  const dialog = page.getByRole('dialog', { name: "Confirm it's you" });
  await dialog.getByRole('button', { name: 'Use authenticator app' }).click();
  await dialog.getByLabel('Verification code').fill('123456');
  await dialog.getByRole('button', { name: 'Verify' }).click();
  await expect(page.getByRole('region', { name: 'Notifications' }).getByText('Store settings saved')).toBeVisible();
  await expect(form.getByText('fr-FR')).toBeVisible();
  expect(patches).toBe(2);
});

// TASK-025 (backend ADR-065): the backend checks currency codes only after the step-up, so the form refuses a
// malformed one first, and sends the rest in canonical upper case.
test('store settings: a malformed currency code is refused before verification; a typed one is sent upper case', async ({ page, backend }, testInfo) => {
  const patches = [];
  backend.on('PATCH /stores/s1/settings', (request) => {
    patches.push(request.postDataJSON());
    return fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required');
  });
  await signIn(page);
  await openSettings(page, 'Store');
  const form = page.getByRole('form', { name: 'Store settings' });
  await expect(form.getByLabel('Default region')).toHaveValue('reg_vn');

  await form.getByLabel('Add currencies').fill('eur, vn, v1d');
  await expect(form.getByLabel('Default currency').locator('option')).toHaveText(['VND', 'USD', 'EUR']);
  await form.getByRole('button', { name: 'Save changes' }).click();
  await expect(form.getByText('Use three-letter codes, such as USD. Check: vn, v1d.').first()).toBeVisible();
  await expect(form.getByLabel('Add currencies')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByRole('dialog', { name: "Confirm it's you" })).toHaveCount(0);
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('settings-currency-refused.png'), fullPage: true });
  expect(await axeViolations(page)).toEqual([]);
  expect(patches).toEqual([]);

  await form.getByLabel('Add currencies').fill(' eur ');
  await form.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('dialog', { name: "Confirm it's you" })).toBeVisible();
  expect(patches).toEqual([{ addCurrencies: ['EUR'] }]);
});

test('store settings pass axe, colour contrast included', async ({ page }) => {
  await signIn(page);
  await openSettings(page, 'Store');
  await expect(page.getByLabel('Default region')).toHaveValue('reg_vn');
  expect(await axeViolations(page)).toEqual([]);
});

test('sales channels: the edit drawer fits the screen and passes axe', async ({ page }, testInfo) => {
  await signIn(page);
  await openSettings(page, 'Sales channels');
  await expect(page.getByRole('rowheader', { name: /Web shop/ })).toContainText('Store default');
  await page.screenshot({ path: testInfo.outputPath('channels.png'), fullPage: true });
  await page.getByRole('button', { name: 'Actions for sales channel Web shop' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  const drawer = page.getByRole('dialog', { name: 'Edit Web shop' });
  await expect(drawer.getByRole('checkbox', { name: 'Da Nang depot' })).toBeVisible();
  await expect(drawer).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: testInfo.outputPath('channel-drawer.png') });
  expect(await axeViolations(page)).toEqual([]);
});

test('regions are listed read-only', async ({ page }, testInfo) => {
  await signIn(page);
  await openSettings(page, 'Regions');
  await expect(page.getByRole('rowheader', { name: /Vietnam/ })).toContainText('Store default');
  await page.screenshot({ path: testInfo.outputPath('regions.png'), fullPage: true });
  expect(await axeViolations(page)).toEqual([]);
});
