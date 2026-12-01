// Store kind (TASK-026) through the real app, against backend E03-T15 at mnd-store-api e277056: `kind` on
// GET /stores/{storeId} is `standard` or `market_stall`. In a stall the store codes do not reach shared catalog,
// inventory and sales-channel data (`CatalogOwnerGuard.shared`, `SalesChannelStaffService.requireManage`), the
// platform codes still do, and the checkout defaults cannot change whoever asks (`requireStallDefaultsUnchanged`).
// Shared stock-location writes are refused in a stall unless a platform code admits the caller (backend E09-T08).
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { STORE_ID_KEY } from '@features/storeconfig';
import { ALL_STORE_PERMISSIONS, fail, LATER, meResponse, ok, paged, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const VARIANT = { id: 'var1', title: 'Small', sku: 'JAM-S', barcode: null, ean: null, upc: null, thumbnail: null, rank: 0, manageInventory: true, allowBackorder: false, weight: null, length: null, height: null, width: null, originCountry: null, hsCode: null, midCode: null, material: null, options: [], images: [] };
const PRODUCT = {
  id: 'p1', title: 'Mango jam', handle: 'mango-jam', subtitle: null, description: null, status: 'draft', thumbnail: null, giftcard: false,
  discountable: true, weight: null, length: null, height: null, width: null, originCountry: null, hsCode: null, midCode: null, material: null,
  collectionId: null, typeId: null, ownerStoreId: null, tagIds: [], categories: [], images: [], options: [], variants: [VARIANT], salesChannelIds: [],
  createdAt: '2026-11-27T10:00:00Z', updatedAt: '2026-11-27T10:00:00Z',
};
const OWNED = { ...PRODUCT, ownerStoreId: 's1' };
const LINKS = { productId: 'p1', variantId: 'var1', manageInventory: true, sellable: false, items: [] };
const SETTINGS = {
  storeId: 's1', name: 'Store S1', defaultCurrencyCode: 'VND', supportedCurrencies: [{ code: 'VND', precision: 0 }], supportedLocales: ['vi-VN'],
  defaultRegionId: 'reg_vn', defaultSalesChannelId: 'sc_cluster', defaultLocationId: 'loc_cluster', reservationExpiryMinutes: 15, incomplete: false,
};
const REGIONS = [{ regionId: 'reg_vn', name: 'Vietnam', currencyCode: 'VND', currencyPrecision: 0, automaticTaxes: false, enabledPaymentProviderIds: [] }];
// The saved default location is not linked to the channel: a stale value that a stall cannot repair here.
const CHANNELS = [{ id: 'sc_cluster', name: 'Riverside cluster', description: null, disabled: false, stockLocationIds: ['loc_other'] }];
const STALL = { s1: 'market_stall' };
const PLATFORM = ['platform.catalog.manage', 'platform.inventory.manage', 'platform.pricing.manage', 'platform.sales_channels.manage'];

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  localStorage.clear();
});

const me = ({ platformPermissions = [] } = {}) =>
  meResponse({ stores: [{ storeId: 's1', permissions: ALL_STORE_PERMISSIONS }], platformPermissions, mfaEnabled: platformPermissions.length > 0 });

async function at(path, { storeKinds = STALL, product = PRODUCT, platformPermissions } = {}) {
  localStorage.setItem(STORE_ID_KEY, 's1');
  const view = renderApp({ path, me: me({ platformPermissions }), storeKinds });
  const { backend } = view;
  backend.on('POST /auth/login', sessionLogin());
  backend.fallback('GET /stores/s1/products/p1', ok(product));
  backend.fallback('GET /stores/s1/products', paged([]));
  backend.fallback('GET /stores/s1/categories', paged([]));
  backend.fallback('GET /stores/s1/collections', paged([]));
  backend.fallback('GET /stores/s1/sales-channels', ok(CHANNELS));
  backend.fallback('GET /stores/s1/inventory-items', paged([]));
  backend.fallback('GET /stores/s1/stock-locations', paged([]));
  backend.fallback('GET /stores/s1/settings', ok(SETTINGS));
  backend.fallback('GET /regions', ok(REGIONS));
  backend.fallback('GET /stores/s1/stock-locations/loc_cluster', ok({ id: 'loc_cluster', name: 'Riverside pickup' }));
  backend.fallback('GET /stores/s1/stock-locations/loc_other', ok({ id: 'loc_other', name: 'Other point' }));
  await pasteIdToken();
  return view;
}
const gets = (backend, key) => backend.calls.filter((c) => c.key === key);
const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);
async function openRowAction(action) {
  fireEvent.click(await screen.findByRole('button', { name: 'Actions for variant Small' }, { timeout: 5000 }));
  const item = screen.queryByRole('menuitem', { name: action });
  if (item) fireEvent.click(item);
  return item;
}

describe('catalog in a market stall (TASK-026)', () => {
  it('a new product can only be owned by the stall, and the body names it', async () => {
    const { backend, container, router } = await at('/catalog/products/new');
    const created = { ...OWNED, id: 'p9', title: 'Pickles', handle: 'pickles', variants: [] };
    backend.on('POST /stores/s1/products', ok(created));
    backend.fallback('GET /stores/s1/products/p9', ok(created));
    const ownership = await screen.findByRole('group', { name: 'Ownership' }, { timeout: 5000 });
    expect(within(ownership).getByRole('radio', { name: 'Shared with every store' }).disabled).toBe(true);
    expect(within(ownership).getByRole('radio', { name: 'Owned by this store' }).checked).toBe(true);
    expect(within(ownership).getByText(/A market stall can create only products it owns/)).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);

    fireEvent.change(screen.getByRole('textbox', { name: /^Title/ }), { target: { value: 'Pickles' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create product' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/catalog/products/p9'));
    expect(backend.last('POST /stores/s1/products').body.ownerStoreId).toBe('s1');
  });

  it('with the platform code a stall may still create a shared product', async () => {
    await at('/catalog/products/new', { platformPermissions: PLATFORM });
    const ownership = await screen.findByRole('group', { name: 'Ownership' }, { timeout: 5000 });
    expect(within(ownership).getByRole('radio', { name: 'Shared with every store' }).disabled).toBe(false);
    expect(within(ownership).getByRole('radio', { name: 'Shared with every store' }).checked).toBe(true);
  });

  it('a shared product is read-only with the reason, and its prices and links are not read', async () => {
    const { backend, container } = await at('/catalog/products/p1');
    expect(await screen.findByText(/This product is shared by every store. A market stall cannot change shared products/, {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save product' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Delete product' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add variant' })).toBeNull();
    expect(await axeViolations(container)).toEqual([]);

    expect(await openRowAction('Inventory items')).toBeNull();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Prices' }));
    const drawer = await screen.findByRole('dialog', { name: /Prices/ });
    expect(within(drawer).getByText(/A market stall can see and change prices only of products it owns/)).toBeTruthy();
    expect(gets(backend, 'GET /stores/s1/products/p1/variants/var1/prices')).toHaveLength(0);
  });

  it('with the platform codes a stall edits a shared product as before', async () => {
    await at('/catalog/products/p1', { platformPermissions: PLATFORM });
    expect(await screen.findByRole('button', { name: 'Save product' }, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add variant' })).toBeTruthy();
    expect(screen.queryByText(/A market stall cannot change shared products/)).toBeNull();
  });

  it("the stall's own product stays editable, and its links drawer leads with a new item", async () => {
    const { backend, container } = await at('/catalog/products/p1', { product: OWNED });
    backend.fallback('GET /stores/s1/products/p1/variants/var1/inventory-items', ok(LINKS));
    expect(await screen.findByRole('button', { name: 'Save product' }, { timeout: 5000 })).toBeTruthy();
    await openRowAction('Inventory items');
    const drawer = await screen.findByRole('dialog', { name: 'Inventory items for Small' });
    const newItem = await within(drawer).findByRole('button', { name: 'New item for this variant' });
    expect(within(drawer).getByText(/This store is a market stall: it can link only items made for its own products/)).toBeTruthy();
    const picker = within(drawer).getByRole('combobox', { name: 'Add an inventory item' });
    // The new item comes first in the document, before the picker.
    expect(newItem.compareDocumentPosition(picker) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('a standard store keeps the shared choice and the picker first (unchanged)', async () => {
    const { backend } = await at('/catalog/products/p1', { product: OWNED, storeKinds: {} });
    backend.fallback('GET /stores/s1/products/p1/variants/var1/inventory-items', ok(LINKS));
    await openRowAction('Inventory items');
    const drawer = await screen.findByRole('dialog', { name: 'Inventory items for Small' });
    const newItem = await within(drawer).findByRole('button', { name: 'New item for this variant' });
    const picker = within(drawer).getByRole('combobox', { name: 'Add an inventory item' });
    expect(newItem.compareDocumentPosition(picker) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
    expect(within(drawer).getByText(/owned by this store, so it can link only this store's items/)).toBeTruthy();
  });

  it('categories and collections are read-only with the reason', async () => {
    await at('/catalog/categories');
    expect(await screen.findByText(/Categories are shared by every store, so a market stall cannot change them/, {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'New category' })).toBeNull();
    cleanup();
    await at('/catalog/collections');
    expect(await screen.findByText(/Collections are shared by every store, so a market stall cannot change them/, {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'New collection' })).toBeNull();
  });

  it('inventory items point to the linked create instead of a shared one', async () => {
    const { container } = await at('/inventory/items');
    expect(await screen.findByText(/Items not linked to a product are shared, so a market stall cannot create them here/, {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText(/"New item for this variant"/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'New inventory item' })).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('an unknown kind renders as a standard store', async () => {
    await at('/catalog/categories', { storeKinds: { s1: 'kiosk' } });
    expect(await screen.findAllByRole('button', { name: 'New category' }, { timeout: 5000 })).not.toHaveLength(0);
  });
});

describe('store settings in a market stall (TASK-026)', () => {
  it('the checkout defaults are read-only and a currency change sends none of them', async () => {
    const { backend, container } = await at('/settings/store');
    await screen.findByRole('form', { name: 'Store settings' }, { timeout: 5000 });
    expect(screen.getByText(/This store is a market stall. It keeps the default region, sales channel and stock location/)).toBeTruthy();
    for (const label of ['Default region', 'Default sales channel', 'Default stock location']) expect(screen.getByLabelText(label).disabled).toBe(true);
    expect(screen.getByLabelText('Add currencies').disabled).toBe(false);
    expect(await axeViolations(container)).toEqual([]);

    // The saved location is not linked to the channel; that must not block a change the stall can make.
    fireEvent.change(screen.getByLabelText('Add locales'), { target: { value: 'en-US' } });
    backend.on('PATCH /stores/s1/settings', fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required'));
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByRole('heading', { name: "Confirm it's you" })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Use authenticator app' }));
    fireEvent.change(screen.getByLabelText('Verification code'), { target: { value: '123456' } });
    backend.on('POST /auth/step-up/totp', ok({ stepUpToken: 'proof-1', action: 'STORE_SETTINGS_CHANGE', targetRef: 's1', method: 'TOTP', expiresAt: LATER }));
    backend.on('PATCH /stores/s1/settings', ok({ ...SETTINGS, supportedLocales: ['vi-VN', 'en-US'] }));
    fireEvent.click(screen.getByRole('button', { name: 'Verify' }));
    expect(await toast('Store settings saved')).toBeTruthy();
    expect(backend.last('PATCH /stores/s1/settings').body).toEqual({ addLocales: ['en-US'] });
  });

  it('a standard store edits its defaults as before', async () => {
    await at('/settings/store', { storeKinds: {} });
    await screen.findByRole('form', { name: 'Store settings' }, { timeout: 5000 });
    expect(screen.getByLabelText('Default region').disabled).toBe(false);
    expect(screen.queryByText(/This store is a market stall/)).toBeNull();
  });
});

describe('sales channels in a market stall (TASK-026)', () => {
  it('are read-only with the reason without the platform code', async () => {
    const { container } = await at('/settings/sales-channels');
    expect(await screen.findByText(/This store is a market stall. Sales channels are shared by every store/, {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'New sales channel' })).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('stay editable with platform.sales_channels.manage', async () => {
    await at('/settings/sales-channels', { platformPermissions: PLATFORM });
    expect(await screen.findByRole('button', { name: 'New sales channel' }, { timeout: 5000 })).toBeTruthy();
  });
});

describe('stock locations in a market stall (E09-T08 stall guard)', () => {
  const LOCATION = { id: 'loc_cluster', name: 'Riverside pickup', address: null, createdAt: '2026-11-27T10:00:00Z', updatedAt: '2026-11-27T10:00:00Z' };

  it('are read-only with the reason without the platform code', async () => {
    const { backend, container } = await at('/inventory/locations');
    backend.on('GET /stores/s1/stock-locations', paged([LOCATION]));
    expect(await screen.findByText(/This store is a market stall. Stock locations are shared by every store/, {}, { timeout: 5000 })).toBeTruthy();
    expect(await screen.findByText('Riverside pickup')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'New stock location' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Actions for location Riverside pickup' })).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('stay editable with platform.inventory.manage, and a standard store is unchanged', async () => {
    await at('/inventory/locations', { platformPermissions: PLATFORM });
    expect(await screen.findAllByRole('button', { name: 'New stock location' }, { timeout: 5000 })).not.toHaveLength(0);
    expect(screen.queryByText(/This store is a market stall/)).toBeNull();
    cleanup();
    await at('/inventory/locations', { storeKinds: { s1: 'standard' } });
    expect(await screen.findAllByRole('button', { name: 'New stock location' }, { timeout: 5000 })).not.toHaveLength(0);
  });
});
