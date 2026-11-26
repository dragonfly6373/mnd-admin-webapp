// A variant's inventory items (TASK-024) through the real app, against mnd-store-api ed61e23: the drawer reads the
// current links (GET …/variants/{v}/inventory-items, backend E04-T10), and "New item for this variant" creates an item
// already linked to it (POST /inventory-items with `variant`, backend E04-T12 Q1), which belongs to the product's
// owner. A stall's create for a shared product answers 403, a deleted or foreign product 404.
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { STORE_ID_KEY } from '@features/storeconfig';
import { fail, json, ok, paged, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const VARIANT = { id: 'var1', title: 'Small', sku: 'JAM-S', barcode: null, ean: null, upc: null, thumbnail: null, rank: 0, manageInventory: true, allowBackorder: false, weight: null, length: null, height: null, width: null, originCountry: null, hsCode: null, midCode: null, material: null, options: [], images: [] };
const PRODUCT = {
  id: 'p1', title: 'Mango jam', handle: 'mango-jam', subtitle: null, description: null, status: 'draft', thumbnail: null, giftcard: false,
  discountable: true, weight: null, length: null, height: null, width: null, originCountry: null, hsCode: null, midCode: null, material: null,
  collectionId: null, typeId: null, ownerStoreId: 's1', tagIds: [], categories: [], images: [], options: [], variants: [VARIANT], salesChannelIds: [],
  createdAt: '2026-11-27T10:00:00Z', updatedAt: '2026-11-27T10:00:00Z',
};
const LINKS_PATH = 'GET /stores/s1/products/p1/variants/var1/inventory-items';
const links = (items, sellable = items.length > 0) => ({ productId: 'p1', variantId: 'var1', manageInventory: true, sellable, items });
const JAR = { inventoryItemId: 'it1', sku: 'JAR-200', title: 'Glass jar', requiredQuantity: 1 };
const CREATED = { id: 'it9', sku: 'MANGO-PULP', title: 'Mango pulp', description: null, thumbnail: null, requiresShipping: true, unitOfMeasure: 'kg', originCountry: null, hsCode: null, midCode: null, material: null, weight: null, length: null, height: null, width: null, levels: [], variants: [{ variantId: 'var1', productId: 'p1', requiredQuantity: 0.25 }] };
const STALL_403 = ['FORBIDDEN', 'A market stall cannot change shared catalog or inventory data'];

beforeEach(() => localStorage.clear());
afterEach(cleanup);

async function at(path, { product = PRODUCT } = {}) {
  localStorage.setItem(STORE_ID_KEY, 's1');
  const view = renderApp({ path });
  const { backend } = view;
  backend.on('POST /auth/login', sessionLogin());
  backend.fallback('GET /stores/s1/products/p1', ok(product));
  backend.fallback('GET /stores/s1/categories', paged([]));
  backend.fallback('GET /stores/s1/collections', paged([]));
  backend.fallback('GET /stores/s1/sales-channels', ok([]));
  backend.fallback('GET /stores/s1/inventory-items', paged([]));
  await pasteIdToken();
  return view;
}

async function openLinks() {
  fireEvent.click(await screen.findByRole('button', { name: 'Actions for variant Small' }, { timeout: 5000 }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Inventory items' }));
  return screen.findByRole('dialog', { name: 'Inventory items for Small' });
}
const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);

describe('variant inventory items (TASK-024)', () => {
  it('shows the current links from the backend and the link rule for an owned product', async () => {
    const { backend, container } = await at('/catalog/products/p1');
    backend.fallback(LINKS_PATH, ok(links([JAR])));
    const drawer = await openLinks();
    expect(await within(drawer).findByRole('rowheader', { name: 'JAR-200 · Glass jar' })).toBeTruthy();
    expect(within(drawer).getByRole('textbox', { name: 'Quantity of JAR-200 · Glass jar' }).value).toBe('1');
    expect(within(drawer).getByText(/owned by this store, so it can link only this store's items/)).toBeTruthy();
    expect(within(drawer).queryByText(/cannot be read here yet/)).toBeNull();
    expect(await axeViolations(container)).toEqual([]);

    // Saving sends the links on screen, which now include the saved one.
    backend.on('PUT /stores/s1/products/p1/variants/var1/inventory-items', ok(links([{ ...JAR, requiredQuantity: 2 }])));
    fireEvent.change(within(drawer).getByRole('textbox', { name: 'Quantity of JAR-200 · Glass jar' }), { target: { value: '2' } });
    fireEvent.click(within(drawer).getByRole('button', { name: 'Save links' }));
    expect(await toast('Inventory items saved')).toBeTruthy();
    expect(backend.last('PUT /stores/s1/products/p1/variants/var1/inventory-items').body).toEqual({ items: [{ inventoryItemId: 'it1', requiredQuantity: '2' }] });
  });

  it('creates an item linked to the variant, then shows it among the links with focus back on the button', async () => {
    const { backend, container } = await at('/catalog/products/p1');
    backend.on(LINKS_PATH, ok(links([], false)), ok(links([{ inventoryItemId: 'it9', sku: 'MANGO-PULP', title: 'Mango pulp', requiredQuantity: 0.25 }])));
    backend.on('POST /stores/s1/inventory-items', ok(CREATED));
    const drawer = await openLinks();
    expect(await within(drawer).findByText('This variant tracks inventory but has no items, so it cannot be sold.')).toBeTruthy();

    fireEvent.click(within(drawer).getByRole('button', { name: 'New item for this variant' }));
    const form = await within(drawer).findByRole('form', { name: 'New item for Small' });
    expect(screen.getByRole('dialog', { name: 'New item for Small' })).toBe(drawer); // the same drawer, retitled
    const quantity = within(form).getByRole('textbox', { name: /^Quantity per unit/ });
    await waitFor(() => expect(document.activeElement).toBe(quantity));
    expect(quantity.value).toBe('1');
    expect(await axeViolations(container)).toEqual([]);

    fireEvent.change(quantity, { target: { value: '0' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Create item' }));
    expect(await within(form).findAllByText('Enter a number above 0.')).not.toHaveLength(0);
    expect(backend.calls.some((c) => c.key === 'POST /stores/s1/inventory-items')).toBe(false);

    fireEvent.change(quantity, { target: { value: '0.250' } });
    fireEvent.change(within(form).getByRole('textbox', { name: 'SKU' }), { target: { value: 'MANGO-PULP' } });
    fireEvent.change(within(form).getByRole('textbox', { name: 'Title' }), { target: { value: 'Mango pulp' } });
    fireEvent.change(within(form).getByRole('textbox', { name: 'Unit of measure' }), { target: { value: 'kg' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Create item' }));
    expect(await toast('MANGO-PULP is linked to Small.')).toBeTruthy();
    expect(backend.last('POST /stores/s1/inventory-items').body).toEqual({
      requiresShipping: true,
      sku: 'MANGO-PULP',
      title: 'Mango pulp',
      unitOfMeasure: 'kg',
      variant: { productId: 'p1', variantId: 'var1', requiredQuantity: '0.25' },
    });

    expect(await within(drawer).findByRole('rowheader', { name: 'MANGO-PULP · Mango pulp' })).toBeTruthy();
    expect(screen.getByRole('dialog', { name: 'Inventory items for Small' })).toBe(drawer);
    await waitFor(() => expect(document.activeElement).toBe(within(drawer).getByRole('button', { name: 'New item for this variant' })));
    expect(backend.calls.filter((c) => c.key === LINKS_PATH)).toHaveLength(2); // refreshed after the create
  });

  it('a stall\'s create for a shared product (403) and a deleted product (404) explain the reach', async () => {
    const { backend } = await at('/catalog/products/p1', { product: { ...PRODUCT, ownerStoreId: null } });
    backend.fallback(LINKS_PATH, ok(links([])));
    backend.on('POST /stores/s1/inventory-items', fail(403, ...STALL_403), fail(404, 'NOT_FOUND', 'Product not found'));
    const drawer = await openLinks();
    expect(await within(drawer).findByText(/This product is shared, so it can link only shared items/)).toBeTruthy();
    fireEvent.click(within(drawer).getByRole('button', { name: 'New item for this variant' }));
    const form = await within(drawer).findByRole('form', { name: 'New item for Small' });
    fireEvent.click(within(form).getByRole('button', { name: 'Create item' }));
    expect(await within(form).findByText('This store cannot create an item for this product.')).toBeTruthy();
    expect(within(form).getByText(/A market stall can add items only to products it owns, not to shared products/)).toBeTruthy();

    backend.on(LINKS_PATH, fail(404, 'NOT_FOUND', 'Product not found')); // the refresh after the 404
    fireEvent.click(within(form).getByRole('button', { name: 'Create item' }));
    expect(await within(form).findByText('This product or variant was not found.')).toBeTruthy();
    expect(within(drawer).getByRole('form', { name: 'New item for Small' })).toBe(form); // not replaced by the read's error
  });

  it('a field error on the link quantity is shown at the quantity', async () => {
    const { backend } = await at('/catalog/products/p1');
    backend.fallback(LINKS_PATH, ok(links([])));
    backend.on('POST /stores/s1/inventory-items', json(400, null, [{ code: 'VALIDATION_ERROR', field: 'variant.requiredQuantity', message: 'numeric value out of bounds' }]));
    const drawer = await openLinks();
    fireEvent.click(await within(drawer).findByRole('button', { name: 'New item for this variant' }));
    const form = await within(drawer).findByRole('form', { name: 'New item for Small' });
    await act(async () => fireEvent.click(within(form).getByRole('button', { name: 'Create item' })));
    const quantity = within(form).getByRole('textbox', { name: /^Quantity per unit/ });
    await waitFor(() => expect(quantity.getAttribute('aria-invalid')).toBe('true'));
  });

  it('"New item" waits for unsaved link changes, and "Back to links" returns without a request', async () => {
    const { backend } = await at('/catalog/products/p1');
    backend.fallback(LINKS_PATH, ok(links([JAR])));
    const drawer = await openLinks();
    const button = await within(drawer).findByRole('button', { name: 'New item for this variant' });
    fireEvent.click(within(drawer).getByRole('button', { name: 'Remove JAR-200 · Glass jar' }));
    expect(button.disabled).toBe(true);
    expect(within(drawer).getByText('Save or undo the link changes first.')).toBeTruthy();

    cleanup();
    const second = await at('/catalog/products/p1');
    second.backend.fallback(LINKS_PATH, ok(links([JAR])));
    const again = await openLinks();
    fireEvent.click(await within(again).findByRole('button', { name: 'New item for this variant' }));
    fireEvent.click(within(again).getByRole('button', { name: 'Back to links' }));
    expect(await within(again).findByRole('rowheader', { name: 'JAR-200 · Glass jar' })).toBeTruthy();
    expect(second.backend.calls.some((c) => c.key === 'POST /stores/s1/inventory-items')).toBe(false);
  });

  it('a link to an item of another owner (400 without a field) shows the backend\'s reason above the list', async () => {
    const { backend } = await at('/catalog/products/p1');
    backend.fallback(LINKS_PATH, ok(links([])));
    backend.fallback('GET /stores/s1/inventory-items', paged([{ id: 'it5', sku: 'SHARED-JAR', title: 'Shared jar', thumbnail: null, requiresShipping: true, unitOfMeasure: null, createdAt: '2026-11-27T10:00:00Z', updatedAt: '2026-11-27T10:00:00Z' }]));
    backend.on('PUT /stores/s1/products/p1/variants/var1/inventory-items', fail(400, 'VALIDATION_ERROR', 'Every inventory item must belong to the product\'s owner, or be shared for a shared product'));
    const drawer = await openLinks();
    const search = await within(drawer).findByRole('combobox', { name: 'Add an inventory item' });
    fireEvent.focus(search);
    fireEvent.change(search, { target: { value: 'SHARED' } });
    fireEvent.click(await screen.findByRole('option', { name: 'SHARED-JAR · Shared jar' }));
    fireEvent.click(within(drawer).getByRole('button', { name: 'Save links' }));
    expect(await within(drawer).findByText(/must belong to the product's owner/)).toBeTruthy();
  });

  it('a links read that fails offers a retry instead of an empty list', async () => {
    const { backend } = await at('/catalog/products/p1');
    backend.on(LINKS_PATH, fail(500, 'INTERNAL_ERROR', 'boom'), fail(500, 'INTERNAL_ERROR', 'boom'), fail(500, 'INTERNAL_ERROR', 'boom'), ok(links([JAR])));
    const drawer = await openLinks();
    fireEvent.click(await within(drawer).findByRole('button', { name: /Try again/ }, { timeout: 8000 }));
    expect(await within(drawer).findByRole('rowheader', { name: 'JAR-200 · Glass jar' })).toBeTruthy();
    expect(within(drawer).queryByRole('button', { name: 'Save links' })).toBeTruthy();
  });

  it('an unlinked create refused by the stall rule points to the linked path', async () => {
    const { backend } = await at('/inventory/items');
    backend.on('POST /stores/s1/inventory-items', fail(403, ...STALL_403));
    fireEvent.click(await screen.findByRole('button', { name: 'New inventory item' }, { timeout: 5000 }));
    const drawer = await screen.findByRole('dialog', { name: 'New inventory item' });
    fireEvent.click(within(drawer).getByRole('button', { name: 'Create item' }));
    expect(await within(drawer).findByText('This store cannot create a shared item.')).toBeTruthy();
    expect(within(drawer).getByText(/then "New item for this variant"/)).toBeTruthy();
    expect(backend.last('POST /stores/s1/inventory-items').body.variant).toBeUndefined();
  });
});
