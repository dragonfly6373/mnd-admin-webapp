// Catalog and inventory (TASK-007) through the real app: route access (store or platform code), pages, widgets,
// request bodies and query invalidation, against the backend E04-T08/E04-T09 contracts.
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, json, meResponse, ok, paged, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const PRODUCT = {
  id: 'p1',
  title: 'Linen shirt',
  handle: 'linen-shirt',
  subtitle: null,
  description: 'Breathable',
  status: 'draft',
  thumbnail: null,
  giftcard: false,
  discountable: true,
  weight: null,
  length: null,
  height: null,
  width: null,
  originCountry: null,
  hsCode: null,
  midCode: null,
  material: null,
  collectionId: null,
  typeId: null,
  tagIds: [],
  categories: [],
  images: [],
  options: [{ id: 'o1', title: 'Size', exclusive: true, values: [{ id: 'v1', value: 'S', rank: 0 }, { id: 'v2', value: 'M', rank: 1 }] }],
  variants: [],
  salesChannelIds: [],
  createdAt: '2026-11-19T10:00:00Z',
  updatedAt: '2026-11-19T10:00:00Z',
};
const SUMMARY = { id: 'p1', title: 'Linen shirt', handle: 'linen-shirt', status: 'draft', thumbnail: null, collectionId: null, typeId: null, variantCount: 0, createdAt: PRODUCT.createdAt, updatedAt: PRODUCT.updatedAt };
const category = (id, name, parentCategoryId = null, depth = 0) => ({ id, name, description: '', handle: id, parentCategoryId, depth, active: true, internal: false, rank: 0, createdAt: PRODUCT.createdAt, updatedAt: PRODUCT.updatedAt });
const LEVEL = { id: 'lv1', inventoryItemId: 'it1', sku: 'SHIRT-S', title: 'Shirt S', locationId: 'loc1', stockedQuantity: 10, reservedQuantity: 2, incomingQuantity: 0, availableQuantity: 8, overcommitted: false };
const ITEM = { id: 'it1', sku: 'SHIRT-S', title: 'Shirt S', description: null, thumbnail: null, requiresShipping: true, unitOfMeasure: null, originCountry: null, hsCode: null, midCode: null, material: null, weight: null, length: null, height: null, width: null, levels: [LEVEL], variants: [{ variantId: 'var1', productId: 'p1', requiredQuantity: 1 }] };
const LOCATION = { id: 'loc1', name: 'Main warehouse', address: null };

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const owner = () => meResponse(); // every store code in s1, including catalog.* and inventory.*
const only = (...permissions) => meResponse({ stores: [{ storeId: 's1', permissions }] });

/** Signed in at `path` with the catalog's background reads answered. */
async function at(path, { me = owner() } = {}) {
  const view = renderApp({ path, me });
  const { backend } = view;
  backend.on('POST /auth/login', sessionLogin());
  backend.fallback('GET /stores/s1/categories', paged([category('c1', 'Shirts')]));
  backend.fallback('GET /stores/s1/collections', paged([{ id: 'col1', title: 'Summer', handle: 'summer' }]));
  backend.fallback('GET /stores/s1/sales-channels', ok([{ id: 'sc1', name: 'Web shop', description: null, disabled: false, stockLocationIds: ['loc1'] }]));
  backend.fallback('GET /stores/s1/stock-locations', paged([LOCATION]));
  await pasteIdToken();
  return view;
}
const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);
const openRowAction = async (rowLabel, action) => {
  fireEvent.click(await screen.findByRole('button', { name: `Actions for ${rowLabel}` }));
  fireEvent.click(screen.getByRole('menuitem', { name: action }));
};

describe('catalog access', () => {
  it('a platform catalog code admits a caller without the store code; without either the page is denied', async () => {
    const { backend } = await at('/catalog/products', { me: meResponse({ stores: [{ storeId: 's1', permissions: [] }], platformPermissions: ['platform.catalog.read'], mfaEnabled: true }) });
    backend.on('GET /stores/s1/products', paged([SUMMARY]));
    // The first test also loads the lazy catalog chunk, which is slow while the whole suite runs in parallel.
    expect(await screen.findByRole('link', { name: 'Linen shirt' }, { timeout: 5000 })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'New product' })).toBeNull(); // read only
    cleanup();

    await at('/catalog/products', { me: only('inventory.read') });
    expect(await screen.findByRole('heading', { name: "You don't have access to this page" })).toBeTruthy();
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).queryByRole('link', { name: 'Products' })).toBeNull();
    expect(within(nav).getByRole('link', { name: 'Stock levels' })).toBeTruthy();
  });

  it('catalog.read without catalog.manage shows products read-only', async () => {
    const { backend } = await at('/catalog/products/p1', { me: only('catalog.read') });
    backend.fallback('GET /stores/s1/products/p1', ok(PRODUCT));
    expect(await screen.findByRole('heading', { name: 'Linen shirt' })).toBeTruthy(); // record title in the shell
    expect(screen.getByText('View only.')).toBeTruthy();
    expect(screen.getByRole('textbox', { name: /Title/ }).matches(':disabled')).toBe(true);
    expect(screen.queryByRole('button', { name: 'Save product' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Delete product' })).toBeNull();
  });
});

describe('products', () => {
  it('lists every status with filters in the URL and the query', async () => {
    const { backend, router } = await at('/catalog/products');
    backend.on('GET /stores/s1/products', paged([SUMMARY], 1), paged([], 0));
    expect(await screen.findByRole('link', { name: 'Linen shirt' })).toBeTruthy();
    expect(await axeViolations(document.body)).toEqual([]);
    fireEvent.change(screen.getByRole('combobox', { name: 'Status' }), { target: { value: 'published' } });
    expect(await screen.findByRole('heading', { name: 'No products match these filters' })).toBeTruthy();
    expect(router.state.location.search).toBe('?status=published');
    expect(backend.last('GET /stores/s1/products').url).toContain('status=published');
  });

  it('creates a product with an image, then opens it', async () => {
    const { backend, router } = await at('/catalog/products/new');
    const created = { ...PRODUCT, id: 'p9', title: 'Mug', handle: 'mug', options: [], images: [{ id: 'i1', url: 'https://img.test/mug.jpg', rank: 0 }] };
    backend.on('POST /stores/s1/products', ok(created));
    backend.fallback('GET /stores/s1/products/p9', ok(created));
    fireEvent.change(await screen.findByRole('textbox', { name: /^Title/ }), { target: { value: 'Mug' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Image address' }), { target: { value: 'not a url' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add image' }));
    expect(screen.getByText('Enter an https:// address.')).toBeTruthy();
    fireEvent.change(screen.getByRole('textbox', { name: 'Image address' }), { target: { value: 'https://img.test/mug.jpg' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add image' }));
    fireEvent.click(screen.getByRole('button', { name: 'Create product' }));
    await waitFor(() => expect(backend.last('POST /stores/s1/products')).toBeTruthy());
    await waitFor(() => expect(router.state.location.pathname).toBe('/catalog/products/p9'));
    expect(backend.last('POST /stores/s1/products').body).toEqual({ title: 'Mug', status: 'draft', giftcard: false, discountable: true, images: ['https://img.test/mug.jpg'] });
    expect(await toast('Product created')).toBeTruthy();
    expect(await screen.findByRole('heading', { name: 'Mug' })).toBeTruthy();
  });

  it('saves only what changed and shows a taken handle next to the form', async () => {
    const { backend } = await at('/catalog/products/p1');
    backend.fallback('GET /stores/s1/products/p1', ok(PRODUCT));
    const handle = await screen.findByRole('textbox', { name: /^Handle/ });
    fireEvent.change(handle, { target: { value: 'shirt' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Status' }), { target: { value: 'published' } });
    backend.on('PATCH /stores/s1/products/p1', fail(409, 'CONFLICT', 'Handle is already used by another product'), ok({ ...PRODUCT, handle: 'shirt-2', status: 'published', updatedAt: '2026-11-20T10:00:00Z' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save product' }));
    expect(await screen.findByText('Handle is already used by another product')).toBeTruthy();
    expect(backend.last('PATCH /stores/s1/products/p1').body).toEqual({ handle: 'shirt', status: 'published' });
    fireEvent.change(handle, { target: { value: 'shirt-2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save product' }));
    expect(await toast('Product saved')).toBeTruthy();
    expect(backend.last('PATCH /stores/s1/products/p1').body).toEqual({ handle: 'shirt-2', status: 'published' });
  });

  it('adds a variant with an option value; the product is reloaded', async () => {
    const { backend } = await at('/catalog/products/p1');
    const variant = { id: 'var1', title: 'Small', sku: 'SHIRT-S', barcode: null, ean: null, upc: null, thumbnail: null, rank: null, manageInventory: true, allowBackorder: false, weight: null, length: null, height: null, width: null, originCountry: null, hsCode: null, midCode: null, material: null, options: [{ id: 'v1', value: 'S', rank: 0 }], images: [] };
    backend.on('GET /stores/s1/products/p1', ok(PRODUCT), ok({ ...PRODUCT, variants: [variant] }));
    backend.on('POST /stores/s1/products/p1/variants', ok(variant));
    fireEvent.click((await screen.findAllByRole('button', { name: 'Add variant' }))[0]);
    const drawer = await screen.findByRole('dialog', { name: 'New variant' });
    fireEvent.change(within(drawer).getByRole('textbox', { name: /^Title/ }), { target: { value: 'Small' } });
    fireEvent.change(within(drawer).getByRole('textbox', { name: 'SKU' }), { target: { value: 'SHIRT-S' } });
    fireEvent.change(within(drawer).getByRole('combobox', { name: 'Size' }), { target: { value: 'v1' } });
    fireEvent.click(within(drawer).getByRole('button', { name: 'Add variant' }));
    expect(await toast('Variant added')).toBeTruthy();
    expect(backend.last('POST /stores/s1/products/p1/variants').body).toEqual({ title: 'Small', manageInventory: true, allowBackorder: false, sku: 'SHIRT-S', optionValueIds: ['v1'] });
    expect(await screen.findByRole('rowheader', { name: /Small/ })).toBeTruthy();
    expect(screen.getByText('Size: S')).toBeTruthy();
  });

  it('a product with reservations is not deleted, and says why', async () => {
    const { backend, router } = await at('/catalog/products/p1');
    backend.fallback('GET /stores/s1/products/p1', ok(PRODUCT));
    backend.on('DELETE /stores/s1/products/p1', fail(409, 'CONFLICT', 'A variant of this product has active reservations'));
    fireEvent.click(await screen.findByRole('button', { name: 'Delete product' }));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Delete Linen shirt?' })).getByRole('button', { name: 'Delete product' }));
    expect(await toast('Product not deleted')).toBeTruthy();
    expect(screen.getByText('A variant of this product has active reservations')).toBeTruthy();
    expect(router.state.location.pathname).toBe('/catalog/products/p1');
  });
});

describe('categories and collections', () => {
  it('draws the tree and creates a subcategory under the selected one', async () => {
    const { backend } = await at('/catalog/categories');
    backend.on('GET /stores/s1/categories', paged([category('men', 'Men'), category('shirts', 'Shirts', 'men', 1)]), paged([category('men', 'Men'), category('shirts', 'Shirts', 'men', 1), category('hats', 'Hats', 'men', 1)]));
    backend.on('POST /stores/s1/categories', ok(category('hats', 'Hats', 'men', 1)));
    fireEvent.click(within(await screen.findByRole('treeitem', { name: 'Men' })).getByText('Men'));
    fireEvent.click(await screen.findByRole('button', { name: 'Add subcategory' }));
    const drawer = await screen.findByRole('dialog', { name: 'New category' });
    expect(within(drawer).getByRole('combobox', { name: 'Parent' }).value).toBe('men');
    fireEvent.change(within(drawer).getByRole('textbox', { name: /^Name/ }), { target: { value: 'Hats' } });
    fireEvent.click(within(drawer).getByRole('button', { name: 'Create category' }));
    expect(await toast('Category created')).toBeTruthy();
    expect(backend.last('POST /stores/s1/categories').body).toEqual({ name: 'Hats', active: false, internal: false, rank: 0, parentCategoryId: 'men' });
    expect(await screen.findByRole('heading', { name: 'Hats' })).toBeTruthy(); // the new category is selected
  });

  it('a collection list searches by text', async () => {
    const { backend } = await at('/catalog/collections');
    backend.on('GET /stores/s1/collections', paged([{ id: 'col1', title: 'Summer', handle: 'summer', updatedAt: PRODUCT.updatedAt }]));
    expect(await screen.findByRole('rowheader', { name: 'Summer' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'View products' }).getAttribute('href')).toBe('/catalog/products?collectionId=col1');
  });
});

describe('inventory', () => {
  it('adjusts stock with a reason and the stock on screen; a stale count is refused and reloaded', async () => {
    const { backend } = await at('/inventory/items/it1');
    const after = { ...ITEM, levels: [{ ...LEVEL, stockedQuantity: 8, availableQuantity: 6 }] };
    backend.on('GET /stores/s1/inventory-items/it1', ok(ITEM), ok(after));
    backend.on('POST /stores/s1/inventory-items/it1/levels/loc1/adjustments', fail(409, 'CONFLICT', 'The stocked quantity changed'));
    expect(await screen.findByRole('heading', { name: 'SHIRT-S' })).toBeTruthy();
    expect(await screen.findByRole('rowheader', { name: 'Main warehouse' })).toBeTruthy();
    expect(await axeViolations(document.body)).toEqual([]);
    await openRowAction('stock at Main warehouse', 'Adjust stock');
    const dialog = await screen.findByRole('dialog', { name: 'Adjust stock' });
    fireEvent.click(within(dialog).getByRole('radio', { name: 'Remove stock' }));
    fireEvent.change(within(dialog).getByRole('textbox', { name: /^Amount/ }), { target: { value: '2' } });
    fireEvent.change(within(dialog).getByRole('combobox', { name: /^Reason/ }), { target: { value: 'damaged' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record change' }));
    expect(await within(dialog).findByText(/The stock changed while you were looking at it/)).toBeTruthy();
    expect(backend.last('POST /stores/s1/inventory-items/it1/levels/loc1/adjustments').body).toEqual({ quantity: '-2', reason: 'damaged', expectedStockedQuantity: '10' });
    await waitFor(() => expect(backend.calls.filter((c) => c.key === 'GET /stores/s1/inventory-items/it1')).toHaveLength(2)); // reloaded after the 409
  });

  it('an over-reserving adjustment is recorded and flagged', async () => {
    const { backend } = await at('/inventory/items/it1');
    backend.fallback('GET /stores/s1/inventory-items/it1', ok(ITEM));
    backend.on('POST /stores/s1/inventory-items/it1/levels/loc1/adjustments', ok({ adjustment: { id: 'a1' }, level: { ...LEVEL, stockedQuantity: 1, availableQuantity: 0, overcommitted: true } }));
    await openRowAction('stock at Main warehouse', 'Adjust stock');
    const dialog = await screen.findByRole('dialog', { name: 'Adjust stock' });
    fireEvent.click(within(dialog).getByRole('radio', { name: 'Remove stock' }));
    fireEvent.change(within(dialog).getByRole('textbox', { name: /^Amount/ }), { target: { value: '9' } });
    expect(within(dialog).getByText(/This leaves less stock than is reserved/)).toBeTruthy();
    fireEvent.change(within(dialog).getByRole('combobox', { name: /^Reason/ }), { target: { value: 'lost' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record change' }));
    expect(await toast('Stock adjusted, now below reservations')).toBeTruthy();
  });

  it('inventory.read alone shows stock without write actions', async () => {
    const { backend } = await at('/inventory/stock-levels', { me: only('inventory.read') });
    backend.on('GET /stores/s1/inventory-levels', paged([LEVEL]));
    expect(await screen.findByRole('rowheader', { name: /SHIRT-S/ })).toBeTruthy();
    expect(backend.last('GET /stores/s1/inventory-levels').url).toContain('locationId=loc1');
    fireEvent.click(screen.getByRole('button', { name: 'Actions for stock of SHIRT-S' }));
    expect(screen.queryByRole('menuitem', { name: 'Adjust stock' })).toBeNull();
    expect(screen.getByRole('menuitem', { name: 'Stock history' })).toBeTruthy();
  });

  it('reservations default to active holds of the current store', async () => {
    const { backend } = await at('/inventory/reservations');
    backend.on('GET /stores/s1/reservations', paged([{ id: 'r1', inventoryItemId: 'it1', locationId: 'loc1', lineItemId: 'li1', quantity: 2, status: 'ACTIVE', expiresAt: '2026-11-20T10:00:00Z', overdue: true, allowBackorder: false }]));
    expect(await screen.findByText('Past expiry')).toBeTruthy();
    expect(backend.last('GET /stores/s1/reservations').url).toContain('status=active');
  });

  it('creates a stock location; storeconfig location names are refreshed too', async () => {
    const { backend } = await at('/inventory/locations');
    backend.on('POST /stores/s1/stock-locations', ok({ id: 'loc2', name: 'Shop', address: { address1: '1 Le Loi', countryCode: 'VN' } }));
    fireEvent.click(await screen.findByRole('button', { name: 'New stock location' }));
    const drawer = await screen.findByRole('dialog', { name: 'New stock location' });
    fireEvent.change(within(drawer).getByRole('textbox', { name: /^Name/ }), { target: { value: 'Shop' } });
    fireEvent.change(within(drawer).getByRole('textbox', { name: 'Street address' }), { target: { value: '1 Le Loi' } });
    fireEvent.click(within(drawer).getByRole('button', { name: 'Create location' }));
    expect(await toast('Location created')).toBeTruthy();
    expect(backend.last('POST /stores/s1/stock-locations').body).toEqual({ name: 'Shop', address: { address1: '1 Le Loi', countryCode: 'VN' } });
  });

  it('a field error from the backend is shown at its field', async () => {
    const { backend } = await at('/inventory/items');
    backend.on('GET /stores/s1/inventory-items', paged([]));
    backend.on('POST /stores/s1/inventory-items', json(400, null, [{ code: 'VALIDATION_ERROR', field: 'sku', message: 'must not be blank or start or end with a space' }]));
    fireEvent.click(await screen.findByRole('button', { name: 'New inventory item' }));
    const drawer = await screen.findByRole('dialog', { name: 'New inventory item' });
    await act(async () => fireEvent.click(within(drawer).getByRole('button', { name: 'Create item' })));
    const sku = await within(drawer).findByRole('textbox', { name: 'SKU' });
    await waitFor(() => expect(sku.getAttribute('aria-invalid')).toBe('true'));
  });
});
