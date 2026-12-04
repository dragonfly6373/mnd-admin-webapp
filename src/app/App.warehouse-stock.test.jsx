// Warehouse stock screen (TASK-056, backend E12-T02-A, ADR-102) through the real app: location scope, levels per location,
// the adjustment form with its Idempotency-Key rules, and the conflict branches.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, meResponse, ok, paged, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const LOCATIONS = [{ id: 'loc1', name: 'Stall pantry', restricted: true }, { id: 'loc2', name: 'Back store', restricted: true }];
const LEVEL = { id: 'lv1', inventoryItemId: 'it1', sku: 'CUP-1', title: 'Cup', locationId: 'loc1', stockedQuantity: 10, reservedQuantity: 2, incomingQuantity: 3, availableQuantity: 8, overcommitted: false };
const OVER = { id: 'lv2', inventoryItemId: 'it2', sku: 'PLATE-1', title: 'Plate', locationId: 'loc1', stockedQuantity: 1, reservedQuantity: 4, incomingQuantity: 0, availableQuantity: 0, overcommitted: true };
const LEVELS = 'GET /stores/s1/inventory-levels';
const ADJUST = 'POST /stores/s1/inventory-items/it1/levels/loc1/adjustments';

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const only = (...permissions) => meResponse({ stores: [{ storeId: 's1', permissions }] });

async function at(path = '/warehouse/stock', { me = meResponse(), locations = ok(LOCATIONS) } = {}) {
  const view = renderApp({ path, me });
  view.backend.on('POST /auth/login', sessionLogin());
  view.backend.fallback('GET /stores/s1/warehouse/locations', locations);
  await pasteIdToken();
  return view;
}
const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);
const q = (backend) => new URL(backend.last(LEVELS).url, 'http://x').searchParams;

async function openAdjust(backend) {
  backend.fallback(LEVELS, paged([LEVEL, OVER]));
  fireEvent.click(await screen.findByRole('button', { name: 'Actions for stock of CUP-1' }, { timeout: 5000 }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Adjust stock' }));
  const dialog = await screen.findByRole('dialog', { name: 'Adjust stock' });
  fireEvent.click(within(dialog).getByRole('radio', { name: 'Remove stock' }));
  fireEvent.change(within(dialog).getByRole('textbox', { name: /^Amount/ }), { target: { value: '3' } });
  fireEvent.change(within(dialog).getByRole('combobox', { name: /^Reason/ }), { target: { value: 'damaged' } });
  return dialog;
}
const saved = { adjustment: { id: 'a1' }, level: { ...LEVEL, stockedQuantity: 7, availableQuantity: 5 } };

describe('warehouse stock: location scope', () => {
  it('asks for a location first, then reads that location only, with every quantity and the over-reserved flag', { timeout: 20000 }, async () => {
    const { backend, container } = await at();
    backend.fallback(LEVELS, paged([LEVEL, OVER]));
    expect(await screen.findByRole('heading', { name: 'Choose a location' }, { timeout: 5000 })).toBeTruthy();
    expect(backend.calls.some((c) => c.key === LEVELS)).toBe(false); // nothing is requested for "all locations"
    fireEvent.change(screen.getByRole('combobox', { name: 'Location' }), { target: { value: 'loc1' } });
    expect(await screen.findByRole('rowheader', { name: /CUP-1/ })).toBeTruthy();
    expect(q(backend).get('locationId')).toBe('loc1');
    const row = screen.getByRole('rowheader', { name: /CUP-1/ }).closest('tr');
    expect(within(row).getAllByRole('cell').map((c) => c.textContent)).toEqual(expect.arrayContaining(['10', '2', '8', '3']));
    expect(screen.getByText('Over-reserved')).toBeTruthy();
    expect(screen.getByText(/1 item is over-reserved here/)).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('uses the only location without asking', { timeout: 20000 }, async () => {
    const { backend } = await at('/warehouse/stock', { locations: ok([LOCATIONS[0]]) });
    backend.fallback(LEVELS, paged([LEVEL]));
    expect(await screen.findByRole('rowheader', { name: /CUP-1/ }, { timeout: 5000 })).toBeTruthy();
    expect(q(backend).get('locationId')).toBe('loc1');
  });

  it('explains 400 locationRequired and a 404 outside the scope instead of a generic error', { timeout: 20000 }, async () => {
    const { backend } = await at('/warehouse/stock?locationId=loc1');
    backend.on(LEVELS, fail(400, 'VALIDATION_ERROR', 'locationId is required', 'locationRequired'));
    expect(await screen.findByText(/limited to certain locations/, {}, { timeout: 5000 })).toBeTruthy();
    cleanup();
    const second = await at('/warehouse/stock?locationId=loc1');
    second.backend.on(LEVELS, fail(404, 'NOT_FOUND', 'Not found'));
    expect(await screen.findByText(/not one you can work at/, {}, { timeout: 5000 })).toBeTruthy();
  });

  it('has empty, error-with-retry and no-permission states', { timeout: 30000 }, async () => {
    await at('/warehouse/stock', { locations: ok([]) });
    expect(await screen.findByText('No location to work at', {}, { timeout: 5000 })).toBeTruthy();
    cleanup();

    const { backend } = await at('/warehouse/stock', { locations: fail(500, 'INTERNAL_ERROR', 'boom') });
    expect(await screen.findByRole('button', { name: /Try again|Retry/ }, { timeout: 8000 })).toBeTruthy();
    backend.fallback('GET /stores/s1/warehouse/locations', ok(LOCATIONS));
    fireEvent.click(screen.getByRole('button', { name: /Try again|Retry/ }));
    expect(await screen.findByRole('combobox', { name: 'Location' })).toBeTruthy();
    cleanup();

    const noRead = await at('/warehouse/stock?locationId=loc1', { me: only('fulfillment.warehouse') });
    expect(await screen.findByText(/Stock levels need another permission/, {}, { timeout: 5000 })).toBeTruthy();
    expect(noRead.backend.calls.some((c) => c.key === LEVELS)).toBe(false);
  });
});

describe('warehouse stock: adjustments', () => {
  it('sends the quantity, reason and stock on screen with a fresh Idempotency-Key for each deliberate adjustment', { timeout: 30000 }, async () => {
    const { backend } = await at('/warehouse/stock?locationId=loc1');
    const dialog = await openAdjust(backend);
    backend.on(ADJUST, ok(saved), ok(saved));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record change' }));
    expect(await toast('Stock adjusted')).toBeTruthy();
    const first = backend.last(ADJUST);
    expect(first.body).toEqual({ quantity: '-3', reason: 'damaged', expectedStockedQuantity: '10' });
    const firstKey = first.headers.get('Idempotency-Key');
    expect(firstKey).toBeTruthy();

    // A second deliberate adjustment is a new intent: another key.
    fireEvent.click(await screen.findByRole('button', { name: 'Actions for stock of CUP-1' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Adjust stock' }));
    const again = await screen.findByRole('dialog', { name: 'Adjust stock' });
    fireEvent.change(within(again).getByRole('textbox', { name: /^Amount/ }), { target: { value: '1' } });
    fireEvent.click(within(again).getByRole('button', { name: 'Record change' }));
    await waitFor(() => expect(backend.calls.filter((c) => c.key === ADJUST)).toHaveLength(2));
    expect(backend.last(ADJUST).headers.get('Idempotency-Key')).not.toBe(firstKey);
  });

  it('after an unknown outcome locks the form and sends the SAME body with the SAME key', { timeout: 30000 }, async () => {
    const { backend } = await at('/warehouse/stock?locationId=loc1');
    const dialog = await openAdjust(backend);
    backend.on(ADJUST, fail(503, 'SERVICE_UNAVAILABLE', 'Try later'), ok(saved));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record change' }));
    expect(await within(dialog).findByText(/No answer from the server/)).toBeTruthy();
    const key = backend.last(ADJUST).headers.get('Idempotency-Key');
    expect(within(dialog).getByRole('textbox', { name: /^Amount/ }).matches(':disabled')).toBe(true);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Send again' }));
    expect(await toast('Stock adjusted')).toBeTruthy();
    const calls = backend.calls.filter((c) => c.key === ADJUST);
    expect(calls).toHaveLength(2);
    expect(calls[1].headers.get('Idempotency-Key')).toBe(key);
    expect(calls[1].body).toEqual(calls[0].body);
  });

  it('a 409 stale count reloads the stock, keeps the form, and the corrected request gets a new key', { timeout: 30000 }, async () => {
    const { backend } = await at('/warehouse/stock?locationId=loc1');
    const dialog = await openAdjust(backend);
    backend.on(ADJUST, fail(409, 'DOMAIN_CONFLICT', 'The stocked quantity changed'), ok(saved));
    backend.on(LEVELS, paged([{ ...LEVEL, stockedQuantity: 8, availableQuantity: 6 }, OVER]));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record change' }));
    expect(await within(dialog).findByText(/The stock changed while you were looking at it/)).toBeTruthy();
    expect(within(dialog).queryByText(/No answer from the server/)).toBeNull();
    const firstKey = backend.last(ADJUST).headers.get('Idempotency-Key');
    await waitFor(() => expect(within(dialog).getByText(/Stock after the change: 5/)).toBeTruthy()); // the reloaded 8, minus 3
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record change' }));
    expect(await toast('Stock adjusted')).toBeTruthy();
    const calls = backend.calls.filter((c) => c.key === ADJUST);
    expect(calls[1].headers.get('Idempotency-Key')).not.toBe(firstKey);
    expect(calls[1].body.expectedStockedQuantity).toBe('8'); // the reloaded stock, not the stale 10
  });

  it('a reused key is explained, and a reader without inventory.manage sees no adjust action', { timeout: 30000 }, async () => {
    const { backend } = await at('/warehouse/stock?locationId=loc1');
    const dialog = await openAdjust(backend);
    backend.on(ADJUST, fail(409, 'DOMAIN_CONFLICT', 'Key reused', 'idempotencyKeyReused'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record change' }));
    expect(await within(dialog).findByText(/already used for another stock change/)).toBeTruthy();
    cleanup();

    const reader = await at('/warehouse/stock?locationId=loc1', { me: only('inventory.read') });
    reader.backend.fallback(LEVELS, paged([LEVEL]));
    fireEvent.click(await screen.findByRole('button', { name: 'Actions for stock of CUP-1' }, { timeout: 5000 }));
    expect(screen.queryByRole('menuitem', { name: 'Adjust stock' })).toBeNull();
    expect(screen.getByRole('menuitem', { name: 'Stock history' })).toBeTruthy();
  });
});
