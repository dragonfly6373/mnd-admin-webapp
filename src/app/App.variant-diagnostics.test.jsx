// Variant sellability diagnostics (TASK-045) through the real app: the drawer on the product page's variant row, sent only on
// the button, the checks with words (never colour alone), UNAVAILABLE as "could not be checked", partial answers without a
// channel or region, and 403/404. Contract: store E04-T11 (`GET …/variants/{id}/diagnostics?channelId=&regionId=`).
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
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
const SETTINGS = { storeId: 's1', name: 'Store S1', defaultCurrencyCode: 'VND', supportedCurrencies: [{ code: 'VND', precision: 0 }], supportedLocales: ['vi-VN'], defaultRegionId: null, defaultSalesChannelId: null, defaultLocationId: null, reservationExpiryMinutes: null, incomplete: false };
const CHANNELS = [{ id: 'sc1', name: 'Web shop', description: null, disabled: false, stockLocationIds: ['loc1'] }];
const REGIONS = [{ regionId: 'reg_vn', name: 'Vietnam', currencyCode: 'VND', currencyPrecision: 0, automaticTaxes: false, enabledPaymentProviderIds: [] }];
const PATH = 'GET /stores/s1/products/p1/variants/var1/diagnostics';
const check = (code, status = 'OK', reason = null) => ({ code, status, reason });
const FULL = {
  productId: 'p1', variantId: 'var1', channelId: 'sc1', regionId: 'reg_vn', sellable: false,
  checks: [check('productPublished'), check('variantActive'), check('channelAvailable'), check('stock', 'FAILED', 'noStockAtChannelLocations'), check('shippingProfile', 'UNAVAILABLE', 'dependencyUnavailable'), check('priceInRegion', 'FAILED', 'noPriceInRegionCurrency'), check('mysteryCheck', 'FAILED', 'mysteryReason')],
  stock: [{ locationId: 'loc1', inventoryManaged: true, backorderAllowed: false, availableQuantity: 0 }],
  price: null,
};

beforeEach(() => localStorage.clear());
afterEach(cleanup);

async function at(me = meResponse()) {
  const view = renderApp({ path: '/catalog/products/p1', me });
  const { backend } = view;
  backend.on('POST /auth/login', sessionLogin());
  backend.fallback('GET /stores/s1/products/p1', ok(PRODUCT));
  backend.fallback('GET /stores/s1/settings', ok(SETTINGS));
  backend.fallback('GET /stores/s1/categories', paged([]));
  backend.fallback('GET /stores/s1/collections', paged([]));
  backend.fallback('GET /stores/s1/sales-channels', ok(CHANNELS));
  backend.fallback('GET /regions', ok(REGIONS));
  backend.fallback('GET /stores/s1/stock-locations/loc1', ok({ id: 'loc1', name: 'Hanoi warehouse' }));
  await pasteIdToken();
  return view;
}

async function openDrawer() {
  fireEvent.click(await screen.findByRole('button', { name: 'Actions for variant Small' }, { timeout: 5000 }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Check sellability' }));
  return screen.findByRole('dialog', { name: 'Sellability of Small' });
}
const calls = (backend) => backend.calls.filter((c) => c.key === PATH);

describe('variant diagnostics', () => {
  it('sends nothing on opening, then reads with the chosen channel and region and shows every check in words', async () => {
    const { backend, container } = await at();
    const drawer = await openDrawer();
    expect(calls(backend)).toHaveLength(0);
    fireEvent.change(within(drawer).getByLabelText('Sales channel'), { target: { value: 'sc1' } });
    fireEvent.change(within(drawer).getByLabelText('Region'), { target: { value: 'reg_vn' } });
    backend.on(PATH, ok(FULL));
    fireEvent.click(within(drawer).getByRole('button', { name: 'Check sellability' }));
    expect(await within(drawer).findByText('Not sellable')).toBeTruthy();
    expect(calls(backend)[0].url).toBe('/api/stores/s1/products/p1/variants/var1/diagnostics?channelId=sc1&regionId=reg_vn');
    expect(within(drawer).getByText('3 checks failed, 1 could not be checked.', { exact: false })).toBeTruthy();
    const table = within(drawer).getByRole('table', { name: 'Sellability checks' });
    expect(within(table).getByText('None of the channel’s locations has stock, and backorders are not allowed.')).toBeTruthy();
    expect(within(table).getByText('Could not be checked')).toBeTruthy(); // UNAVAILABLE is not "failed"
    expect(within(table).getAllByText('Failed')).toHaveLength(3);
    expect(within(table).getByText('mysteryCheck')).toBeTruthy(); // unknown code falls back to the raw code
    expect(within(table).getByText('mysteryReason')).toBeTruthy();
    expect(await within(drawer).findByText('Hanoi warehouse')).toBeTruthy();
    expect(within(drawer).getByText('No price applies.')).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('without a channel or region asks for neither and says which checks were not run', async () => {
    const { backend } = await at();
    const drawer = await openDrawer();
    backend.on(PATH, ok({ productId: 'p1', variantId: 'var1', channelId: null, regionId: null, sellable: true, checks: [check('productPublished'), check('variantActive')], stock: [], price: null }));
    fireEvent.click(within(drawer).getByRole('button', { name: 'Check sellability' }));
    expect(await within(drawer).findByText('Sellable')).toBeTruthy();
    expect(calls(backend)[0].url).toBe('/api/stores/s1/products/p1/variants/var1/diagnostics');
    expect(within(drawer).getByText(/Not run: the channel, stock and shipping checks .* and the price checks/)).toBeTruthy();
    expect(within(drawer).queryByRole('table', { name: /Stock at/ })).toBeNull();
  });

  it('asks again on a second press with the same choice', async () => {
    const { backend } = await at();
    const drawer = await openDrawer();
    backend.on(PATH, ok({ productId: 'p1', variantId: 'var1', channelId: null, regionId: null, sellable: true, checks: [check('productPublished')], stock: [], price: null }));
    fireEvent.click(within(drawer).getByRole('button', { name: 'Check sellability' }));
    await within(drawer).findByText('Sellable');
    fireEvent.click(within(drawer).getByRole('button', { name: 'Check sellability' }));
    await screen.findByText('Sellable');
    await new Promise((r) => setTimeout(r, 50));
    expect(calls(backend).length).toBeGreaterThanOrEqual(2);
  });

  it('403 and 404 are explained', async () => {
    const { backend } = await at();
    const drawer = await openDrawer();
    backend.on(PATH, fail(403, 'FORBIDDEN', 'No'));
    fireEvent.click(within(drawer).getByRole('button', { name: 'Check sellability' }));
    expect(await within(drawer).findByText('Checking a variant needs the catalog read permission in this store.')).toBeTruthy();
    fireEvent.change(within(drawer).getByLabelText('Region'), { target: { value: 'reg_vn' } });
    backend.on(PATH, fail(404, 'NOT_FOUND', 'Variant not found'));
    fireEvent.click(within(drawer).getByRole('button', { name: 'Check sellability' }));
    expect(await within(drawer).findByText(/no longer here, or the product belongs to another store/)).toBeTruthy();
  });
});
