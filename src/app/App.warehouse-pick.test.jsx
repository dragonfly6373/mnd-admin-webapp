// Warehouse pick list, pick progress and packing (TASK-057, backend E12-T03-A, ADR-102) through the real app.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, meResponse, ok, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const LOCATIONS = [{ id: 'loc1', name: 'Stall pantry', restricted: true }];
const fulfillment = (extra = {}) => ({ id: 'ful-1', orderId: 'o-1', storeId: 's1', locationId: 'loc1', providerId: 'SELF_DELIVERY', shippingOptionId: null, status: 'PLANNED', packedAt: null, shippedAt: null, deliveredAt: null, canceledAt: null, items: [{ id: 'fi-1', lineItemId: 'li-1', title: 'Cup', sku: 'CUP-1', barcode: '', quantity: 2 }, { id: 'fi-2', lineItemId: 'li-2', title: 'Plate', sku: 'PLATE-1', barcode: '', quantity: 1 }], ...extra });
const view = (version, picked = [0, 0], extra = {}) => ({
  fulfillment: fulfillment(extra),
  picks: [{ itemId: 'fi-1', lineItemId: 'li-1', quantity: 2, pickedQuantity: picked[0], revision: picked[0] }, { itemId: 'fi-2', lineItemId: 'li-2', quantity: 1, pickedQuantity: picked[1], revision: picked[1] }],
  pickComplete: picked[0] === 2 && picked[1] === 1,
  version,
});
const PAGE = (rows) => ok({ data: rows, total: rows.length, page: 0, limit: 20, version: 'list-1' });
const LIST = 'GET /stores/s1/warehouse/pick-list';
const ONE = 'GET /stores/s1/warehouse/fulfillments/ful-1';
const PICK = 'PUT /stores/s1/warehouse/fulfillments/ful-1/items/fi-1/pick';
const PACK = 'POST /stores/s1/fulfillments/ful-1/pack';

beforeEach(() => localStorage.clear());
afterEach(cleanup);
const only = (...permissions) => meResponse({ stores: [{ storeId: 's1', permissions }] });

async function at(path, { me = meResponse() } = {}) {
  const view = renderApp({ path, me });
  view.backend.on('POST /auth/login', sessionLogin());
  view.backend.fallback('GET /stores/s1/warehouse/locations', ok(LOCATIONS));
  await pasteIdToken();
  return view;
}
const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);
const T = { timeout: 5000 };

describe('pick list', () => {
  it('lists the planned fulfillments of the location with their progress, and opens one', { timeout: 20000 }, async () => {
    const { backend, container } = await at('/warehouse/picking');
    backend.fallback(LIST, PAGE([view('PLANNED:0:0'), view('PLANNED:0:2', [2, 1], { id: 'ful-2', orderId: 'o-2' }), view('PLANNED:0:1', [1, 0], { id: 'ful-3', orderId: 'o-3', providerId: 'GHN' })]));
    expect(await screen.findByRole('link', { name: 'o-1' }, T)).toBeTruthy(); // the only location is used without asking
    const asked = new URL(backend.last(LIST).url, 'http://x').searchParams;
    expect([asked.get('locationId'), asked.get('page'), asked.get('limit')]).toEqual(['loc1', '0', '20']);
    expect(screen.getByText('Not started')).toBeTruthy();
    expect(screen.getByText('Ready to pack')).toBeTruthy();
    expect(screen.getByText('In progress (0 of 2 done)')).toBeTruthy(); // the carrier one: partly picked
    expect(screen.getByText(/Carrier: GHN/)).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
    expect(screen.getByRole('link', { name: 'o-1' }).getAttribute('href')).toBe('/warehouse/fulfillments/ful-1');
  });

  it('has empty, error-with-retry and scope states', { timeout: 30000 }, async () => {
    const { backend } = await at('/warehouse/picking?locationId=loc1');
    backend.on(LIST, fail(500, 'INTERNAL_ERROR', 'boom'), fail(500, 'INTERNAL_ERROR', 'boom'), fail(500, 'INTERNAL_ERROR', 'boom'));
    backend.fallback(LIST, PAGE([]));
    const retry = await screen.findByRole('button', { name: /Try again|Retry/ }, { timeout: 10000 });
    fireEvent.click(retry);
    expect(await screen.findByText('Nothing to pick', {}, T)).toBeTruthy();
    cleanup();

    const second = await at('/warehouse/picking?locationId=loc1');
    second.backend.on(LIST, fail(400, 'VALIDATION_ERROR', 'locationId is required', 'locationRequired'));
    expect(await screen.findByText(/limited to certain locations/, {}, T)).toBeTruthy();
  });
});

describe('pick progress and packing', () => {
  it('saves an absolute quantity with the quantity on screen and the version as If-Match; "Pick all" fills the planned quantity', { timeout: 30000 }, async () => {
    const { backend } = await at('/warehouse/fulfillments/ful-1');
    backend.fallback(ONE, ok(view('PLANNED:0:0')));
    backend.on(PICK, ok(view('PLANNED:5:1', [1, 0])), ok(view('PLANNED:6:3', [2, 0])));
    const field = await screen.findByRole('textbox', { name: /Picked quantity for CUP-1/ }, T);
    fireEvent.change(field, { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save pick for CUP-1' }));
    await waitFor(() => expect(backend.calls.filter((c) => c.key === PICK)).toHaveLength(1));
    const first = backend.last(PICK);
    expect(first.body).toEqual({ pickedQuantity: '1', expectedPickedQuantity: '0' });
    expect(first.headers.get('If-Match')).toBe('W/"PLANNED:0:0"');
    await waitFor(() => expect(screen.getByRole('textbox', { name: /Picked quantity for CUP-1/ }).value).toBe('1'));
    fireEvent.click(screen.getByRole('button', { name: 'Pick all of CUP-1' }));
    await waitFor(() => expect(backend.calls.filter((c) => c.key === PICK)).toHaveLength(2));
    expect(backend.last(PICK).body).toEqual({ pickedQuantity: '2', expectedPickedQuantity: '1' });
    expect(backend.last(PICK).headers.get('If-Match')).toBe('W/"PLANNED:5:1"'); // the version the first answer gave
  });

  it('refuses more than planned in the form, without a request', { timeout: 20000 }, async () => {
    const { backend } = await at('/warehouse/fulfillments/ful-1');
    backend.fallback(ONE, ok(view('PLANNED:0:0')));
    const field = await screen.findByRole('textbox', { name: /Picked quantity for CUP-1/ }, T);
    fireEvent.change(field, { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save pick for CUP-1' }));
    expect(await screen.findByText(/Pick at most 2/)).toBeTruthy();
    expect(backend.calls.some((c) => c.key === PICK)).toBe(false);
  });

  it('a stale version shows the newer server state and never overwrites it', { timeout: 30000 }, async () => {
    const { backend } = await at('/warehouse/fulfillments/ful-1');
    backend.on(ONE, ok(view('PLANNED:0:0')), ok(view('PLANNED:9:3', [2, 0])));
    backend.fallback(ONE, ok(view('PLANNED:9:3', [2, 0])));
    backend.on(PICK, fail(409, 'DOMAIN_CONFLICT', 'stale', 'staleFulfillmentVersion'));
    const field = await screen.findByRole('textbox', { name: /Picked quantity for CUP-1/ }, T);
    fireEvent.change(field, { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save pick for CUP-1' }));
    expect(await screen.findByText(/Not saved: this fulfillment changed/)).toBeTruthy();
    await waitFor(() => expect(screen.getByRole('textbox', { name: /Picked quantity for CUP-1/ }).value).toBe('2')); // the server's 2, not our 1
    expect(backend.calls.filter((c) => c.key === PICK)).toHaveLength(1);
  });

  it('another station changing the item (stalePickedQuantity) is explained', { timeout: 30000 }, async () => {
    const { backend } = await at('/warehouse/fulfillments/ful-1');
    backend.fallback(ONE, ok(view('PLANNED:0:0')));
    backend.on(PICK, fail(409, 'DOMAIN_CONFLICT', 'x', 'stalePickedQuantity'));
    fireEvent.change(await screen.findByRole('textbox', { name: /Picked quantity for CUP-1/ }, T), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save pick for CUP-1' }));
    expect(await screen.findByText(/another station changed this item/)).toBeTruthy();
  });

  it('packs with the version as If-Match; a pick-incomplete refusal is explained', { timeout: 30000 }, async () => {
    const { backend } = await at('/warehouse/fulfillments/ful-1');
    backend.fallback(ONE, ok(view('PLANNED:0:0')));
    backend.on(PACK, fail(409, 'DOMAIN_CONFLICT', 'must be fully picked', 'pickIncomplete'), ok(fulfillment({ status: 'PACKED' })));
    fireEvent.click(await screen.findByRole('button', { name: 'Mark packed' }, T));
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Mark this fulfillment as packed?' })).getByRole('button', { name: 'Mark packed' }));
    expect(await toast('Not every item is picked yet. Finish picking, then pack.')).toBeTruthy();
    expect(backend.last(PACK).headers.get('If-Match')).toBe('W/"PLANNED:0:0"');
    fireEvent.click(await screen.findByRole('button', { name: 'Mark packed' }));
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Mark this fulfillment as packed?' })).getByRole('button', { name: 'Mark packed' }));
    expect(await toast('Fulfillment packed')).toBeTruthy();
  });

  it('a stale version on pack closes the dialog with the newer-state wording', { timeout: 30000 }, async () => {
    const { backend } = await at('/warehouse/fulfillments/ful-1');
    backend.fallback(ONE, ok(view('PLANNED:0:0')));
    backend.on(PACK, fail(409, 'DOMAIN_CONFLICT', 'stale', 'staleFulfillmentVersion'));
    fireEvent.click(await screen.findByRole('button', { name: 'Mark packed' }, T));
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Mark this fulfillment as packed?' })).getByRole('button', { name: 'Mark packed' }));
    expect(await toast(/Someone else changed this fulfillment/)).toBeTruthy();
  });

  it('a carrier fulfillment offers no pick or action, and a reader without fulfillment.warehouse cannot edit', { timeout: 30000 }, async () => {
    const { backend } = await at('/warehouse/fulfillments/ful-1');
    backend.fallback(ONE, ok(view('PLANNED:0:0', [0, 0], { providerId: 'GHN' })));
    expect(await screen.findByText('A carrier handles this fulfillment.', {}, T)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Mark packed' })).toBeNull();
    expect(screen.queryByRole('textbox', { name: /Picked quantity/ })).toBeNull();
    cleanup();

    const reader = await at('/warehouse/fulfillments/ful-1', { me: only('fulfillment.self_delivery') });
    reader.backend.fallback(ONE, ok(view('PLANNED:0:0')));
    expect(await screen.findByText(/Mark packed needs/, {}, T)).toBeTruthy();
    expect(screen.queryByRole('textbox', { name: /Picked quantity/ })).toBeNull();
    expect(screen.getByRole('rowheader', { name: /Cup/ })).toBeTruthy(); // progress stays readable
  });

  it('shows not available for a 404 (outside the location scope)', { timeout: 20000 }, async () => {
    const { backend } = await at('/warehouse/fulfillments/ful-1');
    backend.fallback(ONE, fail(404, 'NOT_FOUND', 'Not found'));
    expect(await screen.findByText('Fulfillment not available', {}, T)).toBeTruthy();
  });
});
