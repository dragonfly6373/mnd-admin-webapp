// Staff fulfillments (TASK-011) through the real app: route access by the three fulfillment codes, the store's list
// with filters in the request and the URL, one fulfillment's actions by status and code, stale and unknown outcomes,
// risk clearance, planning from an order (provider from the shipping method, one Idempotency-Key per opening), and the
// read-only shipping profiles. Contract: backend E09-T06 (FulfillmentStaffController, ShippingOptionStaffController).
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, meResponse, ok, paged, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const at = '2026-11-27T08:00:00Z';
const ful = (overrides = {}) => ({
  id: 'ful_1',
  orderId: 'ord_1',
  storeId: 's1',
  locationId: 'loc1',
  providerId: 'ghtk',
  shippingOptionId: 'so1',
  status: 'PLANNED',
  packedAt: null,
  shippedAt: null,
  deliveredAt: null,
  canceledAt: null,
  items: [{ id: 'fi1', lineItemId: 'li1', title: 'Linen shirt', sku: 'SHIRT-S', barcode: '8930000000011', quantity: 1 }],
  ...overrides,
});
const listOf = (rows, total = rows.length, page = 0) => ok({ data: rows, total, page, limit: 20 });
const ORDER = {
  id: 'ord_1', storeId: 's1', displayId: 1042, customDisplayId: null, status: 'pending', fulfillmentStatus: 'partially_fulfilled', paymentStatus: 'unreconciled',
  paymentStatusSource: 'oms_reconciled', currencyCode: 'vnd', regionId: null, locale: null, salesChannelId: null, customerId: null, version: 1, createdAt: at, canceledAt: null,
  contactMasked: true, email: null, shippingAddress: null, billingAddress: null, totals: null, promotionIds: [], fulfillmentMode: 'DELIVERY', buyerNote: null,
  items: [
    { orderItemId: 'oi1', lineItemId: 'li1', title: 'Linen shirt', variantTitle: 'S', sku: 'SHIRT-S', productId: 'p1', variantId: 'v1', unitPrice: 600000, quantity: 2, fulfilledQuantity: 1, shippedQuantity: 0, deliveredQuantity: 0, returnRequestedQuantity: 0 },
    { orderItemId: 'oi2', lineItemId: 'li2', title: 'Tote bag', variantTitle: null, sku: 'TOTE', productId: 'p2', variantId: 'v2', unitPrice: 100000, quantity: 1, fulfilledQuantity: 0, shippedQuantity: 0, deliveredQuantity: 0, returnRequestedQuantity: 0 },
  ],
  shippingMethods: [{ id: 'sm1', name: 'Standard', amount: 30000, taxInclusive: true, shippingOptionId: 'so1' }],
  fulfillments: [{ id: 'ful_1', locationId: 'loc1', providerId: 'ghtk', packedAt: null, shippedAt: null, deliveredAt: null, canceledAt: null }],
};
const OPTION = { id: 'so1', name: 'Standard', priceType: 'FLAT', serviceZoneId: 'sz1', shippingProfileId: 'sp1', providerId: 'ghtk', carrierId: 'ghtk', typeCode: 'standard', typeLabel: 'Standard delivery', defaultProfilePriority: 1 };
const LOCATIONS = [{ id: 'loc1', name: 'Hanoi warehouse' }, { id: 'loc2', name: 'Da Nang shop' }];
const SETTINGS = { storeId: 's1', name: 'Store S1', defaultCurrencyCode: 'VND', supportedCurrencies: [], supportedLocales: [], defaultRegionId: null, defaultSalesChannelId: null, defaultLocationId: 'loc2', reservationExpiryMinutes: null, incomplete: false };

const only = (...permissions) => meResponse({ stores: [{ storeId: 's1', permissions }] });
const gets = (backend, key) => backend.calls.filter((c) => c.key === key);
const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);

beforeEach(() => localStorage.clear());
afterEach(cleanup);

/** Signed in at `path`, with the background reads the fulfillment screens make. */
async function at_(path, { me = meResponse() } = {}) {
  const view = renderApp({ path, me });
  view.backend.on('POST /auth/login', sessionLogin());
  view.backend.fallback('GET /stores/s1/stock-locations', paged(LOCATIONS, LOCATIONS.length));
  for (const l of LOCATIONS) view.backend.fallback(`GET /stores/s1/stock-locations/${l.id}`, ok(l));
  view.backend.fallback('GET /stores/s1/settings', ok(SETTINGS));
  view.backend.fallback('GET /stores/s1/sales-channels', ok([]));
  await pasteIdToken();
  return view;
}

describe('fulfillment access', () => {
  it('needs a fulfillment code in the current store: without one the list is left out of the navigation and denied', async () => {
    await at_('/fulfillments', { me: only('order.read') });
    expect(await screen.findByRole('heading', { name: "You don't have access to this page" }, { timeout: 5000 })).toBeTruthy();
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).queryByRole('link', { name: 'Fulfillments' })).toBeNull();
    expect(within(nav).queryByRole('link', { name: 'Shipping profiles' })).toBeNull();
  });

  it('a driver (self_delivery only) is told the list is limited, ships their own delivery and sees why cancel is not offered', async () => {
    const { backend, router } = await at_('/fulfillments', { me: only('fulfillment.self_delivery') });
    const mine = ful({ providerId: 'SELF_DELIVERY', status: 'PACKED', packedAt: at });
    backend.fallback('GET /stores/s1/fulfillments', listOf([mine]));
    expect(await screen.findByText(/You see self-delivery fulfillments only/, {}, { timeout: 5000 })).toBeTruthy();
    // Shipping profiles need warehouse; no location filter or names without inventory.read.
    expect(within(screen.getByRole('navigation', { name: 'Main' })).queryByRole('link', { name: 'Shipping profiles' })).toBeNull();
    expect(screen.queryByRole('combobox', { name: 'Location' })).toBeNull();
    expect(gets(backend, 'GET /stores/s1/stock-locations/loc1')).toEqual([]);

    backend.fallback('GET /stores/s1/fulfillments/ful_1', ok(mine));
    await act(() => router.navigate('/fulfillments/ful_1'));
    await screen.findByRole('heading', { level: 1, name: 'Fulfillment ful_1' });
    expect(screen.getByRole('button', { name: 'Mark shipped' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Cancel fulfillment' })).toBeNull();
    expect(screen.getByText('Some steps need another permission.').closest('.alert').textContent).toContain('Cancel fulfillment needs fulfillment.warehouse in this store.');
    // No order.read: the order ID is not a link.
    expect(within(screen.getByRole('region', { name: 'Fulfillment' })).queryByRole('link')).toBeNull();
  });

  it('a fulfillment of another store (or out of a driver’s reach) is not found, with the way back', async () => {
    const { backend } = await at_('/fulfillments/nope');
    backend.on('GET /stores/s1/fulfillments/nope', fail(404, 'NOT_FOUND', 'Fulfillment not found'));
    expect(await screen.findByRole('heading', { name: 'Fulfillment not found' }, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Back to fulfillments' }).getAttribute('href')).toBe('/fulfillments');
  });
});

describe('fulfillment list', () => {
  it('shows status, location names and links; filters reach the request and the URL', async () => {
    const { backend, router } = await at_('/fulfillments');
    backend.fallback('GET /stores/s1/fulfillments', listOf([ful({ status: 'AWAITING_RISK_CLEARANCE', packedAt: at })], 45));
    const link = await screen.findByRole('link', { name: 'ful_1' }, { timeout: 5000 });
    expect(link.getAttribute('href')).toBe('/fulfillments/ful_1');
    const row = link.closest('tr');
    expect(within(row).getByText('Held for risk review')).toBeTruthy();
    expect(within(row).getByRole('link', { name: 'ord_1' }).getAttribute('href')).toBe('/orders/ord_1');
    expect(await within(row).findByText('Hanoi warehouse')).toBeTruthy();
    expect(within(row).getByText('1 line')).toBeTruthy();
    expect(gets(backend, 'GET /stores/s1/fulfillments')[0].url).toBe('/api/stores/s1/fulfillments?page=0&limit=20');
    expect(screen.getByRole('navigation', { name: 'Fulfillment pages' })).toBeTruthy();

    fireEvent.change(screen.getByRole('combobox', { name: 'Status' }), { target: { value: 'PACKED' } });
    fireEvent.change(await screen.findByRole('combobox', { name: 'Location' }), { target: { value: 'loc2' } });
    fireEvent.change(screen.getByRole('searchbox', { name: 'Order ID' }), { target: { value: ' ord_9 ' } });
    await waitFor(() => expect(backend.last('GET /stores/s1/fulfillments').url).toContain('orderId=ord_9'));
    const query = new URL(backend.last('GET /stores/s1/fulfillments').url, 'http://x').searchParams;
    expect(query.get('status')).toBe('PACKED');
    expect(query.get('locationId')).toBe('loc2');
    expect(router.state.location.search).toBe('?status=PACKED&locationId=loc2&orderId=ord_9');
  });
});

describe('fulfillment actions', () => {
  async function detail(fulfillment, options) {
    const view = await at_('/fulfillments/ful_1', options);
    view.backend.on('GET /stores/s1/fulfillments/ful_1', ok(fulfillment));
    await screen.findByRole('heading', { level: 1, name: 'Fulfillment ful_1' }, { timeout: 5000 });
    return view;
  }

  it('offers only the steps of the status; packing confirms, posts, and shows the new state', async () => {
    const { backend } = await detail(ful());
    expect(screen.getByRole('button', { name: 'Mark packed' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cancel fulfillment' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Mark shipped' })).toBeNull();
    expect(within(screen.getByRole('table', { name: 'Items in this fulfillment' })).getByText('SHIRT-S · 8930000000011')).toBeTruthy();
    expect(await axeViolations(screen.getByRole('main'))).toEqual([]);

    fireEvent.click(screen.getByRole('button', { name: 'Mark packed' }));
    const dialog = await screen.findByRole('dialog', { name: 'Mark this fulfillment as packed?' });
    expect(await axeViolations(dialog)).toEqual([]);
    backend.on('POST /stores/s1/fulfillments/ful_1/pack', ok(ful({ status: 'PACKED', packedAt: at })));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Mark packed' }));
    expect(await toast('Fulfillment packed')).toBeTruthy();
    expect(backend.last('POST /stores/s1/fulfillments/ful_1/pack').body).toBeUndefined();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(within(screen.getByRole('region', { name: 'Fulfillment' })).getByText('Packed')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Mark shipped' })).toBeTruthy(); // the next step
  });

  it('a 409 closes the dialog, gives the backend’s reason and reloads the fulfillment', async () => {
    const { backend } = await detail(ful({ status: 'PACKED', packedAt: at }));
    fireEvent.click(screen.getByRole('button', { name: 'Mark shipped' }));
    const dialog = await screen.findByRole('dialog', { name: 'Mark this fulfillment as shipped?' });
    expect(within(dialog).getByText(/uses up the stock reserved/)).toBeTruthy();
    backend.on('POST /stores/s1/fulfillments/ful_1/ship', fail(409, 'CONFLICT', 'Fulfillment is awaiting risk clearance'));
    backend.on('GET /stores/s1/fulfillments/ful_1', ok(ful({ status: 'AWAITING_RISK_CLEARANCE', packedAt: at })));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Mark shipped' }));
    expect(await toast('Fulfillment is awaiting risk clearance The fulfillment has been refreshed.')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(await screen.findByText('Held for risk review.')).toBeTruthy();
    expect(gets(backend, 'GET /stores/s1/fulfillments/ful_1')).toHaveLength(2);
  });

  it('no answer keeps the dialog open and offers only sending the same step again', async () => {
    const { backend } = await detail(ful({ status: 'SHIPPED', packedAt: at, shippedAt: at }));
    fireEvent.click(screen.getByRole('button', { name: 'Mark delivered' }));
    const dialog = await screen.findByRole('dialog', { name: 'Mark this fulfillment as delivered?' });
    backend.on('POST /stores/s1/fulfillments/ful_1/deliver', fail(503, 'UNAVAILABLE', 'Down'), ok(ful({ status: 'DELIVERED', packedAt: at, shippedAt: at, deliveredAt: at })));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Mark delivered' }));
    expect(await within(dialog).findByText('No answer from the server.')).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Send again' }));
    expect(await toast('Fulfillment delivered')).toBeTruthy();
    expect(gets(backend, 'POST /stores/s1/fulfillments/ful_1/deliver')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /Mark|Cancel fulfillment/ })).toBeNull(); // delivered: nothing left
  });

  it('clearing a risk hold needs a reason, sends it trimmed, and is offered only with risk_clearance', async () => {
    const { backend } = await detail(ful({ status: 'AWAITING_RISK_CLEARANCE', packedAt: at }));
    expect(screen.getByText('Held for risk review.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear risk hold' }));
    const dialog = await screen.findByRole('dialog', { name: 'Clear the risk hold?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Clear risk hold' }));
    expect(await within(dialog).findByText('Enter the reason for clearing the hold.')).toBeTruthy();
    expect(gets(backend, 'POST /stores/s1/fulfillments/ful_1/risk-clearance')).toEqual([]);

    backend.on('POST /stores/s1/fulfillments/ful_1/risk-clearance', ok(ful({ status: 'PACKED', packedAt: at })));
    fireEvent.change(within(dialog).getByRole('textbox', { name: /Reason/ }), { target: { value: '  Called the buyer  ' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Clear risk hold' }));
    expect(await toast('Risk hold cleared')).toBeTruthy();
    expect(backend.last('POST /stores/s1/fulfillments/ful_1/risk-clearance').body).toEqual({ reason: 'Called the buyer' });
  });

  it('without risk_clearance the hold is explained and the missing code named', async () => {
    await detail(ful({ status: 'AWAITING_RISK_CLEARANCE', packedAt: at }), { me: only('fulfillment.warehouse', 'order.read') });
    expect(screen.queryByRole('button', { name: 'Clear risk hold' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Cancel fulfillment' })).toBeTruthy();
    expect(screen.getByText(/Clear risk hold needs/).textContent).toContain('fulfillment.risk_clearance');
  });
});

describe('planning from an order', () => {
  async function tab(order = ORDER, options) {
    const view = await at_('/orders/ord_1/fulfillments', options);
    view.backend.fallback('GET /stores/s1/orders/ord_1', ok(order));
    view.backend.fallback('GET /stores/s1/fulfillments', listOf([ful()]));
    view.backend.fallback('GET /stores/s1/shipping-options', ok({ data: [OPTION], total: 1, page: 0, limit: 100 }));
    await screen.findByRole('heading', { level: 1, name: 'Fulfillments of order #1042' }, { timeout: 5000 });
    return view;
  }

  it('lists the order’s fulfillments and plans one: provider from the shipping method, default location, exact quantities', async () => {
    const { backend } = await tab();
    expect(backend.last('GET /stores/s1/fulfillments').url).toBe('/api/stores/s1/fulfillments?orderId=ord_1&page=0&limit=100');
    const tabs = screen.getByRole('navigation', { name: 'Order sections' });
    expect(within(tabs).getByRole('link', { name: 'Fulfillments' }).getAttribute('aria-current')).toBe('page');
    expect(await screen.findByRole('link', { name: 'ful_1' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Plan fulfillment' }));
    const drawer = await screen.findByRole('dialog', { name: 'Plan a fulfillment' });
    const location = await within(drawer).findByRole('combobox', { name: /Stock location/ });
    expect(location.value).toBe('loc2'); // the store's default location
    expect(within(drawer).getByRole('combobox', { name: /Shipping method/ }).value).toBe('sm1');
    expect(within(drawer).getByRole('option', { name: 'Standard · ghtk' })).toBeTruthy();
    const shirt = within(drawer).getByRole('textbox', { name: 'Quantity: Linen shirt (S)' });
    expect(shirt.value).toBe('1'); // 2 ordered, 1 already fulfilled
    expect(within(drawer).getByRole('textbox', { name: 'Quantity: Tote bag' }).value).toBe('1');
    expect(await axeViolations(drawer)).toEqual([]);

    fireEvent.change(shirt, { target: { value: '3' } });
    fireEvent.click(within(drawer).getByRole('button', { name: 'Plan fulfillment' }));
    expect(await within(drawer).findByText('Enter at most 1, the quantity not yet fulfilled.', { selector: '.field-error' })).toBeTruthy();
    expect(gets(backend, 'POST /stores/s1/orders/ord_1/fulfillments')).toEqual([]);

    fireEvent.change(shirt, { target: { value: '1' } });
    fireEvent.change(within(drawer).getByRole('textbox', { name: 'Quantity: Tote bag' }), { target: { value: '0' } });
    fireEvent.change(location, { target: { value: 'loc1' } });
    backend.on('POST /stores/s1/orders/ord_1/fulfillments', fail(503, 'UNAVAILABLE', 'Down'), ok(ful({ id: 'ful_2' })));
    fireEvent.click(within(drawer).getByRole('button', { name: 'Plan fulfillment' }));
    expect(await within(drawer).findByText('No answer from the server.')).toBeTruthy();
    expect(within(drawer).getByRole('combobox', { name: /Stock location/ }).matches(':disabled')).toBe(true); // locked to the same plan
    fireEvent.click(within(drawer).getByRole('button', { name: 'Send again' }));
    expect(await toast('Fulfillment planned')).toBeTruthy();

    const [first, second] = gets(backend, 'POST /stores/s1/orders/ord_1/fulfillments');
    expect(first.body).toEqual({ locationId: 'loc1', providerId: 'ghtk', shippingOptionId: 'so1', items: [{ orderItemId: 'oi1', quantity: '1' }] });
    expect(second.body).toEqual(first.body);
    expect(first.headers.get('Idempotency-Key')).toMatch(/^admin-fulfillment-plan-[0-9a-f-]{36}$/);
    expect(second.headers.get('Idempotency-Key')).toBe(first.headers.get('Idempotency-Key'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a rejected plan stays open with the backend’s reason at form level', async () => {
    const { backend } = await tab();
    fireEvent.click(screen.getByRole('button', { name: 'Plan fulfillment' }));
    const drawer = await screen.findByRole('dialog', { name: 'Plan a fulfillment' });
    await within(drawer).findByRole('combobox', { name: /Stock location/ });
    backend.on('POST /stores/s1/orders/ord_1/fulfillments', fail(409, 'CONFLICT', 'Fulfillment location does not match the inventory reservation location'));
    fireEvent.click(within(drawer).getByRole('button', { name: 'Plan fulfillment' }));
    expect(await within(drawer).findByText('Fulfillment location does not match the inventory reservation location')).toBeTruthy();
    expect(within(drawer).getByRole('combobox', { name: /Stock location/ }).matches(':disabled')).toBe(false);
  });

  it('when no shipping method names a provider, it says so and names the request instead of a form', async () => {
    await tab({ ...ORDER, shippingMethods: [{ id: 'sm9', name: 'Stall delivery', amount: 0, taxInclusive: true, shippingOptionId: null }] });
    fireEvent.click(screen.getByRole('button', { name: 'Plan fulfillment' }));
    const drawer = await screen.findByRole('dialog', { name: 'Plan a fulfillment' });
    expect(await within(drawer).findByText('The provider cannot be found from this order.')).toBeTruthy();
    expect(within(drawer).getByText('Stall delivery was not made from a shipping option.')).toBeTruthy();
    expect(within(drawer).getByText(/ADMIN-REQ-2026-11-27-fulfillment-provider-reads/)).toBeTruthy();
    expect(within(drawer).queryByRole('button', { name: 'Plan fulfillment' })).toBeNull();
  });

  it('without inventory.read the planner names the code instead of a form', async () => {
    const { backend } = await tab(ORDER, { me: only('order.read', 'fulfillment.warehouse') });
    fireEvent.click(screen.getByRole('button', { name: 'Plan fulfillment' }));
    const drawer = await screen.findByRole('dialog', { name: 'Plan a fulfillment' });
    expect(within(drawer).getByText('Choosing a location needs another permission.')).toBeTruthy();
    expect(within(drawer).getByText('inventory.read')).toBeTruthy();
    expect(gets(backend, 'GET /stores/s1/stock-locations')).toEqual([]);
  });

  it('without warehouse there is no Plan button, and the code is named', async () => {
    await tab(ORDER, { me: only('order.read', 'fulfillment.risk_clearance') });
    expect(screen.queryByRole('button', { name: 'Plan fulfillment' })).toBeNull();
    expect(screen.getByText(/Planning a fulfillment needs/).textContent).toContain('fulfillment.warehouse');
  });
});

describe('shipping profiles', () => {
  it('lists profiles and options read only; the profile filter reaches the request and the URL', async () => {
    const { backend, router } = await at_('/fulfillments/shipping-profiles');
    backend.fallback('GET /stores/s1/shipping-profiles', ok({ data: [{ id: 'sp1', name: 'Default', type: 'DEFAULT' }], total: 1, page: 0, limit: 100 }));
    backend.fallback('GET /stores/s1/shipping-options', ok({ data: [OPTION], total: 1, page: 0, limit: 20 }));
    const options = await screen.findByRole('table', { name: 'Shipping options' }, { timeout: 5000 });
    expect(await within(options).findByText('Standard delivery')).toBeTruthy();
    expect(within(options).getByText('Default')).toBeTruthy(); // the profile's name
    expect(screen.getByText(/read only here/)).toBeTruthy();
    fireEvent.change(screen.getByRole('combobox', { name: 'Profile' }), { target: { value: 'sp1' } });
    await waitFor(() => expect(backend.last('GET /stores/s1/shipping-options').url).toContain('shippingProfileId=sp1'));
    expect(router.state.location.search).toBe('?profile=sp1');
    expect(await axeViolations(screen.getByRole('main'))).toEqual([]);
  });
});
