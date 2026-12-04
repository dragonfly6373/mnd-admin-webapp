// Store configuration (TASK-009) through the real app: routes, store context, step-up, query refresh.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, LATER, meResponse, ok, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const SETTINGS = Object.freeze({
  storeId: 's1',
  name: 'Store S1',
  defaultCurrencyCode: 'VND',
  supportedCurrencies: [{ code: 'VND', precision: 0 }],
  supportedLocales: ['vi-VN'],
  defaultRegionId: 'reg_vn',
  defaultSalesChannelId: 'sc_web',
  defaultLocationId: 'loc_hn',
  reservationExpiryMinutes: 15,
  incomplete: false,
});
const REGIONS = [
  { regionId: 'reg_vn', name: 'Vietnam', currencyCode: 'VND', currencyPrecision: 0, automaticTaxes: true, enabledPaymentProviderIds: ['cod', 'vnpay'] },
  { regionId: 'reg_intl', name: 'International', currencyCode: 'USD', currencyPrecision: 2, automaticTaxes: false, enabledPaymentProviderIds: [] },
];
const CHANNELS = [
  { id: 'sc_web', name: 'Web shop', description: 'Main storefront', disabled: false, stockLocationIds: ['loc_hn', 'loc_sg'], regionId: 'reg_vn' },
  { id: 'sc_pos', name: 'Pop-up', description: null, disabled: false, stockLocationIds: ['loc_sg'] },
  { id: 'sc_old', name: 'Old catalogue', description: null, disabled: true, stockLocationIds: [] },
];
const LOCATIONS = { loc_hn: 'Hanoi warehouse', loc_sg: 'Saigon warehouse' };

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  localStorage.clear();
});

/** Signs in at `path` with the store-configuration reads answered. */
const RATING = { storeId: 's1', ratingCount: 4, averageRating: 4.25, ratingCounts: { 5: 2, 4: 2 } };

async function signedInAt(path, { permissions, settings = SETTINGS, rating = ok(RATING) } = {}) {
  const me = permissions ? meResponse({ stores: [{ storeId: 's1', permissions }] }) : undefined;
  const view = renderApp({ path, ...(me && { me }) });
  const { backend } = view;
  backend.on('POST /auth/login', sessionLogin());
  backend.fallback('GET /stores/s1/settings', ok(settings));
  backend.fallback('GET /regions', ok(REGIONS));
  if (rating) backend.fallback('GET /stores/s1/rating-summary', rating);
  backend.fallback('GET /stores/s1/sales-channels', ok(CHANNELS));
  for (const [id, name] of Object.entries(LOCATIONS)) backend.fallback(`GET /stores/s1/stock-locations/${id}`, ok({ id, name }));
  await pasteIdToken();
  return view;
}

const form = () => screen.findByRole('form', { name: 'Store settings' });
const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);
const save = () => screen.getByRole('button', { name: 'Save changes' });

/** Answers the step-up dialog with an authenticator code; `then` is the retried request's answer. */
async function verifyWithTotp(backend, key, then) {
  expect(await screen.findByRole('heading', { name: "Confirm it's you" })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Use authenticator app' }));
  fireEvent.change(screen.getByLabelText('Verification code'), { target: { value: '123456' } });
  backend.on('POST /auth/step-up/totp', ok({ stepUpToken: 'proof-1', action: 'STORE_SETTINGS_CHANGE', targetRef: 's1', method: 'TOTP', expiresAt: LATER }));
  backend.on(key, then);
  fireEvent.click(screen.getByRole('button', { name: 'Verify' }));
}

describe('seller rating card (TASK-050)', () => {
  it('shows the average, the count and the distribution, for a member with no write permission', async () => {
    const { backend } = await signedInAt('/settings/store', { permissions: ['order.read'] });
    const card = (await screen.findByRole('heading', { name: 'Seller rating' }, { timeout: 5000 })).closest('section');
    expect(await within(card).findByText('4.25')).toBeTruthy();
    expect(card.textContent).toContain('out of 5 from 4 ratings');
    expect(within(card).getByLabelText('5 star ratings: 2 of 4')).toBeTruthy();
    expect(within(card).getByLabelText('1 star ratings: 0 of 4')).toBeTruthy();
    expect(backend.last('GET /stores/s1/rating-summary').url).toBe('/api/stores/s1/rating-summary');
    expect(await axeViolations(card)).toEqual([]);
  });

  it('says when the store has no ratings yet', async () => {
    await signedInAt('/settings/store', { rating: ok({ storeId: 's1', ratingCount: 0, averageRating: '0.00', ratingCounts: {} }) });
    expect(await screen.findByText(/No ratings yet/, {}, { timeout: 5000 })).toBeTruthy();
  });

  it('a failed rating read shows its error in the card only; the settings still open', async () => {
    await signedInAt('/settings/store', { rating: fail(404, 'NOT_FOUND', 'Store not found') });
    expect(await form()).toBeTruthy();
    const card = screen.getByRole('heading', { name: 'Seller rating' }).closest('section');
    expect(await within(card).findByRole('alert', {}, { timeout: 5000 })).toBeTruthy();
  });
});

describe('store settings page (TASK-009)', () => {
  it('shows the settings with names for the region, channel and location', async () => {
    await signedInAt('/settings/store');
    await form();
    expect(screen.getByRole('rowheader', { name: 'VND' })).toBeTruthy();
    expect(screen.getByLabelText('Default currency').value).toBe('VND');
    await waitFor(() => expect(screen.getByRole('option', { name: 'Vietnam (VND)' }).selected).toBe(true));
    expect(screen.getByRole('option', { name: 'Web shop' }).selected).toBe(true);
    await waitFor(() => expect(screen.getByRole('option', { name: 'Hanoi warehouse' }).selected).toBe(true));
    expect(screen.getByRole('option', { name: 'Old catalogue (disabled)' }).disabled).toBe(true);
    expect(screen.getByLabelText('Minutes before a reservation expires').value).toBe('15');
    expect(save().disabled).toBe(true); // nothing changed yet
  });

  it('a member without store.settings.manage gets a read-only view and location IDs without inventory.read', async () => {
    const { backend } = await signedInAt('/settings/store', { permissions: ['feedback.moderate'] });
    await form();
    expect(screen.getByText(/View only/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull();
    expect(screen.getByLabelText('Add currencies').disabled).toBe(true);
    await waitFor(() => expect(screen.getByRole('option', { name: 'loc_hn' }).selected).toBe(true));
    expect(backend.calls.some((c) => c.key.startsWith('GET /stores/s1/stock-locations'))).toBe(false);
  });

  it('saves only the changed fields in one request, after step-up, and refreshes the header summary', async () => {
    const { backend } = await signedInAt('/settings/store');
    await form();
    fireEvent.change(screen.getByLabelText('Add currencies'), { target: { value: 'usd' } });
    fireEvent.change(screen.getByLabelText('Default currency'), { target: { value: 'USD' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Use the global default' }));
    const summaryReads = backend.calls.filter((c) => c.key === 'GET /stores/s1').length;

    backend.on('PATCH /stores/s1/settings', fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required'));
    fireEvent.click(save());
    const saved = { ...SETTINGS, defaultCurrencyCode: 'USD', supportedCurrencies: [...SETTINGS.supportedCurrencies, { code: 'USD', precision: 2 }], reservationExpiryMinutes: null };
    await verifyWithTotp(backend, 'PATCH /stores/s1/settings', ok(saved));

    expect(await toast('Store settings saved')).toBeTruthy();
    const patch = backend.last('PATCH /stores/s1/settings');
    expect(patch.body).toEqual({ addCurrencies: ['USD'], defaultCurrencyCode: 'USD', reservationExpiry: { minutes: null } });
    expect(patch.headers.get('X-Step-Up-Token')).toBe('proof-1');
    expect(await screen.findByRole('rowheader', { name: 'USD' })).toBeTruthy();
    expect(screen.getByLabelText('Add currencies').value).toBe(''); // the form starts again from the saved settings
    expect(save().disabled).toBe(true);
    await waitFor(() => expect(backend.calls.filter((c) => c.key === 'GET /stores/s1').length).toBeGreaterThan(summaryReads));
  });

  it('a 400 puts the backend message next to the field and in the error summary', async () => {
    const { backend } = await signedInAt('/settings/store');
    await form();
    fireEvent.change(screen.getByLabelText('Add currencies'), { target: { value: 'XYZ' } });
    backend.on('PATCH /stores/s1/settings', fail(400, 'VALIDATION_ERROR', 'addCurrencies[0]: unknown currency code'));
    fireEvent.click(save());
    const summary = await screen.findByRole('heading', { name: 'Fix the following, then try again' });
    expect(summary.closest('section').textContent).toContain('Add currencies: unknown currency code');
    expect(screen.getByLabelText('Add currencies').getAttribute('aria-invalid')).toBe('true');
    expect(backend.calls.filter((c) => c.key === 'POST /auth/step-up/totp')).toHaveLength(0);
  });

  it('refuses a malformed currency code before verification and never offers it as the default (TASK-025)', async () => {
    const { backend } = await signedInAt('/settings/store');
    await form();
    fireEvent.change(screen.getByLabelText('Add currencies'), { target: { value: 'usd, vn, v1d' } });
    const options = [...screen.getByLabelText('Default currency').options].map((o) => o.value);
    expect(options).toEqual(['VND', 'USD']);
    fireEvent.click(save());
    const summary = await screen.findByRole('heading', { name: 'Fix the following, then try again' });
    expect(summary.closest('section').textContent).toContain('Use three-letter codes, such as USD. Check: vn, v1d.');
    expect(screen.getByLabelText('Add currencies').getAttribute('aria-invalid')).toBe('true');
    expect(backend.calls.some((c) => c.key === 'PATCH /stores/s1/settings')).toBe(false); // no step-up, no phone code
  });

  it('shows the backend\'s form-level invalid currency 400 in the summary (backend ADR-065)', async () => {
    const { backend } = await signedInAt('/settings/store');
    await form();
    fireEvent.change(screen.getByLabelText('Add currencies'), { target: { value: ' eur ' } });
    backend.on('PATCH /stores/s1/settings', fail(400, 'VALIDATION_ERROR', 'Currency code must be three letters (ISO 4217)'));
    fireEvent.click(save());
    const summary = await screen.findByRole('heading', { name: 'Fix the following, then try again' });
    expect(summary.closest('section').textContent).toContain('Currency code must be three letters (ISO 4217)');
    expect(backend.last('PATCH /stores/s1/settings').body).toEqual({ addCurrencies: ['EUR'] });
  });

  it('checks the expiry and the channel/location pair before asking for verification', async () => {
    const { backend } = await signedInAt('/settings/store');
    await form();
    await screen.findByRole('option', { name: 'Pop-up' });
    fireEvent.change(screen.getByLabelText('Default sales channel'), { target: { value: 'sc_pos' } });
    // Hanoi is not linked to the pop-up channel, so the location is cleared and must be chosen again.
    expect(screen.getByLabelText('Default stock location').value).toBe('');
    fireEvent.change(screen.getByLabelText('Minutes before a reservation expires'), { target: { value: '0' } });
    fireEvent.click(save());
    expect(await screen.findByRole('heading', { name: 'Fix the following, then try again' })).toBeTruthy();
    expect(screen.getByText(/Choose a stock location linked to the new sales channel/, { selector: '.field-error' })).toBeTruthy();
    expect(screen.getByText(/whole number of minutes/, { selector: '.field-error' })).toBeTruthy();
    expect(backend.calls.filter((c) => c.key === 'PATCH /stores/s1/settings')).toHaveLength(0);
  });

  it('cancelling verification keeps the changes', async () => {
    const { backend } = await signedInAt('/settings/store');
    await form();
    fireEvent.change(screen.getByLabelText('Add locales'), { target: { value: 'en-US' } });
    backend.on('PATCH /stores/s1/settings', fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required'));
    fireEvent.click(save());
    expect(await screen.findByRole('heading', { name: "Confirm it's you" })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await toast('Not saved')).toBeTruthy();
    expect(screen.getByLabelText('Add locales').value).toBe('en-US');
  });

  it('a 403 that is not step-up shows access denied', async () => {
    const { backend } = await signedInAt('/settings/store');
    await form();
    fireEvent.change(screen.getByLabelText('Add locales'), { target: { value: 'en-US' } });
    backend.on('PATCH /stores/s1/settings', fail(403, 'FORBIDDEN', 'Access is denied'));
    fireEvent.click(save());
    expect(await screen.findByText(/Access denied/)).toBeTruthy();
  });

  it('discard returns to the saved settings', async () => {
    await signedInAt('/settings/store');
    await form();
    fireEvent.change(screen.getByLabelText('Add locales'), { target: { value: 'en-US' } });
    expect(save().disabled).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(screen.getByLabelText('Add locales').value).toBe('');
    expect(save().disabled).toBe(true);
  });

  it('asks before leaving with unsaved changes', async () => {
    const { router } = await signedInAt('/settings/store');
    await form();
    fireEvent.change(screen.getByLabelText('Add locales'), { target: { value: 'en-US' } });
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name: 'Dashboard' }));
    expect(await screen.findByRole('heading', { name: 'Discard unsaved changes?' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Discard unsaved changes?' })).toBeNull());
    expect(router.state.location.pathname).toBe('/settings/store');
    expect(screen.getByLabelText('Add locales').value).toBe('en-US');

    fireEvent.click(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name: 'Dashboard' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Discard changes' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  it('warns when checkout defaults are missing', async () => {
    await signedInAt('/settings/store', { settings: { ...SETTINGS, defaultRegionId: null, defaultSalesChannelId: null, defaultLocationId: null, incomplete: true } });
    await form();
    expect(screen.getByText(/until it has a default region, a default sales channel/)).toBeTruthy();
    expect(screen.getByLabelText('Default region').value).toBe('');
  });

  it('has no axe violations', async () => {
    await signedInAt('/settings/store');
    const element = await form();
    await screen.findByRole('option', { name: 'Vietnam (VND)' });
    expect(await axeViolations(element)).toEqual([]);
  });
});

describe('store settings error summary focus', () => {
  it('takes focus once after a failed save, not again while the person types', async () => {
    await signedInAt('/settings/store');
    await form();
    fireEvent.change(screen.getByLabelText('Minutes before a reservation expires'), { target: { value: '0' } });
    fireEvent.click(save());
    const summary = (await screen.findByRole('heading', { name: 'Fix the following, then try again' })).closest('section');
    await waitFor(() => expect(document.activeElement).toBe(summary));
    const input = screen.getByLabelText('Add locales');
    input.focus();
    fireEvent.change(input, { target: { value: 'en' } });
    expect(document.activeElement).toBe(input);
  });
});

describe('regions page (TASK-009)', () => {
  it('lists the shared regions read-only and marks the store default', async () => {
    await signedInAt('/settings/regions');
    const vietnam = await screen.findByRole('rowheader', { name: /Vietnam/ });
    await waitFor(() => expect(vietnam.textContent).toContain('Store default'));
    expect(screen.getByRole('rowheader', { name: 'International' })).toBeTruthy();
    expect(screen.getByText('cod, vnpay')).toBeTruthy();
    expect(screen.getByText(/Read only/)).toBeTruthy();
  });
});

describe('sales channels page (TASK-009)', () => {
  const ownerPermissions = ['store.sales_channels.manage', 'inventory.read'];
  const openEdit = async (name) => {
    fireEvent.click(await screen.findByRole('button', { name: `Actions for sales channel ${name}` }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));
    return screen.findByRole('form', { name: 'Edit sales channel' });
  };
  const withLocations = (backend) =>
    backend.fallback('GET /stores/s1/stock-locations', () =>
      new Response(JSON.stringify({ data: [{ id: 'loc_dn', name: 'Da Nang depot' }, ...Object.entries(LOCATIONS).map(([id, name]) => ({ id, name }))], meta: { total: 3, page: 0, limit: 100 }, errors: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

  it('lists channels with location names, status and the store default', async () => {
    await signedInAt('/settings/sales-channels');
    const web = await screen.findByRole('rowheader', { name: /Web shop/ });
    await waitFor(() => expect(web.textContent).toContain('Store default'));
    const row = web.closest('tr');
    await waitFor(() => expect(row.textContent).toContain('Hanoi warehouse, Saigon warehouse'));
    expect(screen.getByRole('rowheader', { name: /Old catalogue/ }).closest('tr').textContent).toContain('Disabled');
  });

  it('a member without a manage permission only views', async () => {
    await signedInAt('/settings/sales-channels', { permissions: ['feedback.moderate'] });
    await screen.findByRole('rowheader', { name: /Web shop/ });
    expect(screen.getByText(/View only/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'New sales channel' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Actions for/ })).toBeNull();
  });

  it('platform.sales_channels.manage allows edits without the store code', async () => {
    const view = renderApp({
      path: '/settings/sales-channels',
      me: meResponse({ stores: [{ storeId: 's1', permissions: ['order.read'] }], platformPermissions: ['platform.sales_channels.manage'], mfaEnabled: true }),
    });
    view.backend.on('POST /auth/login', sessionLogin());
    view.backend.fallback('GET /stores/s1/settings', ok(SETTINGS));
    view.backend.fallback('GET /stores/s1/sales-channels', ok(CHANNELS));
    await pasteIdToken();
    expect(await screen.findByRole('button', { name: 'New sales channel' })).toBeTruthy();
  });

  it('creates a channel with a picked location in one verified request', async () => {
    const { backend } = await signedInAt('/settings/sales-channels', { permissions: ownerPermissions });
    withLocations(backend);
    fireEvent.click(await screen.findByRole('button', { name: 'New sales channel' }));
    const drawer = await screen.findByRole('form', { name: 'New sales channel' });
    fireEvent.change(within(drawer).getByLabelText(/^Name/), { target: { value: 'Market stall' } });
    fireEvent.click(await within(drawer).findByRole('checkbox', { name: 'Da Nang depot' }));
    expect(within(drawer).queryByLabelText('Link other locations by ID')).toBeNull(); // the whole list fits one page
    const reads = backend.calls.filter((c) => c.key === 'GET /stores/s1/sales-channels').length;

    backend.on('POST /stores/s1/sales-channels', fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required'));
    fireEvent.click(within(drawer).getByRole('button', { name: 'Create channel' }));
    await verifyWithTotp(backend, 'POST /stores/s1/sales-channels', ok({ id: 'sc_new', name: 'Market stall', description: null, disabled: false, stockLocationIds: ['loc_dn'] }));

    expect(await toast('Sales channel created')).toBeTruthy();
    const post = backend.last('POST /stores/s1/sales-channels');
    expect(post.body).toEqual({ name: 'Market stall', disabled: false, stockLocationIds: ['loc_dn'] });
    expect(post.headers.get('X-Step-Up-Token')).toBe('proof-1');
    expect(screen.queryByRole('form', { name: 'New sales channel' })).toBeNull();
    await waitFor(() => expect(backend.calls.filter((c) => c.key === 'GET /stores/s1/sales-channels').length).toBeGreaterThan(reads));
  });

  it('an edit sends only the changes; a 409 keeps the drawer open with the reason', async () => {
    const { backend } = await signedInAt('/settings/sales-channels', { permissions: ownerPermissions });
    withLocations(backend);
    const drawer = await openEdit('Web shop');
    fireEvent.click(within(drawer).getByRole('switch', { name: 'Enabled' }));
    fireEvent.click(await within(drawer).findByRole('checkbox', { name: 'Saigon warehouse' }));
    backend.on('PATCH /stores/s1/sales-channels/sc_web', fail(409, 'DOMAIN_CONFLICT', 'The channel is the default sales channel of 1 active store'));
    fireEvent.click(within(drawer).getByRole('button', { name: 'Save channel' }));

    const summary = await within(drawer).findByRole('heading', { name: 'Fix the following, then try again' });
    expect(summary.closest('section').textContent).toContain('default sales channel of 1 active store');
    expect(backend.last('PATCH /stores/s1/sales-channels/sc_web').body).toEqual({ disabled: true, removeStockLocationIds: ['loc_sg'] });
    expect(screen.getByRole('form', { name: 'Edit sales channel' })).toBeTruthy();
  });

  it('shows each channel region, says what the link does, and offers it only with the permission', async () => {
    const { backend } = await signedInAt('/settings/sales-channels', { permissions: ownerPermissions });
    const web = await screen.findByRole('rowheader', { name: /Web shop/ });
    await waitFor(() => expect(web.closest('tr').textContent).toContain('Vietnam'));
    expect(screen.getByRole('rowheader', { name: /Pop-up/ }).closest('tr').textContent).toContain('Not linked');
    expect(screen.getByText(/search shows no prices for it, and price and region filters match nothing/)).toBeTruthy();
    expect(backend.last('GET /regions').url).toBe('/api/regions');
  });

  it('links a region with a step-up and sends the region id, then refreshes the list', async () => {
    const { backend } = await signedInAt('/settings/sales-channels', { permissions: ownerPermissions });
    fireEvent.click(await screen.findByRole('button', { name: 'Actions for sales channel Pop-up' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Set region' }));
    const dialog = await screen.findByRole('dialog', { name: 'Region of Pop-up' });
    expect(within(dialog).getByRole('button', { name: 'Save region' }).disabled).toBe(true); // nothing changed
    await waitFor(() => expect(within(dialog).getByRole('option', { name: 'International (USD)' })).toBeTruthy());
    fireEvent.change(within(dialog).getByLabelText('Region'), { target: { value: 'reg_intl' } });
    const reads = backend.calls.filter((c) => c.key === 'GET /stores/s1/sales-channels').length;
    backend.on('PUT /stores/s1/sales-channels/sc_pos/region', fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save region' }));
    await verifyWithTotp(backend, 'PUT /stores/s1/sales-channels/sc_pos/region', ok({ ...CHANNELS[1], regionId: 'reg_intl' }));
    expect(await toast('Region linked')).toBeTruthy();
    expect(backend.last('PUT /stores/s1/sales-channels/sc_pos/region').body).toEqual({ regionId: 'reg_intl' });
    await waitFor(() => expect(backend.calls.filter((c) => c.key === 'GET /stores/s1/sales-channels').length).toBeGreaterThan(reads));
  });

  it('clears the link with a blank region id; an unknown linked region is kept visible', async () => {
    const { backend } = await signedInAt('/settings/sales-channels', { permissions: ownerPermissions });
    fireEvent.click(await screen.findByRole('button', { name: 'Actions for sales channel Web shop' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Set region' }));
    const dialog = await screen.findByRole('dialog', { name: 'Region of Web shop' });
    await waitFor(() => expect(within(dialog).getByRole('option', { name: 'Vietnam (VND)' })).toBeTruthy());
    fireEvent.change(within(dialog).getByLabelText('Region'), { target: { value: '' } });
    backend.on('PUT /stores/s1/sales-channels/sc_web/region', fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save region' }));
    await verifyWithTotp(backend, 'PUT /stores/s1/sales-channels/sc_web/region', ok({ ...CHANNELS[0], regionId: null }));
    expect(await toast('Region cleared')).toBeTruthy();
    expect(backend.last('PUT /stores/s1/sales-channels/sc_web/region').body).toEqual({ regionId: '' });
  });

  it('a holder without the permission sees the region but has no way to set it', async () => {
    await signedInAt('/settings/sales-channels', { permissions: ['feedback.moderate'] });
    expect(await screen.findByRole('rowheader', { name: /Web shop/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Actions for/ })).toBeNull();
  });

  it('without the location list, IDs can be typed; a disabled channel cannot get new links', async () => {
    const { backend } = await signedInAt('/settings/sales-channels', { permissions: ['store.sales_channels.manage'] });
    const drawer = await openEdit('Old catalogue');
    // Locations already used by some channel are still offered.
    expect(within(drawer).getByRole('checkbox', { name: 'loc_hn' })).toBeTruthy();
    fireEvent.change(within(drawer).getByLabelText('Link other locations by ID'), { target: { value: 'loc_dn' } });
    fireEvent.click(within(drawer).getByRole('button', { name: 'Save channel' }));
    expect(await within(drawer).findByText(/A disabled channel cannot get new stock locations/, { selector: '.field-error' })).toBeTruthy();
    expect(backend.calls.some((c) => c.key === 'PATCH /stores/s1/sales-channels/sc_old')).toBe(false);
    expect(backend.calls.some((c) => c.key.startsWith('GET /stores/s1/stock-locations'))).toBe(false);
  });

  it('the drawer has no axe violations', async () => {
    const { backend } = await signedInAt('/settings/sales-channels', { permissions: ownerPermissions });
    withLocations(backend);
    const drawer = await openEdit('Web shop');
    await within(drawer).findByRole('checkbox', { name: 'Da Nang depot' });
    expect(await axeViolations(screen.getByRole('dialog'))).toEqual([]);
  });
});
