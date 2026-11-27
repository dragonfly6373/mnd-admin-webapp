// Variant base prices (TASK-008 slice 1) through the real app, against backend E04-T13 at a5705e1:
// GET/PUT /stores/{storeId}/products/{productId}/variants/{variantId}/prices with pricing.manage or
// platform.pricing.manage, the owner (404) and stall (403) rules, and exact decimal strings for money.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, meResponse, ok, paged, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const VARIANT = { id: 'var1', title: 'Small', sku: 'SHIRT-S', barcode: null, ean: null, upc: null, thumbnail: null, rank: 0, manageInventory: true, allowBackorder: false, weight: null, length: null, height: null, width: null, originCountry: null, hsCode: null, midCode: null, material: null, options: [], images: [] };
const PRODUCT = {
  id: 'p1', title: 'Linen shirt', handle: 'linen-shirt', subtitle: null, description: null, status: 'published', thumbnail: null, giftcard: false,
  discountable: true, weight: null, length: null, height: null, width: null, originCountry: null, hsCode: null, midCode: null, material: null,
  collectionId: null, typeId: null, tagIds: [], categories: [], images: [], options: [], variants: [VARIANT], salesChannelIds: [], ownerStoreId: null,
  createdAt: '2026-11-19T10:00:00Z', updatedAt: '2026-11-19T10:00:00Z',
};
const SETTINGS = { storeId: 's1', name: 'Store S1', defaultCurrencyCode: 'VND', supportedCurrencies: [{ code: 'VND', precision: 0 }, { code: 'USD', precision: 2 }], supportedLocales: ['vi-VN'], defaultRegionId: null, defaultSalesChannelId: null, defaultLocationId: null, reservationExpiryMinutes: null, incomplete: false };
const PRICES_PATH = '/stores/s1/products/p1/variants/var1/prices';
const prices = (list, priceSetId = list.length ? 'ps1' : null) => ({ productId: 'p1', variantId: 'var1', priceSetId, prices: list });
const SAVED = prices([{ id: 'pr1', currencyCode: 'VND', amount: 120000, minQuantity: null, maxQuantity: 9 }]);

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const only = (permissions, extra = {}) => meResponse({ stores: [{ storeId: 's1', permissions }], ...extra });

async function at({ me = meResponse() } = {}) {
  const view = renderApp({ path: '/catalog/products/p1', me });
  const { backend } = view;
  backend.on('POST /auth/login', sessionLogin());
  backend.fallback('GET /stores/s1/products/p1', ok(PRODUCT));
  backend.fallback('GET /stores/s1/settings', ok(SETTINGS));
  backend.fallback('GET /stores/s1/categories', paged([]));
  backend.fallback('GET /stores/s1/collections', paged([]));
  backend.fallback('GET /stores/s1/sales-channels', ok([]));
  await pasteIdToken();
  return view;
}

const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);
async function openPrices() {
  // The first test also loads the lazy catalog chunk, which is slow while the whole suite runs in parallel.
  fireEvent.click(await screen.findByRole('button', { name: 'Actions for variant Small' }, { timeout: 5000 }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Prices' }));
  return screen.findByRole('dialog', { name: 'Prices for Small' });
}
const field = (drawer, price, label) => within(within(drawer).getByRole('group', { name: `Price ${price}` })).getByLabelText(new RegExp(`^${label}`));

describe('variant prices (TASK-008)', () => {
  it('replaces the base prices with exact decimal strings and a tier, then refreshes them', async () => {
    const { backend, container } = await at();
    backend.on(`GET ${PRICES_PATH}`, ok(SAVED), ok(prices([{ id: 'pr1', currencyCode: 'VND', amount: 115000, minQuantity: null, maxQuantity: 9 }, { id: 'pr2', currencyCode: 'VND', amount: 100000, minQuantity: 10, maxQuantity: null }, { id: 'pr3', currencyCode: 'USD', amount: 4.5, minQuantity: null, maxQuantity: null }])));
    backend.on(`PUT ${PRICES_PATH}`, ok(prices([])));
    const drawer = await openPrices();
    expect(await within(drawer).findByRole('group', { name: 'Price 1' })).toBeTruthy();
    expect(field(drawer, 1, 'Amount').value).toBe('120000');
    expect(field(drawer, 1, 'Maximum quantity').value).toBe('9');
    expect(within(drawer).getByRole('button', { name: 'Save prices' }).disabled).toBe(true); // nothing changed yet
    expect(await axeViolations(container)).toEqual([]);

    fireEvent.change(field(drawer, 1, 'Amount'), { target: { value: '115000' } });
    fireEvent.click(within(drawer).getByRole('button', { name: 'Add price' }));
    expect(field(drawer, 2, 'Currency').value).toBe('VND'); // copies the last currency
    fireEvent.change(field(drawer, 2, 'Amount'), { target: { value: '100000' } });
    fireEvent.change(field(drawer, 2, 'Minimum quantity'), { target: { value: '10' } });
    fireEvent.click(within(drawer).getByRole('button', { name: 'Add price' }));
    fireEvent.change(field(drawer, 3, 'Currency'), { target: { value: 'USD' } });
    fireEvent.change(field(drawer, 3, 'Amount'), { target: { value: '4,5' } });
    fireEvent.click(within(drawer).getByRole('button', { name: 'Save prices' }));

    expect(await toast('Prices saved')).toBeTruthy();
    expect(backend.last(`PUT ${PRICES_PATH}`).body).toEqual({
      prices: [
        { currencyCode: 'VND', amount: '115000', maxQuantity: '9' },
        { currencyCode: 'VND', amount: '100000', minQuantity: '10' },
        { currencyCode: 'USD', amount: '4.50' },
      ],
    });
    // The saved prices are read again on the next open.
    const again = await openPrices();
    expect(await within(again).findByRole('group', { name: 'Price 3' })).toBeTruthy();
    expect(field(again, 3, 'Amount').value).toBe('4.50');
  });

  it('checks precision and overlapping tiers before sending; removing every price warns first', async () => {
    const { backend } = await at();
    backend.fallback(`GET ${PRICES_PATH}`, ok(SAVED));
    const drawer = await openPrices();
    fireEvent.change(await within(drawer).findByLabelText(/^Amount/), { target: { value: '120000.5' } });
    fireEvent.click(within(drawer).getByRole('button', { name: 'Add price' }));
    fireEvent.change(field(drawer, 2, 'Amount'), { target: { value: '1' } });
    fireEvent.change(field(drawer, 2, 'Minimum quantity'), { target: { value: '9' } });
    fireEvent.click(within(drawer).getByRole('button', { name: 'Save prices' }));
    const summary = await within(drawer).findByRole('region', { name: 'Fix the following, then try again' });
    expect(within(summary).getByRole('link', { name: /Price 1 amount/ })).toBeTruthy();
    expect(field(drawer, 1, 'Amount').getAttribute('aria-invalid')).toBe('true');
    expect(backend.last(`PUT ${PRICES_PATH}`)).toBeUndefined();

    fireEvent.click(within(drawer).getByRole('button', { name: 'Remove price 2' }));
    fireEvent.click(within(drawer).getByRole('button', { name: 'Remove price 1' }));
    expect(within(drawer).getByText(/Saving with no prices removes every price/)).toBeTruthy();
    backend.on(`PUT ${PRICES_PATH}`, ok(prices([])));
    fireEvent.click(within(drawer).getByRole('button', { name: 'Save prices' }));
    expect(await toast('Prices saved')).toBeTruthy();
    expect(backend.last(`PUT ${PRICES_PATH}`).body).toEqual({ prices: [] });
  });

  it('shows a backend field error at its row; with no answer, locks the rows and sends the same body again', async () => {
    const { backend } = await at();
    backend.fallback(`GET ${PRICES_PATH}`, ok(SAVED));
    backend.on(
      `PUT ${PRICES_PATH}`,
      fail(400, 'VALIDATION_ERROR', 'prices[0].currencyCode: is not an active currency'),
      () => Promise.reject(new TypeError('Failed to fetch')),
      ok(SAVED),
    );
    const drawer = await openPrices();
    fireEvent.change(await within(drawer).findByLabelText(/^Amount/), { target: { value: '130000' } });
    fireEvent.click(within(drawer).getByRole('button', { name: 'Save prices' }));
    expect(await within(drawer).findByText('is not an active currency')).toBeTruthy();

    fireEvent.change(field(drawer, 1, 'Amount'), { target: { value: '125000' } }); // editing clears the old error
    fireEvent.click(within(drawer).getByRole('button', { name: 'Save prices' }));
    expect(await within(drawer).findByText('No answer from the server.')).toBeTruthy();
    expect(within(drawer).getByRole('group', { name: 'Base prices' }).disabled).toBe(true);
    fireEvent.click(within(drawer).getByRole('button', { name: 'Send again' }));
    expect(await toast('Prices saved')).toBeTruthy();
    const puts = backend.calls.filter((c) => c.key === `PUT ${PRICES_PATH}`);
    expect(puts).toHaveLength(3);
    expect(puts[2].body).toEqual(puts[1].body);
    expect(puts[2].body).toEqual({ prices: [{ currencyCode: 'VND', amount: '125000', maxQuantity: '9' }] });
  });

  it('a store with no currencies types the code: sent upper case, a malformed one stays in the form (TASK-025)', async () => {
    const { backend } = await at();
    backend.on('GET /stores/s1/settings', ok({ ...SETTINGS, defaultCurrencyCode: null, supportedCurrencies: [] }));
    backend.fallback(`GET ${PRICES_PATH}`, ok(prices([])));
    backend.on(`PUT ${PRICES_PATH}`, fail(400, 'VALIDATION_ERROR', 'prices[0].currencyCode: must be three letters (ISO 4217)'), ok(prices([{ id: 'pr1', currencyCode: 'USD', amount: 4.5, minQuantity: null, maxQuantity: null }])));
    const drawer = await openPrices();
    fireEvent.click(await within(drawer).findByRole('button', { name: 'Add price' }));
    fireEvent.change(field(drawer, 1, 'Currency'), { target: { value: 'v1d' } });
    fireEvent.change(field(drawer, 1, 'Amount'), { target: { value: '4.5' } });
    fireEvent.click(within(drawer).getByRole('button', { name: 'Save prices' }));
    expect(await within(drawer).findAllByText('Enter a three-letter currency code, such as VND.')).not.toHaveLength(0);
    expect(backend.last(`PUT ${PRICES_PATH}`)).toBeUndefined();

    fireEvent.change(field(drawer, 1, 'Currency'), { target: { value: ' usd ' } });
    fireEvent.click(within(drawer).getByRole('button', { name: 'Save prices' }));
    // The backend's invalidCurrencyCode answer carries the row's path, so it lands at that row's currency.
    expect(await within(drawer).findByText('must be three letters (ISO 4217)')).toBeTruthy();
    expect(field(drawer, 1, 'Currency').getAttribute('aria-invalid')).toBe('true');
    expect(backend.last(`PUT ${PRICES_PATH}`).body).toEqual({ prices: [{ currencyCode: 'USD', amount: '4.50' }] });
  });

  it('without pricing.manage the action stays and explains; nothing is read', async () => {
    const { backend } = await at({ me: only(['catalog.read']) });
    const drawer = await openPrices();
    expect(within(drawer).getByText('Prices are not shown to you.')).toBeTruthy();
    expect(within(drawer).queryByRole('button', { name: 'Save prices' })).toBeNull();
    expect(backend.last(`GET ${PRICES_PATH}`)).toBeUndefined();
  });

  it('platform.pricing.manage admits a caller without the store code', async () => {
    const { backend } = await at({ me: only(['catalog.read'], { platformPermissions: ['platform.pricing.manage'], mfaEnabled: true }) });
    backend.fallback(`GET ${PRICES_PATH}`, ok(prices([])));
    const drawer = await openPrices();
    expect(await within(drawer).findByText(/This variant has no prices yet/)).toBeTruthy();
  });

  it('a market stall on a shared product (403) and another store\'s owned product (404) explain the reach', async () => {
    const { backend } = await at();
    backend.on(`GET ${PRICES_PATH}`, fail(403, 'FORBIDDEN', 'A market stall cannot change shared catalog or inventory data'), ok(SAVED));
    let drawer = await openPrices();
    expect(await within(drawer).findByText('This store cannot manage these prices.')).toBeTruthy();
    fireEvent.click(within(drawer).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Prices for Small' })).toBeNull());

    backend.on(`PUT ${PRICES_PATH}`, fail(404, 'NOT_FOUND', 'Product not found'));
    drawer = await openPrices();
    fireEvent.change(await within(drawer).findByLabelText(/^Amount/), { target: { value: '1' } });
    fireEvent.click(within(drawer).getByRole('button', { name: 'Save prices' }));
    expect(await within(drawer).findByText('This variant was not found.')).toBeTruthy();
  });
});
