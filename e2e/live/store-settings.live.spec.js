// TASK-015 live check of store configuration (TASK-009) on the seeded store: the settings as returned, a save with
// a real phone step-up (code from Mailpit), the regions list and the sales channels list.
//
// Phone codes are scarce (ADR-029: 2 per 5 minutes and 5 per day per phone, step-up included), so the save runs
// as the manager, whose default role has store.settings.manage. Every sales-channel write also consumes a step-up
// proof (backend SalesChannelStaffService), so creating and editing a channel and the 409 for disabling the
// default channel are a separate live check, run when a phone has codes to spare (TASK-015 "Build steps 2-3").
import { STORE, USERS } from './support/dev-stack.js';
import { checkScreen, expect, openNav, signInLive, stepUpByPhone, test, useRole } from './support/live.js';

const form = (page) => page.getByRole('form', { name: 'Store settings' });

test.describe('owner', () => {
  useRole(USERS.owner);

  test('settings, regions and sales channels show the seeded defaults', async ({ page }, testInfo) => {
    await signInLive(page, USERS.owner);
    await openNav(page, 'Store');
    await expect(form(page).getByLabel('Default region')).toHaveValue(STORE.region.id);
    await expect(form(page).getByLabel('Default sales channel')).toHaveValue(STORE.channel.id);
    await expect(form(page).getByLabel('Default stock location').locator('option:checked')).toHaveText(STORE.location.name);
    await checkScreen(page, testInfo, 'live-store-settings');

    await openNav(page, 'Regions');
    await expect(page.getByRole('rowheader', { name: new RegExp(STORE.region.name) })).toContainText('Store default');
    await checkScreen(page, testInfo, 'live-regions');

    await openNav(page, 'Sales channels');
    await expect(page.getByRole('rowheader', { name: new RegExp(STORE.channel.name) })).toContainText('Store default');
    await checkScreen(page, testInfo, 'live-sales-channels');
  });
});

test.describe('owner, currency codes (TASK-025, backend ADR-065)', () => {
  useRole(USERS.owner);

  // Read-only: the malformed code is refused in the form, so no PATCH is sent and no phone code is spent.
  test('the seeded currency compares as the default, and a malformed code never reaches the backend', async ({ page }, testInfo) => {
    const patches = [];
    page.on('request', (r) => {
      if (r.method() === 'PATCH' && new URL(r.url()).pathname.endsWith('/settings')) patches.push(r.url());
    });
    await signInLive(page, USERS.owner);
    await openNav(page, 'Store');
    const settings = form(page);
    await expect(settings.getByRole('row', { name: new RegExp(`^${STORE.region.currency}\\b`) })).toContainText('Default');
    await expect(settings.getByLabel('Default currency')).toHaveValue(STORE.region.currency);
    await expect(settings.getByLabel('Default region').locator('option:checked')).toHaveText(`${STORE.region.name} (${STORE.region.currency})`);

    await settings.getByLabel('Add currencies').fill('vn, v1d');
    await settings.getByRole('button', { name: 'Save changes' }).click();
    await expect(settings.getByText('Use three-letter codes, such as USD. Check: vn, v1d.').first()).toBeVisible();
    await expect(page.getByRole('dialog', { name: "Confirm it's you" })).toHaveCount(0);
    await checkScreen(page, testInfo, 'live-store-settings-currency-refused');
    expect(patches).toEqual([]);
    await settings.getByRole('button', { name: 'Discard changes' }).click();
  });
});

test.describe('manager', () => {
  useRole(USERS.manager);

  test('saves a reservation expiry with a real phone step-up', async ({ page }, testInfo) => {
    await signInLive(page, USERS.manager);
    await openNav(page, 'Store');
    await expect(form(page).getByLabel('Default region')).toHaveValue(STORE.region.id);

    // A value that differs from the saved one, so the save is a real change. Not restored afterwards: a restore
    // would spend another phone code, and any custom expiry is valid for the dev store.
    await form(page).getByRole('radio', { name: 'Custom time for this store' }).check();
    const minutes = form(page).getByLabel('Minutes before a reservation expires');
    const next = (await minutes.inputValue()) === '17' ? '18' : '17';
    await minutes.fill(next);

    const patches = [];
    page.on('response', (r) => {
      if (r.request().method() === 'PATCH' && new URL(r.url()).pathname === `/api/stores/${STORE.id}/settings`) patches.push(r.status());
    });
    await form(page).getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('dialog', { name: "Confirm it's you" }).getByRole('button', { name: 'Text me a code' })).toBeVisible();
    await checkScreen(page, testInfo, 'live-step-up');
    await stepUpByPhone(page, USERS.manager, { onScreen: (name) => checkScreen(page, testInfo, `live-${name}`) });

    await expect(page.getByRole('region', { name: 'Notifications' }).getByText('Store settings saved')).toBeVisible();
    await expect(minutes).toHaveValue(next);
    expect(patches).toEqual([403, 200]);
  });
});
