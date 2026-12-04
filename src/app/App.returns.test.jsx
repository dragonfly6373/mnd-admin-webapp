// Staff order returns (TASK-038) through the real app: access, the list with its status filter and paging, one return
// with the order link, the inspection form (stored totals as the minimum, cumulative body, the confirmation about the
// refund and restock, server-confirmed result), stale and unknown outcomes, and cancel. Contract: backend note
// 2026-12-04-order-returns-routes (OrderReturnController).
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, meResponse, ok, paged, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const at = '2026-12-01T08:00:00Z';
const ret = (overrides = {}) => ({
  id: 'ret_1', orderId: 'ord_1', displayId: 1042, status: 'requested', refundAmount: 0, requestedAt: at, receivedAt: null,
  items: [
    { id: 'ri1', lineItemId: 'li1', quantity: 3, receivedQuantity: 0, damagedQuantity: 0, reasonId: 'defective' },
    { id: 'ri2', lineItemId: 'li2', quantity: 1, receivedQuantity: 0, damagedQuantity: 0, reasonId: null },
  ],
  ...overrides,
});
const only = (...permissions) => meResponse({ stores: [{ storeId: 's1', permissions }] });
const gets = (backend, key) => backend.calls.filter((c) => c.key === key);
const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);

beforeEach(() => localStorage.clear());
afterEach(cleanup);

async function at_(path, { me = meResponse() } = {}) {
  const view = renderApp({ path, me });
  view.backend.on('POST /auth/login', sessionLogin());
  view.backend.fallback('GET /stores/s1/settings', ok({ storeId: 's1', name: 'Store S1', defaultCurrencyCode: 'VND', supportedCurrencies: [], supportedLocales: [], defaultRegionId: null, defaultSalesChannelId: null, defaultLocationId: null, reservationExpiryMinutes: null, incomplete: false }));
  await pasteIdToken();
  return view;
}

async function detail(data = ret(), options) {
  const view = await at_('/returns/ret_1', options);
  view.backend.fallback('GET /stores/s1/returns/ret_1', ok(data));
  view.backend.fallback('GET /stores/s1/returns/ret_1/shipments', ok([]));
  await screen.findByRole('heading', { level: 1, name: 'Return #1042' }, { timeout: 5000 });
  return view;
}

describe('returns access and list', () => {
  it('needs order.read: without it the screen is denied and left out of the navigation', async () => {
    await at_('/returns', { me: only('fulfillment.warehouse') });
    expect(await screen.findByRole('heading', { name: "You don't have access to this page" }, { timeout: 5000 })).toBeTruthy();
    expect(within(screen.getByRole('navigation', { name: 'Main' })).queryByRole('link', { name: 'Returns' })).toBeNull();
  });

  it('lists newest first with the status filter in the request and the URL, and pages', async () => {
    const { backend, router } = await at_('/returns', { me: only('order.read') });
    backend.fallback('GET /stores/s1/returns', paged([ret()], 45));
    const link = await screen.findByRole('link', { name: 'ret_1' }, { timeout: 5000 });
    expect(link.getAttribute('href')).toBe('/returns/ret_1');
    expect(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name: 'Returns' })).toBeTruthy();
    expect(backend.last('GET /stores/s1/returns').url).toBe('/api/stores/s1/returns?page=0&limit=20');
    fireEvent.change(screen.getByRole('combobox', { name: 'Status' }), { target: { value: 'partially_received' } });
    await waitFor(() => expect(backend.last('GET /stores/s1/returns').url).toBe('/api/stores/s1/returns?status=partially_received&page=0&limit=20'));
    expect(router.state.location.search).toContain('status=partially_received');
    fireEvent.click(await screen.findByRole('button', { name: /Next/ }));
    await waitFor(() => expect(backend.last('GET /stores/s1/returns').url).toContain('page=1'));
  });
});

describe('return detail and inspection', () => {
  it('shows the return with the order link; a reader without order.manage sees no form', async () => {
    await detail(ret(), { me: only('order.read') });
    expect(within(screen.getByRole('region', { name: 'Return' })).getByRole('link', { name: '#1042' }).getAttribute('href')).toBe('/orders/ord_1');
    expect(screen.queryByRole('form', { name: 'Inspect return' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cancel return' })).toBeNull();
    expect(screen.getByText('Inspecting and canceling need another permission.').closest('.alert').textContent).toContain('order.manage');
  });

  it('checks the totals against the stored ones, confirms the consequence, and shows only the server’s answer', async () => {
    const { backend } = await detail(ret({ status: 'partially_received', items: [{ id: 'ri1', lineItemId: 'li1', quantity: 3, receivedQuantity: 1, damagedQuantity: 0, reasonId: null }, { id: 'ri2', lineItemId: 'li2', quantity: 1, receivedQuantity: 0, damagedQuantity: 0, reasonId: null }] }));
    expect(screen.queryByRole('button', { name: 'Cancel return' })).toBeNull(); // something was inspected
    const form = screen.getByRole('form', { name: 'Inspect return' });
    expect(within(form).getAllByRole('textbox', { name: 'Received' })[0].value).toBe('1'); // the stored value
    fireEvent.change(within(form).getAllByRole('textbox', { name: 'Received' })[0], { target: { value: '0' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Review inspection' }));
    expect(await within(form).findByText('At least 1: already recorded.')).toBeTruthy();
    expect(gets(backend, 'POST /stores/s1/returns/ret_1/inspect')).toEqual([]);
    expect(await axeViolations(form)).toEqual([]);

    fireEvent.change(within(form).getAllByRole('textbox', { name: 'Received' })[0], { target: { value: '3' } });
    fireEvent.change(within(form).getAllByRole('textbox', { name: 'Damaged' })[0], { target: { value: '1' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Review inspection' }));
    const dialog = await screen.findByRole('dialog', { name: 'Record this inspection?' });
    expect(within(dialog).getByText(/refund goes to the original payment method/)).toBeTruthy();
    expect(within(dialog).getByText(/restocked only for those undamaged units/)).toBeTruthy();
    expect(within(dialog).getByText(/1 newly accepted undamaged unit will be refunded/)).toBeTruthy();
    expect(gets(backend, 'POST /stores/s1/returns/ret_1/inspect')).toEqual([]); // nothing before the confirmation

    backend.on('POST /stores/s1/returns/ret_1/inspect', ok(ret({ status: 'partially_received', refundAmount: 1200000, items: [{ id: 'ri1', lineItemId: 'li1', quantity: 3, receivedQuantity: 3, damagedQuantity: 1, reasonId: null }, { id: 'ri2', lineItemId: 'li2', quantity: 1, receivedQuantity: 0, damagedQuantity: 0, reasonId: null }] })));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record inspection' }));
    expect(await toast('Inspection recorded')).toBeTruthy();
    expect(backend.last('POST /stores/s1/returns/ret_1/inspect').body).toEqual({
      lines: [{ returnItemId: 'ri1', receivedQuantity: 3, damagedQuantity: 1 }, { returnItemId: 'ri2', receivedQuantity: 0, damagedQuantity: 0 }],
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(within(screen.getByRole('region', { name: 'Return' })).getByText(/1\.200\.000/)).toBeTruthy();
    // The form is rebuilt from the answer: the stored totals are now the minimum.
    expect(within(screen.getByRole('form', { name: 'Inspect return' })).getAllByRole('textbox', { name: 'Received' })[0].value).toBe('3');
  });

  it('a 409 shows our wording for its reason code, closes the confirmation and reloads the return', async () => {
    const { backend } = await detail();
    const form = screen.getByRole('form', { name: 'Inspect return' });
    fireEvent.change(within(form).getAllByRole('textbox', { name: 'Received' })[0], { target: { value: '1' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Review inspection' }));
    const dialog = await screen.findByRole('dialog', { name: 'Record this inspection?' });
    backend.on('POST /stores/s1/returns/ret_1/inspect', fail(409, 'DOMAIN_CONFLICT', 'The order’s payment cannot be refunded automatically', 'returnNotRefundableAutomatically'));
    backend.on('GET /stores/s1/returns/ret_1', ok(ret({ status: 'canceled' })));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record inspection' }));
    expect(await toast("The refund cannot be made automatically (the order was paid with several payments, or its credit has no customer). Nothing was recorded; refund it outside this screen. The return has been refreshed.")).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('form', { name: 'Inspect return' })).toBeNull()); // canceled: nothing to inspect
    expect(gets(backend, 'GET /stores/s1/returns/ret_1')).toHaveLength(2);
  });

  it('no answer keeps the confirmation open and sends the same totals again', async () => {
    const { backend } = await detail();
    const form = screen.getByRole('form', { name: 'Inspect return' });
    fireEvent.change(within(form).getAllByRole('textbox', { name: 'Received' })[1], { target: { value: '1' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Review inspection' }));
    const dialog = await screen.findByRole('dialog', { name: 'Record this inspection?' });
    backend.on('POST /stores/s1/returns/ret_1/inspect', fail(503, 'UNAVAILABLE', 'Down'), ok(ret({ status: 'partially_received', items: [{ id: 'ri1', lineItemId: 'li1', quantity: 3, receivedQuantity: 0, damagedQuantity: 0, reasonId: null }, { id: 'ri2', lineItemId: 'li2', quantity: 1, receivedQuantity: 1, damagedQuantity: 0, reasonId: null }] })));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record inspection' }));
    expect(await within(dialog).findByText('No answer from the server.')).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Send again' }));
    expect(await toast('Inspection recorded')).toBeTruthy();
    const [first, second] = gets(backend, 'POST /stores/s1/returns/ret_1/inspect');
    expect(second.body).toEqual(first.body);
  });
});

describe('cancel a return', () => {
  it('is offered only while nothing was inspected, confirms, and shows the canceled return', async () => {
    const { backend } = await detail();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel return' }));
    const dialog = await screen.findByRole('dialog', { name: 'Cancel this return?' });
    expect(within(dialog).getByText(/nothing is refunded or restocked/)).toBeTruthy();
    backend.on('POST /stores/s1/returns/ret_1/cancel', ok(ret({ status: 'canceled' })));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel return' }));
    expect(await toast('Return canceled')).toBeTruthy();
    expect(gets(backend, 'POST /stores/s1/returns/ret_1/cancel')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Cancel return' })).toBeNull();
    expect(screen.queryByRole('form', { name: 'Inspect return' })).toBeNull();
  });

  it('a missing return is reported with the way back', async () => {
    const { backend } = await at_('/returns/nope');
    backend.on('GET /stores/s1/returns/nope', fail(404, 'NOT_FOUND', 'Return not found'));
    expect(await screen.findByRole('heading', { name: 'Return not found' }, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Back to returns' }).getAttribute('href')).toBe('/returns');
  });
});

describe('return shipments (TASK-041)', () => {
  const shipment = (overrides = {}) => ({ id: 'sh1', returnId: 'ret_1', method: 'SELF_SHIP', carrierName: 'Viettel', trackingCode: 'VT123', shippedAt: at, note: 'Box taped', recordedAt: at, ...overrides });
  const shipments = () => screen.getByRole('region', { name: 'Shipments' });
  const form = () => within(shipments()).getByRole('form', { name: 'Record return shipment' });
  const POST = 'POST /stores/s1/returns/ret_1/shipments';
  const LIST = 'GET /stores/s1/returns/ret_1/shipments';

  it('lists the shipments; a reader with order.read only sees them and the missing code, with no form', async () => {
    const view = await at_('/returns/ret_1', { me: only('order.read') });
    view.backend.fallback('GET /stores/s1/returns/ret_1', ok(ret()));
    view.backend.fallback(LIST, ok([shipment()]));
    await screen.findByRole('heading', { level: 1, name: 'Return #1042' }, { timeout: 5000 });
    expect(await within(shipments()).findByText('VT123')).toBeTruthy();
    expect(within(shipments()).getByText('Buyer ships it themselves')).toBeTruthy();
    expect(within(shipments()).queryByRole('form', { name: 'Record return shipment' })).toBeNull();
    expect(within(shipments()).getByText('Recording a shipment needs another permission.').closest('.alert').textContent).toContain('order.manage');
  });

  it('says so when none is recorded, and records one with trimmed fields (server-confirmed list)', async () => {
    const { backend } = await detail();
    expect(await within(shipments()).findByText('No shipment recorded yet')).toBeTruthy();
    expect(await axeViolations(shipments())).toEqual([]);
    fireEvent.change(within(form()).getByRole('combobox', { name: 'Method' }), { target: { value: 'SELF_SHIP' } });
    fireEvent.change(within(form()).getByRole('textbox', { name: /Tracking code/ }), { target: { value: ' VT123 ' } });
    fireEvent.change(within(form()).getByRole('textbox', { name: /Carrier/ }), { target: { value: 'Viettel' } });
    backend.on(POST, ok(shipment()));
    backend.on(LIST, ok([shipment()]));
    fireEvent.click(within(form()).getByRole('button', { name: 'Record shipment' }));
    expect(await toast('Shipment recorded')).toBeTruthy();
    expect(backend.last(POST).body).toEqual({ method: 'SELF_SHIP', carrierName: 'Viettel', trackingCode: 'VT123' });
    expect(await within(shipments()).findByText('VT123')).toBeTruthy();
    expect((within(form()).getByRole('textbox', { name: /Tracking code/ })).value).toBe(''); // the form starts again
  });

  it('refuses a bad value before any request', async () => {
    const { backend } = await detail();
    await within(shipments()).findByText('No shipment recorded yet');
    fireEvent.change(within(form()).getByRole('textbox', { name: /Tracking code/ }), { target: { value: 'x'.repeat(101) } });
    fireEvent.click(within(form()).getByRole('button', { name: 'Record shipment' }));
    expect(await within(form()).findByText('At most 100 characters.')).toBeTruthy();
    expect(gets(backend, POST)).toEqual([]);
  });

  it('a replay with a known tracking code says it was already recorded', async () => {
    const view = await at_('/returns/ret_1');
    view.backend.fallback('GET /stores/s1/returns/ret_1', ok(ret()));
    view.backend.fallback(LIST, ok([shipment()]));
    await screen.findByRole('heading', { level: 1, name: 'Return #1042' }, { timeout: 5000 });
    await within(shipments()).findByText('VT123');
    view.backend.on(POST, ok(shipment())); // the backend returns the first shipment
    fireEvent.change(within(form()).getByRole('textbox', { name: /Tracking code/ }), { target: { value: 'VT123' } });
    fireEvent.click(within(form()).getByRole('button', { name: 'Record shipment' }));
    expect(await toast('Already recorded')).toBeTruthy();
  });

  it('a canceled or fully received return offers no form and says why', async () => {
    await detail(ret({ status: 'canceled' }));
    expect(await within(shipments()).findByText('This return was canceled, so no shipment can be recorded.')).toBeTruthy();
    expect(within(shipments()).queryByRole('form', { name: 'Record return shipment' })).toBeNull();
    cleanup();
    await detail(ret({ status: 'received' }));
    expect(await within(shipments()).findByText('This return was fully received, so no shipment can be recorded.')).toBeTruthy();
  });

  it('409 returnNotShippable explains itself, reloads the return and removes the form', async () => {
    const { backend } = await detail();
    await within(shipments()).findByText('No shipment recorded yet');
    backend.on(POST, fail(409, 'DOMAIN_CONFLICT', 'The return is already canceled', 'returnNotShippable'));
    backend.on('GET /stores/s1/returns/ret_1', ok(ret({ status: 'canceled' })));
    fireEvent.click(within(form()).getByRole('button', { name: 'Record shipment' }));
    expect(await toast(`This return is already canceled or fully received, so no shipment can be recorded for it. The return has been refreshed.`)).toBeTruthy();
    await waitFor(() => expect(within(shipments()).queryByRole('form', { name: 'Record return shipment' })).toBeNull());
  });

  it('404 says the return is gone from this store', async () => {
    const { backend } = await detail();
    await within(shipments()).findByText('No shipment recorded yet');
    backend.on(POST, fail(404, 'NOT_FOUND', 'Return not found'));
    fireEvent.click(within(form()).getByRole('button', { name: 'Record shipment' }));
    expect(await toast('This return is no longer in this store. The list has been refreshed.')).toBeTruthy();
  });

  it('no answer with a tracking code sends the same body again; without one it asks to reload the list first', async () => {
    const { backend } = await detail();
    await within(shipments()).findByText('No shipment recorded yet');
    fireEvent.change(within(form()).getByRole('textbox', { name: /Tracking code/ }), { target: { value: 'T9' } });
    backend.on(POST, fail(503, 'UNAVAILABLE', 'Down'), ok(shipment({ trackingCode: 'T9' })));
    fireEvent.click(within(form()).getByRole('button', { name: 'Record shipment' }));
    expect(await within(shipments()).findByText('No answer from the server.')).toBeTruthy();
    expect(within(form()).getByRole('textbox', { name: /Tracking code/ }).matches(':disabled')).toBe(true);
    fireEvent.click(within(form()).getByRole('button', { name: 'Send again' }));
    expect(await toast('Shipment recorded')).toBeTruthy();
    const [first, second] = gets(backend, POST);
    expect(second.body).toEqual(first.body);

    backend.on(POST, fail(503, 'UNAVAILABLE', 'Down'));
    fireEvent.click(within(form()).getByRole('button', { name: 'Record shipment' }));
    expect(await within(shipments()).findByText(/could add it twice/)).toBeTruthy();
    const before = gets(backend, LIST).length;
    fireEvent.click(within(form()).getByRole('button', { name: 'Reload the list' }));
    await waitFor(() => expect(gets(backend, LIST).length).toBeGreaterThan(before));
    expect(await within(form()).findByRole('button', { name: 'Record shipment' })).toBeTruthy();
    expect(gets(backend, POST)).toHaveLength(3); // the reload did not send again
  });
});
