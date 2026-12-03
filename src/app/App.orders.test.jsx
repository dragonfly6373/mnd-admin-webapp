// Staff order reads (TASK-011) through the real app: route access (order.read), list filters in the request and the
// URL, the detail with masked or full contact data, the change history, and the routes the backend cannot serve yet.
// Contract: backend E08-T06-A (OrderStaffController, StaffOrder* DTOs).
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, meResponse, ok, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const ROW = {
  id: 'ord_1',
  displayId: 1042,
  customDisplayId: null,
  status: 'pending',
  fulfillmentStatus: 'partially_fulfilled',
  paymentStatus: 'unreconciled',
  paymentStatusSource: 'oms_reconciled',
  currencyCode: 'vnd',
  total: 1250000,
  itemCount: 2,
  salesChannelId: 'sc1',
  customerId: 'cus_1',
  createdAt: '2026-11-19T10:00:00Z',
  canceledAt: null,
};
const address = (overrides = {}) => ({
  firstName: 'Lan',
  lastName: 'Nguyen',
  company: null,
  address1: '1*** Le Loi',
  address2: null,
  city: 'Ho Chi Minh City',
  province: 'HCM',
  provinceId: null,
  districtId: null,
  wardId: null,
  countryCode: 'vn',
  postalCode: '7****',
  phone: '*******789',
  ...overrides,
});
const DETAIL = {
  ...ROW,
  storeId: 's1',
  regionId: 'reg_vn',
  locale: 'vi-VN',
  version: 2,
  contactMasked: true,
  email: 'l***@example.test',
  shippingAddress: address(),
  billingAddress: null,
  totals: {
    summaryVersion: 2,
    currencyCode: 'vnd',
    total: 1250000,
    merchandiseSubtotal: 1200000,
    merchandiseDiscount: 0,
    merchandiseTax: 0,
    shippingSubtotal: 50000,
    shippingDiscount: 0,
    shippingTax: 0,
    creditTotal: 0,
    capturedTotal: null,
    refundedTotal: null,
    netPaidTotal: null,
  },
  items: [
    { orderItemId: 'oi1', lineItemId: 'li1', title: 'Linen shirt', variantTitle: 'S', sku: 'SHIRT-S', productId: 'p1', variantId: 'var1', unitPrice: 600000, quantity: 2, fulfilledQuantity: 1, shippedQuantity: 0, deliveredQuantity: 0, returnRequestedQuantity: 0 },
  ],
  shippingMethods: [{ id: 'sm1', name: 'Standard', amount: 50000, taxInclusive: true, shippingOptionId: 'so1' }],
  promotionIds: ['promo_1'],
  fulfillments: [{ id: 'ful_1', locationId: 'loc1', providerId: 'manual', packedAt: '2026-11-19T12:00:00Z', shippedAt: null, deliveredAt: null, canceledAt: null }],
  fulfillmentMode: 'DELIVERY',
  buyerNote: null,
};
const CHANGES = {
  orderId: 'ord_1',
  storeId: 's1',
  changes: [
    { id: 'ch1', version: 1, changeType: 'edit', status: 'confirmed', description: 'Added a shirt', internalNote: 'Asked by phone', createdBy: 'staff_1', createdAt: '2026-11-19T11:00:00Z', requestedBy: 'staff_1', requestedAt: '2026-11-19T11:00:00Z', confirmedBy: 'staff_2', confirmedAt: '2026-11-19T11:05:00Z', declinedBy: null, declinedAt: null, declinedReason: null, canceledBy: null, canceledAt: null, actions: [{ id: 'a1', ordering: 1, version: 1, action: 'ITEM_ADD', reference: 'order_item', referenceId: 'oi1', amount: 600000, applied: true, internalNote: null }] },
    { id: 'ch2', version: 2, changeType: 'return', status: 'declined', description: null, internalNote: null, createdBy: 'staff_1', createdAt: '2026-11-20T09:00:00Z', requestedBy: null, requestedAt: null, confirmedBy: null, confirmedAt: null, declinedBy: 'staff_2', declinedAt: '2026-11-20T09:30:00Z', declinedReason: 'Outside the return window', canceledBy: null, canceledAt: null, actions: [] },
  ],
};
const ordersPage = (rows = [ROW], total = rows.length, page = 0) => ok({ data: rows, total, page, limit: 20 });
const only = (...permissions) => meResponse({ stores: [{ storeId: 's1', permissions }] });
const gets = (backend, key) => backend.calls.filter((c) => c.key === key);

beforeEach(() => localStorage.clear());
afterEach(cleanup);

/** Signed in at `path` with the background reads the order pages make. */
async function at(path, { me = meResponse() } = {}) {
  const view = renderApp({ path, me });
  view.backend.on('POST /auth/login', sessionLogin());
  view.backend.fallback('GET /stores/s1/sales-channels', ok([{ id: 'sc1', name: 'Web shop', description: null, disabled: false, stockLocationIds: [] }]));
  await pasteIdToken();
  return view;
}

describe('order access', () => {
  it('needs order.read in the current store: without it the list is left out of the navigation and denied', async () => {
    await at('/orders', { me: only('catalog.read') });
    expect(await screen.findByRole('heading', { name: "You don't have access to this page" }, { timeout: 5000 })).toBeTruthy();
    expect(within(screen.getByRole('navigation', { name: 'Main' })).queryByRole('link', { name: 'Orders' })).toBeNull();
  });

  it('a backend 403 on the detail shows the access-denied state', async () => {
    const { backend } = await at('/orders/ord_1', { me: only('order.read') });
    backend.on('GET /stores/s1/orders/ord_1', fail(403, 'FORBIDDEN', 'Missing permission'));
    expect(await screen.findByRole('heading', { name: "You don't have access to this page" }, { timeout: 5000 })).toBeTruthy();
  });

  // Returns are built since TASK-038 (/returns); claims are still not offered.
  it('claims are not offered: they explain why, with the tracking request', async () => {
    await at('/orders/ord_1/claims');
    expect(await screen.findByRole('heading', { name: 'Not available yet' })).toBeTruthy();
    expect(screen.getByText('ADMIN-REQ-2026-11-17-admin-api-inventory §4; backend E08-T04')).toBeTruthy();
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('link', { name: 'Fulfillments' })).toBeTruthy(); // backend E09-T06
    expect(within(nav).getByRole('link', { name: 'Fulfillment providers' })).toBeTruthy(); // backend E09-T11
    expect(within(nav).getByRole('link', { name: 'Orders' })).toBeTruthy();
  });
});

describe('order list', () => {
  it('shows derived statuses and totals; filters reach the request and the URL; the page comes from the body', async () => {
    const { backend, router } = await at('/orders', { me: only('order.read') });
    backend.fallback('GET /stores/s1/orders', ordersPage([ROW], 45));
    const link = await screen.findByRole('link', { name: '#1042' }, { timeout: 5000 });
    expect(link.getAttribute('href')).toBe('/orders/ord_1');
    const row = link.closest('tr');
    expect(within(row).getByText('Pending')).toBeTruthy();
    expect(within(row).getByText('Partly fulfilled')).toBeTruthy();
    expect(within(row).getByText('Not reconciled yet')).toBeTruthy();
    expect(within(row).getByText('Web shop')).toBeTruthy();
    expect(within(row).getByText(/1\.250\.000/)).toBeTruthy();
    expect(gets(backend, 'GET /stores/s1/orders')[0].url).toBe('/api/stores/s1/orders?page=0&limit=20');
    expect(screen.getByRole('navigation', { name: 'Order pages' })).toBeTruthy(); // total 45 > one page
    // Without customer.contact.read the search does not offer email.
    expect(screen.getByRole('searchbox', { name: 'Find an order' }).getAttribute('placeholder')).toBe('Order number or ID');

    fireEvent.change(screen.getByRole('combobox', { name: 'Status' }), { target: { value: 'requires_action' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Fulfillment' }), { target: { value: 'shipped' } });
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-11-01' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-11-01' } });
    await waitFor(() => expect(backend.last('GET /stores/s1/orders').url).toContain('createdTo='));
    const query = new URL(backend.last('GET /stores/s1/orders').url, 'http://x').searchParams;
    expect(query.get('status')).toBe('requires_action');
    expect(query.get('fulfillmentStatus')).toBe('shipped');
    // One local day: from its start (inclusive) to the next day's start (exclusive).
    expect(query.get('createdFrom')).toBe(new Date(2026, 10, 1).toISOString());
    expect(query.get('createdTo')).toBe(new Date(2026, 10, 2).toISOString());
    expect(router.state.location.search).toBe('?status=requires_action&fulfillmentStatus=shipped&from=2026-11-01&to=2026-11-01');
  });

  it('a range out of order is reported and not sent; a customer link filters by customer', async () => {
    const { backend } = await at('/orders?customerId=cus_9&from=2026-11-10&to=2026-11-01');
    backend.fallback('GET /stores/s1/orders', ordersPage([]));
    expect(await screen.findByText('The start date must be on or before the end date.', {}, { timeout: 5000 })).toBeTruthy();
    expect(await screen.findByRole('heading', { name: 'No orders match these filters' })).toBeTruthy();
    const url = backend.last('GET /stores/s1/orders').url;
    expect(url).toContain('customerId=cus_9');
    expect(url).not.toContain('createdFrom');
    expect(screen.getByRole('searchbox', { name: 'Find an order' }).getAttribute('placeholder')).toBe('Order number, ID or email');
  });

  it('a search is trimmed and sent as typed, replacing the history entry', async () => {
    const { backend, router } = await at('/orders');
    backend.fallback('GET /stores/s1/orders', ordersPage());
    await screen.findByRole('link', { name: '#1042' }, { timeout: 5000 });
    fireEvent.change(screen.getByRole('searchbox', { name: 'Find an order' }), { target: { value: '  1042 ' } });
    await waitFor(() => expect(backend.last('GET /stores/s1/orders').url).toContain('q=1042&'));
    expect(router.state.location.search).toBe('?q=1042');
    expect(router.state.historyAction).toBe('REPLACE');
  });
});

describe('order detail', () => {
  it('shows lines, totals, fulfillments and masked contact data; nothing on the page can change the order', async () => {
    const { backend } = await at('/orders/ord_1', { me: only('order.read') });
    backend.on('GET /stores/s1/orders/ord_1', ok(DETAIL));
    expect(await screen.findByRole('heading', { level: 1, name: 'Order #1042' }, { timeout: 5000 })).toBeTruthy();
    expect(document.title).toBe('Order #1042 · MND Admin');

    const items = screen.getByRole('table', { name: 'Order lines (current version)' });
    const line = within(items).getByRole('rowheader', { name: /Linen shirt/ }).closest('tr');
    expect(within(line).getByText('S · SHIRT-S')).toBeTruthy();
    expect(within(items).queryByRole('link', { name: 'Linen shirt' })).toBeNull(); // no catalog.read: no product link
    expect(within(line).getAllByText('1')).toHaveLength(1); // fulfilled
    expect(screen.getByRole('table', { name: 'Fulfillments of this order' }).textContent).toContain('ful_1');
    expect(screen.getByText('No payment has been reconciled with this order yet.', { exact: false })).toBeTruthy();

    const customer = screen.getByRole('region', { name: 'Customer' });
    expect(within(customer).getByText('Contact details are masked.')).toBeTruthy();
    expect(within(customer).getByText('l***@example.test')).toBeTruthy();
    expect(within(customer).getByText('*******789')).toBeTruthy();
    // E08-T17: the mode is order data; the buyer's note needs customer.contact.read and is not listed without it.
    expect(within(screen.getByRole('region', { name: 'Order' })).getByText('Delivery')).toBeTruthy();
    expect(within(customer).queryByText('Buyer’s note')).toBeNull();
    // Without a fulfillment code: no Fulfillments tab, and fulfillment IDs are not links.
    expect(within(screen.getByRole('navigation', { name: 'Order sections' })).queryByRole('link', { name: 'Fulfillments' })).toBeNull();
    expect(within(screen.getByRole('table', { name: 'Fulfillments of this order' })).queryByRole('link')).toBeNull();

    const main = screen.getByRole('main');
    expect(within(main).queryAllByRole('button')).toEqual([]); // read only: no order writes exist yet (E08-T04)
    expect(await axeViolations(main)).toEqual([]);
  });

  it('full contact data says that views are audited and is not read again on focus; product lines link to the catalog', async () => {
    const { backend } = await at('/orders/ord_1');
    backend.on('GET /stores/s1/orders/ord_1', ok({ ...DETAIL, contactMasked: false, email: 'lan@example.test', fulfillmentMode: 'PICKUP', buyerNote: 'Gate B\nCall on arrival', totals: { ...DETAIL.totals, capturedTotal: 1250000, refundedTotal: 0, netPaidTotal: 1250000 }, paymentStatus: 'paid' }));
    expect(await screen.findByText('Each view of them is recorded in the audit log.', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText('lan@example.test')).toBeTruthy();
    // E08-T17: pickup and the buyer's note, line by line.
    expect(within(screen.getByRole('region', { name: 'Order' })).getByText('Pickup')).toBeTruthy();
    const customer = screen.getByRole('region', { name: 'Customer' });
    expect(within(customer).getByText('Buyer’s note')).toBeTruthy();
    expect(within(customer).getByText('Gate B')).toBeTruthy();
    expect(within(customer).getByText('Call on arrival')).toBeTruthy();
    // An audited view: focusing the window again, once the data is stale, does not read it again (another audit entry).
    const now = Date.now();
    const clock = vi.spyOn(Date, 'now').mockReturnValue(now + 60_000);
    await act(async () => {
      window.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new Event('focus'));
    });
    clock.mockRestore();
    expect(gets(backend, 'GET /stores/s1/orders/ord_1')).toHaveLength(1);
    // With every code: the Fulfillments tab, and fulfillment IDs link to their pages.
    expect(within(screen.getByRole('navigation', { name: 'Order sections' })).getByRole('link', { name: 'Fulfillments' }).getAttribute('href')).toBe('/orders/ord_1/fulfillments');
    expect(within(screen.getByRole('table', { name: 'Fulfillments of this order' })).getByRole('link', { name: 'ful_1' }).getAttribute('href')).toBe('/fulfillments/ful_1');
    expect(screen.getByRole('link', { name: 'Linen shirt' }).getAttribute('href')).toBe('/catalog/products/p1');
    expect(screen.getByText('Net paid')).toBeTruthy();
    expect(within(screen.getByRole('region', { name: 'Order' })).getByText('Paid')).toBeTruthy();
  });

  it('a missing order (or another store\'s) offers the way back to the list', async () => {
    const { backend } = await at('/orders/nope');
    backend.on('GET /stores/s1/orders/nope', fail(404, 'NOT_FOUND', 'Order not found'));
    expect(await screen.findByRole('heading', { name: 'Order not found' }, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Back to orders' }).getAttribute('href')).toBe('/orders');
  });

  it('a missing summary is shown as unavailable totals, not as a failed page', async () => {
    const { backend } = await at('/orders/ord_1');
    backend.on('GET /stores/s1/orders/ord_1', ok({ ...DETAIL, totals: null }));
    expect(await screen.findByText('Totals unavailable.', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByRole('table', { name: 'Order lines (current version)' })).toBeTruthy();
  });
});

describe('cancel uncollected (backend E08-T15)', () => {
  const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);
  const CANCEL = 'POST /stores/s1/orders/ord_1/cancel-uncollected';
  const CANCELED = { ...DETAIL, status: 'canceled', canceledAt: '2026-11-20T08:00:00Z' };

  async function order(detail = DETAIL, options) {
    const view = await at('/orders/ord_1', options);
    view.backend.on('GET /stores/s1/orders/ord_1', ok(detail));
    expect(await screen.findByRole('heading', { level: 1, name: 'Order #1042' }, { timeout: 5000 })).toBeTruthy();
    return view;
  }

  async function openDialog() {
    fireEvent.click(screen.getByRole('button', { name: 'Cancel uncollected order' }));
    return screen.findByRole('dialog', { name: 'Cancel this uncollected order?' });
  }

  it('is offered only with order.manage, on a pending order with nothing shipped', async () => {
    await order(DETAIL, { me: only('order.read', 'order.manage') });
    expect(screen.getByRole('button', { name: 'Cancel uncollected order' })).toBeTruthy();
    cleanup();
    await order(DETAIL, { me: only('order.read') });
    expect(screen.queryByRole('button', { name: 'Cancel uncollected order' })).toBeNull();
    cleanup();
    await order({ ...DETAIL, fulfillments: [{ ...DETAIL.fulfillments[0], shippedAt: '2026-11-19T13:00:00Z' }] }, { me: only('order.read', 'order.manage') });
    expect(screen.queryByRole('button', { name: 'Cancel uncollected order' })).toBeNull();
    cleanup();
    await order({ ...DETAIL, status: 'completed' }, { me: only('order.read', 'order.manage') });
    expect(screen.queryByRole('button', { name: 'Cancel uncollected order' })).toBeNull();
  });

  it('cancels with the trimmed reason and shows the answer without reading the order again', async () => {
    const { backend } = await order();
    const dialog = await openDialog();
    expect(within(dialog).getByText(/releases the reserved stock, and cancels the payment request/)).toBeTruthy();
    expect(await axeViolations(dialog)).toEqual([]);
    backend.on(CANCEL, ok(CANCELED));
    fireEvent.change(within(dialog).getByRole('textbox', { name: /Reason/ }), { target: { value: '  Buyer never came  ' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel order' }));
    expect(await toast('Order canceled')).toBeTruthy();
    expect(backend.last(CANCEL).body).toEqual({ reason: 'Buyer never came' });
    expect(screen.queryByRole('dialog')).toBeNull();
    const card = screen.getByRole('region', { name: 'Order' });
    expect(within(card).getByText('Canceled', { selector: '.badge, .badge *' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Cancel uncollected order' })).toBeNull();
    // The answer is the detail: no second (audited) read of it.
    expect(gets(backend, 'GET /stores/s1/orders/ord_1')).toHaveLength(1);
  });

  it('sends no body without a reason; a reason over 500 characters is refused before sending', async () => {
    const { backend } = await order();
    const dialog = await openDialog();
    const reason = within(dialog).getByRole('textbox', { name: /Reason/ });
    fireEvent.change(reason, { target: { value: 'x'.repeat(501) } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel order' }));
    expect(await within(dialog).findByText('Use at most 500 characters.')).toBeTruthy();
    expect(gets(backend, CANCEL)).toEqual([]);
    backend.on(CANCEL, ok(CANCELED));
    fireEvent.change(reason, { target: { value: '   ' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel order' }));
    expect(await toast('Order canceled')).toBeTruthy();
    expect(backend.last(CANCEL).body).toBeUndefined();
  });

  it('a 409 closes with the backend’s reason and reads the order again', async () => {
    const { backend } = await order();
    const dialog = await openDialog();
    backend.on(CANCEL, fail(409, 'CONFLICT', "The order's payment is no longer uncollected"));
    backend.on('GET /stores/s1/orders/ord_1', ok({ ...DETAIL, paymentStatus: 'paid' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel order' }));
    expect(await toast("The order's payment is no longer uncollected The order has been refreshed.")).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(gets(backend, 'GET /stores/s1/orders/ord_1')).toHaveLength(2));
  });

  it('after no answer the reason is locked and only the same request is sent again', async () => {
    const { backend } = await order();
    const dialog = await openDialog();
    backend.on(CANCEL, fail(503, 'UNAVAILABLE', 'Down'), ok(CANCELED));
    const reason = within(dialog).getByRole('textbox', { name: /Reason/ });
    fireEvent.change(reason, { target: { value: 'Buyer never came' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel order' }));
    expect(await within(dialog).findByText('No answer from the server.')).toBeTruthy();
    expect(reason.readOnly).toBe(true);
    fireEvent.change(reason, { target: { value: 'Something else' } }); // ignored by a read-only field in a browser; the sent body is kept regardless
    fireEvent.click(within(dialog).getByRole('button', { name: 'Send again' }));
    expect(await toast('Order canceled')).toBeTruthy();
    const [first, second] = gets(backend, CANCEL);
    expect(first.body).toEqual({ reason: 'Buyer never came' });
    expect(second.body).toEqual(first.body);
  });

  it('a 403 names order.manage and a 400 shows at the reason field; the dialog stays open', async () => {
    const { backend } = await order();
    const dialog = await openDialog();
    backend.on(CANCEL, fail(403, 'FORBIDDEN', 'Missing permission'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel order' }));
    expect(await within(dialog).findByText('order.manage')).toBeTruthy();
    backend.on(CANCEL, fail(400, 'VALIDATION_ERROR', 'reason: size must be between 0 and 500'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel order' }));
    expect(await within(dialog).findByText('size must be between 0 and 500')).toBeTruthy();
    expect(within(dialog).queryByText('order.manage')).toBeNull();
    expect(within(dialog).getByRole('button', { name: 'Cancel order' })).toBeTruthy();
  });
});

describe('change history', () => {
  it('lists every change newest first with its actors, reasons and actions', async () => {
    const { backend } = await at('/orders/ord_1/changes');
    backend.on('GET /stores/s1/orders/ord_1/changes', ok(CHANGES));
    backend.fallback('GET /stores/s1/orders/ord_1', ok(DETAIL));
    const latest = await screen.findByRole('region', { name: 'Version 2: return' }, { timeout: 5000 });
    const first = screen.getByRole('region', { name: 'Version 1: edit' });
    expect(latest.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(latest).getByText('Declined', { selector: '.badge' })).toBeTruthy();
    expect(within(latest).getByText('Outside the return window')).toBeTruthy();
    expect(within(latest).getByText('No actions recorded.')).toBeTruthy();
    expect(within(first).getByText('staff_2')).toBeTruthy(); // confirmed by
    expect(within(first).getByText('Asked by phone')).toBeTruthy();
    const action = within(first).getByRole('table', { name: 'Actions in version 1' });
    expect(within(action).getByText('ITEM ADD')).toBeTruthy();
    expect(within(action).getByText('oi1')).toBeTruthy();

    const tabs = screen.getByRole('navigation', { name: 'Order sections' });
    expect(within(tabs).getByRole('link', { name: 'Change history' }).getAttribute('aria-current')).toBe('page');
    expect(within(tabs).getByRole('link', { name: 'Summary' }).getAttribute('href')).toBe('/orders/ord_1');
    expect(await axeViolations(screen.getByRole('main'))).toEqual([]);
  });

  it('an order without changes says so', async () => {
    const { backend } = await at('/orders/ord_1/changes');
    backend.on('GET /stores/s1/orders/ord_1/changes', ok({ ...CHANGES, changes: [] }));
    backend.fallback('GET /stores/s1/orders/ord_1', ok(DETAIL));
    expect(await screen.findByRole('heading', { name: 'No changes yet' }, { timeout: 5000 })).toBeTruthy();
  });
});
