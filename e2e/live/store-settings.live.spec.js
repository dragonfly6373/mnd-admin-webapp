// TASK-015 live check of store configuration (TASK-009) on the seeded store: the settings as returned, a save with
// a real phone step-up (code from Mailpit), the regions list and the sales channels list.
//
// Phone codes are scarce (ADR-029: 2 per 5 minutes and 5 per day per phone, step-up included), so the save runs
// as the manager, whose default role has store.settings.manage. Every sales-channel write also consumes a step-up
// proof (backend SalesChannelStaffService), and only the owner has store.sales_channels.manage (backend V049), so
// the channel writes spend three of the owner's codes and wait out the 5-minute window (`stepUpByPhone`).
import { STORE, USERS } from './support/dev-stack.js';
import { checkScreen, expect, openNav, signInLive, stepUpByPhone, test, useRole } from './support/live.js';

const form = (page) => page.getByRole('form', { name: 'Store settings' });

const channelsPath = `/api/stores/${STORE.id}/sales-channels`;
/** Statuses of the channel writes (`POST` and `PATCH` under the store's sales channels), in order. */
function channelWrites(page) {
  const statuses = [];
  page.on('response', (r) => {
    const method = r.request().method();
    if ((method === 'POST' || method === 'PATCH') && new URL(r.url()).pathname.startsWith(channelsPath)) statuses.push(`${method} ${r.status()}`);
  });
  return statuses;
}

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

test.describe('owner, sales-channel writes (TASK-009)', () => {
  useRole(USERS.owner);

  // Three step-ups by phone: the third waits until the first leaves the 5-minute window (ADR-029), so up to ~6
  // minutes. Channels cannot be deleted (no route), so the new one ends disabled and renamed "(retired)".
  test('creates a channel, edits and disables it, and is refused disabling the default channel', async ({ page }, testInfo) => {
    test.setTimeout(10 * 60_000);
    const writes = channelWrites(page);
    const name = `Live channel ${Date.now().toString(36)}`;
    const retired = `${name} (retired)`;
    const onScreen = (name) => checkScreen(page, testInfo, `live-channel-${name}`);

    await signInLive(page, USERS.owner);
    await openNav(page, 'Sales channels');
    await expect(page.getByRole('rowheader', { name: new RegExp(STORE.channel.name) })).toContainText('Store default');

    // Create: enabled, a description, no stock location.
    await page.getByRole('button', { name: 'New sales channel' }).first().click();
    const create = page.getByRole('dialog', { name: 'New sales channel' });
    await expect(create.getByLabel('Name')).toBeFocused();
    await create.getByLabel('Name').fill(name);
    await create.getByLabel('Description').fill('Made by the admin live suite (TASK-015).');
    await checkScreen(page, testInfo, 'live-channel-create');
    await create.getByRole('button', { name: 'Create channel' }).click();
    await stepUpByPhone(page, USERS.owner, { onScreen });
    await expect(page.getByRole('region', { name: 'Notifications' }).getByText('Sales channel created')).toBeVisible();
    await expect(create).toBeHidden();
    const row = page.getByRole('row', { name: new RegExp(name) });
    await expect(row).toContainText('Enabled');
    await expect(row).toContainText('Made by the admin live suite');

    // Edit: rename, clear the description and disable, in one PATCH.
    await page.getByRole('button', { name: `Actions for sales channel ${name}` }).click();
    await page.getByRole('menuitem', { name: 'Edit' }).click();
    const edit = page.getByRole('dialog', { name: `Edit ${name}` });
    await edit.getByLabel('Name').fill(retired);
    await edit.getByLabel('Description').fill('');
    await edit.getByLabel('Enabled').uncheck();
    await edit.getByRole('button', { name: 'Save channel' }).click();
    await stepUpByPhone(page, USERS.owner);
    await expect(page.getByRole('region', { name: 'Notifications' }).getByText('Sales channel saved')).toBeVisible();
    await expect(edit).toBeHidden();
    const retiredRow = page.getByRole('row', { name: retired });
    await expect(retiredRow).toContainText('Disabled');
    await expect(retiredRow).not.toContainText('Made by the admin live suite');
    await checkScreen(page, testInfo, 'live-channels-after-edit');

    // The store's default channel cannot be disabled: 409 after the step-up, shown in the drawer, nothing changed.
    await page.getByRole('button', { name: `Actions for sales channel ${STORE.channel.name}` }).click();
    await page.getByRole('menuitem', { name: 'Edit' }).click();
    const defaultEdit = page.getByRole('dialog', { name: `Edit ${STORE.channel.name}` });
    await defaultEdit.getByLabel('Enabled').uncheck();
    await defaultEdit.getByRole('button', { name: 'Save channel' }).click();
    await stepUpByPhone(page, USERS.owner);
    const summary = defaultEdit.getByRole('region', { name: 'Fix the following, then try again' });
    await expect(summary).toContainText('default sales channel of');
    await expect(defaultEdit.getByLabel('Enabled')).not.toBeChecked();
    await checkScreen(page, testInfo, 'live-channel-default-409');
    await defaultEdit.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('row', { name: new RegExp(STORE.channel.name) })).toContainText('Enabled');

    // Each write: 403 STEP_UP_REQUIRED, then the answer with the proof.
    expect(writes).toEqual(['POST 403', 'POST 200', 'PATCH 403', 'PATCH 200', 'PATCH 403', 'PATCH 409']);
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
