// Store-owned products (TASK-023) through the real app, against backend E04-T12 at mnd-store-api 45d035f:
// `ownerStoreId` on POST /stores/{storeId}/products (the path store only, for store staff) and on the staff product
// detail (null = shared); another store's owned product answers writes with 404, and a market stall's shared writes
// answer 403 even with the store code. Reads stay shared.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { STORE_ID_KEY } from '@features/storeconfig';
import { ALL_STORE_PERMISSIONS, fail, meResponse, ok, paged, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const VARIANT = { id: 'var1', title: 'Small', sku: 'SHIRT-S', barcode: null, ean: null, upc: null, thumbnail: null, rank: 0, manageInventory: true, allowBackorder: false, weight: null, length: null, height: null, width: null, originCountry: null, hsCode: null, midCode: null, material: null, options: [], images: [] };
const PRODUCT = {
  id: 'p1', title: 'Linen shirt', handle: 'linen-shirt', subtitle: null, description: null, status: 'draft', thumbnail: null, giftcard: false,
  discountable: true, weight: null, length: null, height: null, width: null, originCountry: null, hsCode: null, midCode: null, material: null,
  collectionId: null, typeId: null, ownerStoreId: null, tagIds: [], categories: [], images: [], options: [], variants: [VARIANT], salesChannelIds: [],
  createdAt: '2026-11-19T10:00:00Z', updatedAt: '2026-11-19T10:00:00Z',
};
const LEVEL = { id: 'lv1', inventoryItemId: 'it1', sku: 'SHIRT-S', title: 'Shirt S', locationId: 'loc1', stockedQuantity: 10, reservedQuantity: 0, incomingQuantity: 0, availableQuantity: 10, overcommitted: false };
const ITEM = { id: 'it1', sku: 'SHIRT-S', title: 'Shirt S', description: null, thumbnail: null, requiresShipping: true, unitOfMeasure: null, originCountry: null, hsCode: null, midCode: null, material: null, weight: null, length: null, height: null, width: null, levels: [LEVEL], variants: [{ variantId: 'var1', productId: 'p1', requiredQuantity: 1 }] };
const STALL_403 = ['FORBIDDEN', 'A market stall cannot change shared catalog or inventory data'];

beforeEach(() => localStorage.clear());
afterEach(cleanup);

// The caller works in s1 and also belongs to s2, so s2 has a readable name.
const twoStores = (extra = {}) => meResponse({ stores: [{ storeId: 's1', permissions: ALL_STORE_PERMISSIONS }, { storeId: 's2', permissions: ['catalog.read'] }], ...extra });

async function at(path, { me = meResponse(), product = PRODUCT } = {}) {
  localStorage.setItem(STORE_ID_KEY, 's1'); // the caller may have several stores
  const view = renderApp({ path, me });
  const { backend } = view;
  backend.on('POST /auth/login', sessionLogin());
  backend.fallback('GET /stores/s1/products/p1', ok(product));
  backend.fallback('GET /stores/s1/categories', paged([]));
  backend.fallback('GET /stores/s1/collections', paged([]));
  backend.fallback('GET /stores/s1/sales-channels', ok([]));
  backend.fallback('GET /stores/s1/stock-locations', paged([{ id: 'loc1', name: 'Main warehouse', address: null }]));
  await pasteIdToken();
  return view;
}
const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);

describe('store-owned products (TASK-023)', () => {
  it('creates a product owned by the current store; shared stays the default and sends no owner', async () => {
    const { backend, container, router } = await at('/catalog/products/new');
    const created = { ...PRODUCT, id: 'p9', title: 'Mug', handle: 'mug', variants: [], ownerStoreId: 's1' };
    backend.on('POST /stores/s1/products', ok(created));
    backend.fallback('GET /stores/s1/products/p9', ok(created));
    const ownership = await screen.findByRole('group', { name: 'Ownership' }, { timeout: 5000 });
    expect(within(ownership).getByRole('radio', { name: 'Shared with every store' }).checked).toBe(true);
    expect(await axeViolations(container)).toEqual([]);

    fireEvent.change(screen.getByRole('textbox', { name: /^Title/ }), { target: { value: 'Mug' } });
    fireEvent.click(within(ownership).getByRole('radio', { name: 'Owned by this store' }));
    fireEvent.click(screen.getByRole('button', { name: 'Create product' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/catalog/products/p9'));
    expect(backend.last('POST /stores/s1/products').body).toEqual({ title: 'Mug', status: 'draft', giftcard: false, discountable: true, ownerStoreId: 's1' });
    expect(await screen.findByRole('heading', { name: 'Mug' })).toBeTruthy();
    expect(screen.getByText('Owned by this store')).toBeTruthy(); // the detail's badge
    expect(screen.queryByRole('group', { name: 'Ownership' })).toBeNull(); // fixed after create
  });

  it('a shared create refused by the stall rule (403) says to choose owned', async () => {
    const { backend } = await at('/catalog/products/new');
    backend.on('POST /stores/s1/products', fail(403, ...STALL_403));
    fireEvent.change(await screen.findByRole('textbox', { name: /^Title/ }, { timeout: 5000 }), { target: { value: 'Mug' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create product' }));
    expect(await screen.findByText('This store cannot create this product.')).toBeTruthy();
    expect(screen.getByText(/A market stall can create only products it owns: choose "Owned by this store"/)).toBeTruthy();
    expect(backend.last('POST /stores/s1/products').body.ownerStoreId).toBeUndefined();
  });

  it('another store\'s owned product is read-only with its owner named, and its prices are not read', async () => {
    const { backend, container } = await at('/catalog/products/p1', { me: twoStores(), product: { ...PRODUCT, ownerStoreId: 's2' } });
    expect(await screen.findByText('Owned by Store S2', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText(/This product belongs to another store. Only that store can change it/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save product' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Delete product' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add variant' })).toBeNull();
    expect(await axeViolations(container)).toEqual([]);

    fireEvent.click(screen.getByRole('button', { name: 'Actions for variant Small' }));
    const menu = screen.getByRole('menu');
    expect(within(menu).queryByRole('menuitem', { name: 'Edit' })).toBeNull();
    expect(within(menu).queryByRole('menuitem', { name: 'Inventory items' })).toBeNull();
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Prices' }));
    const drawer = await screen.findByRole('dialog', { name: 'Prices for Small' });
    expect(within(drawer).getByText(/Only the store that owns a product can see and change its prices/)).toBeTruthy();
    expect(backend.calls.some((c) => c.key.includes('/prices'))).toBe(false);
  });

  it('an owner the caller does not belong to is shown by ID, and no summary is requested for it', async () => {
    const { backend } = await at('/catalog/products/p1', { product: { ...PRODUCT, ownerStoreId: 'store_far' } });
    expect(await screen.findByText('Owned by store_far', {}, { timeout: 5000 })).toBeTruthy();
    expect(backend.calls.some((c) => c.key === 'GET /stores/store_far')).toBe(false);
  });

  it('platform.catalog.manage still edits another store\'s owned product', async () => {
    const me = twoStores({ platformPermissions: ['platform.catalog.manage'], mfaEnabled: true });
    await at('/catalog/products/p1', { me, product: { ...PRODUCT, ownerStoreId: 's2' } });
    expect(await screen.findByText('Owned by Store S2', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save product' })).toBeTruthy();
    expect(screen.queryByText('View only.')).toBeNull();
  });

  it('a shared product shows Shared; a stall\'s save (403) and a foreign owner\'s delete (404) explain the reach', async () => {
    const { backend } = await at('/catalog/products/p1');
    expect(await screen.findByText('Shared', {}, { timeout: 5000 })).toBeTruthy();
    backend.on('PATCH /stores/s1/products/p1', fail(403, ...STALL_403));
    fireEvent.change(screen.getByRole('textbox', { name: /^Subtitle/ }), { target: { value: 'Summer' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save product' }));
    expect(await screen.findByText('This store cannot make this change.')).toBeTruthy();
    expect(screen.getByText(/A market stall can change only its own products and their stock/)).toBeTruthy();

    backend.on('DELETE /stores/s1/products/p1/variants/var1', fail(404, 'NOT_FOUND', 'Product not found'));
    fireEvent.click(screen.getByRole('button', { name: 'Actions for variant Small' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Delete Small?' })).getByRole('button', { name: 'Delete variant' }));
    expect(await toast('Variant not deleted')).toBeTruthy();
    expect(screen.getByText(/belongs to a product owned by another store/)).toBeTruthy();
  });

  it('a stock adjustment refused by the stall rule explains it in the dialog', async () => {
    const { backend } = await at('/inventory/items/it1');
    backend.fallback('GET /stores/s1/inventory-items/it1', ok(ITEM));
    backend.on('POST /stores/s1/inventory-items/it1/levels/loc1/adjustments', fail(403, ...STALL_403));
    fireEvent.click(await screen.findByRole('button', { name: 'Actions for stock at Main warehouse' }, { timeout: 5000 }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Adjust stock' }));
    const dialog = await screen.findByRole('dialog', { name: 'Adjust stock' });
    fireEvent.change(within(dialog).getByRole('textbox', { name: /^Amount/ }), { target: { value: '1' } });
    fireEvent.change(within(dialog).getByRole('combobox', { name: /^Reason/ }), { target: { value: 'received' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record change' }));
    expect(await within(dialog).findByText('This store cannot make this change.')).toBeTruthy();
  });
});
