// Warehouse dispatch (ship, deliver, handoff) and the staff location scope editor (TASK-058, backend E12-T05-A, ADR-102).
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, meResponse, ok, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const LOCATIONS = [{ id: 'loc1', name: 'Stall pantry', restricted: false }, { id: 'loc2', name: 'Back store', restricted: false }];
const fulfillment = (extra = {}) => ({ id: 'ful-1', orderId: 'o-1', storeId: 's1', locationId: 'loc1', providerId: 'SELF_DELIVERY', hasDeliveryAddress: true, shippingOptionId: null, status: 'PACKED', packedAt: '2026-12-04T08:00:00Z', shippedAt: null, deliveredAt: null, canceledAt: null, items: [{ id: 'fi-1', lineItemId: 'li-1', title: 'Cup', sku: 'CUP-1', barcode: '', quantity: 2 }], ...extra });
const view = (version, extra = {}) => ({ fulfillment: fulfillment(extra), picks: [{ itemId: 'fi-1', lineItemId: 'li-1', quantity: 2, pickedQuantity: 2, revision: 1 }], pickComplete: true, version });
const ONE = 'GET /stores/s1/warehouse/fulfillments/ful-1';
const FULFILLMENTS = 'GET /stores/s1/fulfillments';
const page = (rows) => ok({ data: rows, total: rows.length, page: 0, limit: 20 });
const ROLES = 'GET /iam/stores/s1/roles';
const SCOPE = 'GET /stores/s1/warehouse/staff/u-1/locations';
const SAVE = 'PUT /stores/s1/warehouse/staff/u-1/locations';
const ROLE = { id: 'r1', storeId: 's1', code: 'warehouse', name: 'Warehouse', description: '', permissions: ['fulfillment.warehouse'], holderUserIds: ['u-1', 'u-2'] };

beforeEach(() => localStorage.clear());
afterEach(cleanup);
const only = (...permissions) => meResponse({ stores: [{ storeId: 's1', permissions }] });
const T = { timeout: 5000 };

async function at(path, { me = meResponse(), locations = LOCATIONS } = {}) {
  const view = renderApp({ path, me });
  view.backend.on('POST /auth/login', sessionLogin());
  view.backend.fallback('GET /stores/s1/warehouse/locations', ok(locations));
  await pasteIdToken();
  return view;
}
const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);
const confirm = async (title, name) => fireEvent.click(within(await screen.findByRole('dialog', { name: title })).getByRole('button', { name }));
const params = (backend, key) => Object.fromEntries(new URL(backend.last(key).url, 'http://x').searchParams);

describe('dispatch list', () => {
  it('lists own-handling fulfillments of the location by stage, scoped to the location', { timeout: 30000 }, async () => {
    const { backend, container } = await at('/warehouse/dispatch?locationId=loc1');
    backend.fallback(FULFILLMENTS, page([fulfillment()]));
    expect(await screen.findByRole('link', { name: 'o-1' }, T)).toBeTruthy();
    expect(params(backend, FULFILLMENTS)).toMatchObject({ status: 'PACKED', locationId: 'loc1', providerId: 'SELF_DELIVERY', page: '0' });
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.change(screen.getByRole('combobox', { name: 'Stage' }), { target: { value: 'SHIPPED' } });
    await waitFor(() => expect(params(backend, FULFILLMENTS).status).toBe('SHIPPED'));
    expect(screen.getByRole('link', { name: 'o-1' }).getAttribute('href')).toBe('/warehouse/fulfillments/ful-1');
  });

  it('has empty, error-with-retry and locationRequired states', { timeout: 30000 }, async () => {
    const { backend } = await at('/warehouse/dispatch?locationId=loc1');
    backend.on(FULFILLMENTS, fail(500, 'INTERNAL_ERROR', 'boom'), fail(500, 'INTERNAL_ERROR', 'boom'), fail(500, 'INTERNAL_ERROR', 'boom'));
    backend.fallback(FULFILLMENTS, page([]));
    fireEvent.click(await screen.findByRole('button', { name: /Try again|Retry/ }, { timeout: 10000 }));
    expect(await screen.findByText('Nothing here', {}, T)).toBeTruthy();
    cleanup();
    const second = await at('/warehouse/dispatch?locationId=loc1');
    second.backend.on(FULFILLMENTS, fail(400, 'VALIDATION_ERROR', 'locationId is required', 'locationRequired'));
    expect(await screen.findByText(/limited to certain locations/, {}, T)).toBeTruthy();
  });
});

describe('ship, deliver and hand over', () => {
  it('ships a packed fulfillment with the version as If-Match', { timeout: 30000 }, async () => {
    const { backend } = await at('/warehouse/fulfillments/ful-1');
    backend.fallback(ONE, ok(view('PACKED:1:1')));
    backend.on('POST /stores/s1/fulfillments/ful-1/ship', ok(fulfillment({ status: 'SHIPPED' })));
    fireEvent.click(await screen.findByRole('button', { name: 'Mark shipped' }, T));
    await confirm('Mark this fulfillment as shipped?', 'Mark shipped');
    expect(await toast('Fulfillment shipped')).toBeTruthy();
    expect(backend.last('POST /stores/s1/fulfillments/ful-1/ship').headers.get('If-Match')).toBe('W/"PACKED:1:1"');
  });

  it('a packed fulfillment with a delivery address offers Ship and not Hand over', { timeout: 30000 }, async () => {
    const { backend } = await at('/warehouse/fulfillments/ful-1');
    backend.fallback(ONE, ok(view('PACKED:1:1')));
    expect(await screen.findByRole('button', { name: 'Mark shipped' }, T)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Hand over to buyer' })).toBeNull();
  });

  it('hands a pickup over, and delivers a shipped one', { timeout: 30000 }, async () => {
    const { backend } = await at('/warehouse/fulfillments/ful-1');
    backend.on(ONE, ok(view('PACKED:1:1', { hasDeliveryAddress: false })), ok(view('DELIVERED:2:1', { status: 'DELIVERED' })));
    backend.fallback(ONE, ok(view('SHIPPED:3:1', { status: 'SHIPPED' })));
    backend.on('POST /stores/s1/fulfillments/ful-1/handoff', ok(fulfillment({ status: 'DELIVERED' })));
    fireEvent.click(await screen.findByRole('button', { name: 'Hand over to buyer' }, T));
    expect(screen.queryByRole('button', { name: 'Mark shipped' })).toBeNull(); // no delivery address: Hand over only
    await confirm('Hand this order over to the buyer?', 'Hand over to buyer');
    expect(await toast('Handed over to the buyer')).toBeTruthy();
    expect(backend.last('POST /stores/s1/fulfillments/ful-1/handoff').headers.get('If-Match')).toBe('W/"PACKED:1:1"');
    cleanup();

    const shipped = await at('/warehouse/fulfillments/ful-1');
    shipped.backend.fallback(ONE, ok(view('SHIPPED:3:1', { status: 'SHIPPED' })));
    shipped.backend.on('POST /stores/s1/fulfillments/ful-1/deliver', ok(fulfillment({ status: 'DELIVERED' })));
    fireEvent.click(await screen.findByRole('button', { name: 'Mark delivered' }, T));
    await confirm('Mark this fulfillment as delivered?', 'Mark delivered');
    expect(await toast('Fulfillment delivered')).toBeTruthy();
    expect(shipped.backend.last('POST /stores/s1/fulfillments/ful-1/deliver').headers.get('If-Match')).toBe('W/"SHIPPED:3:1"');
  });

  it('a stale version closes the dialog and shows the newer state; nothing is sent again', { timeout: 30000 }, async () => {
    const { backend } = await at('/warehouse/fulfillments/ful-1');
    backend.on(ONE, ok(view('PACKED:1:1')), ok(view('SHIPPED:9:1', { status: 'SHIPPED' })));
    backend.fallback(ONE, ok(view('SHIPPED:9:1', { status: 'SHIPPED' })));
    backend.on('POST /stores/s1/fulfillments/ful-1/ship', fail(409, 'DOMAIN_CONFLICT', 'stale', 'staleFulfillmentVersion'));
    fireEvent.click(await screen.findByRole('button', { name: 'Mark shipped' }, T));
    await confirm('Mark this fulfillment as shipped?', 'Mark shipped');
    expect(await toast(/Someone else changed this fulfillment/)).toBeTruthy();
    expect(await screen.findByRole('button', { name: 'Mark delivered' }, T)).toBeTruthy(); // the newer server state
    expect(backend.calls.filter((c) => c.key === 'POST /stores/s1/fulfillments/ful-1/ship')).toHaveLength(1);
  });

  it('a warehouse-only holder cannot ship a self-delivery fulfillment: the code is named, no button', { timeout: 30000 }, async () => {
    const { backend } = await at('/warehouse/fulfillments/ful-1', { me: only('fulfillment.warehouse') });
    backend.fallback(ONE, ok(view('PACKED:1:1')));
    expect(await screen.findByText(/Mark shipped needs/, {}, T)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Mark shipped' })).toBeNull();
    expect(screen.getAllByText('fulfillment.self_delivery').length).toBeGreaterThan(0);
  });
});

describe('staff location scope', () => {
  async function openEditor(me) {
    const view = await at('/warehouse/staff', { me });
    view.backend.fallback(ROLES, ok([ROLE]));
    view.backend.on(SCOPE, ok({ storeId: 's1', identityId: 'u-1', restricted: false, locationIds: [] }));
    fireEvent.click(await screen.findByRole('button', { name: 'Actions for member u-1' }, T));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Warehouse locations' }));
    return { ...view, drawer: await screen.findByRole('dialog', { name: 'Warehouse locations' }) };
  }

  it('is denied without store.roles.manage and sends no request', { timeout: 20000 }, async () => {
    const { backend } = await at('/warehouse/staff', { me: only('fulfillment.warehouse') });
    expect(await screen.findByRole('heading', { name: "You don't have access to this page" }, T)).toBeTruthy();
    expect(backend.calls.some((c) => c.key === ROLES || c.key === SCOPE)).toBe(false);
  });

  it('limits a member to chosen locations, and lifts the limit with an empty list', { timeout: 30000 }, async () => {
    const { backend, drawer } = await openEditor(meResponse());
    expect(await within(drawer).findByRole('radio', { name: 'All locations (no limit)' }, T)).toBeTruthy();
    expect(within(drawer).getByRole('button', { name: 'Save locations' }).disabled).toBe(true); // nothing changed
    expect(await axeViolations(document.body)).toEqual([]);
    fireEvent.click(within(drawer).getByRole('radio', { name: 'Only the locations I choose' }));
    expect(within(drawer).getByText(/Choose at least one location/)).toBeTruthy();
    expect(within(drawer).getByRole('button', { name: 'Save locations' }).disabled).toBe(true); // [] would lift the limit: never sent by accident
    expect(backend.calls.some((c) => c.key === SAVE)).toBe(false);
    fireEvent.click(within(drawer).getByRole('checkbox', { name: 'Back store' }));
    fireEvent.click(within(drawer).getByRole('checkbox', { name: 'Stall pantry' }));
    backend.on(SAVE, ok({ storeId: 's1', identityId: 'u-1', restricted: true, locationIds: ['loc1', 'loc2'] }));
    fireEvent.click(within(drawer).getByRole('button', { name: 'Save locations' }));
    expect(await toast('Locations saved')).toBeTruthy();
    expect(backend.last(SAVE).body).toEqual({ locationIds: ['loc1', 'loc2'] });
  });

  it('shows a saved limit, sends [] to lift it, and locks after an unknown outcome', { timeout: 30000 }, async () => {
    const view = await at('/warehouse/staff');
    view.backend.fallback(ROLES, ok([ROLE]));
    view.backend.on(SCOPE, ok({ storeId: 's1', identityId: 'u-1', restricted: true, locationIds: ['loc2'] }));
    fireEvent.click(await screen.findByRole('button', { name: 'Actions for member u-1' }, T));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Warehouse locations' }));
    const drawer = await screen.findByRole('dialog', { name: 'Warehouse locations' });
    expect((await within(drawer).findByRole('checkbox', { name: 'Back store' }, T)).checked).toBe(true);
    expect(within(drawer).getByRole('checkbox', { name: 'Stall pantry' }).checked).toBe(false);
    fireEvent.click(within(drawer).getByRole('radio', { name: 'All locations (no limit)' }));
    view.backend.on(SAVE, fail(503, 'SERVICE_UNAVAILABLE', 'later'), ok({ storeId: 's1', identityId: 'u-1', restricted: false, locationIds: [] }));
    fireEvent.click(within(drawer).getByRole('button', { name: 'Save locations' }));
    expect(await within(drawer).findByText(/No answer from the server/)).toBeTruthy();
    expect(within(drawer).getByRole('radio', { name: 'Only the locations I choose' }).matches(':disabled')).toBe(true);
    fireEvent.click(within(drawer).getByRole('button', { name: 'Send again' }));
    expect(await toast('Locations saved')).toBeTruthy();
    const saves = view.backend.calls.filter((c) => c.key === SAVE);
    expect(saves.map((c) => c.body)).toEqual([{ locationIds: [] }, { locationIds: [] }]);
  });

  describe('step-up (store run 57, user decision 2026-12-05)', () => {
    const required = () => fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required');
    const saved = () => ok({ storeId: 's1', identityId: 'u-1', restricted: true, locationIds: ['loc1'] });
    const LATER = '2099-01-01T00:00:00Z';
    async function limitToFirst() {
      const view = await openEditor(meResponse());
      const { drawer } = view;
      fireEvent.click(await within(drawer).findByRole('radio', { name: 'Only the locations I choose' }, T));
      fireEvent.click(within(drawer).getByRole('checkbox', { name: 'Stall pantry' }));
      return view;
    }
    const verify = async (backend, code = '123456') => {
      expect(await screen.findByRole('heading', { name: "Confirm it's you" })).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Use authenticator app' }));
      fireEvent.change(screen.getByLabelText('Verification code'), { target: { value: code } });
      backend.on('POST /auth/step-up/totp', ok({ stepUpToken: 'proof-1', action: 'STORE_SETTINGS_CHANGE', targetRef: 's1', method: 'TOTP', expiresAt: LATER }));
      fireEvent.click(screen.getByRole('button', { name: 'Verify' }));
    };

    it('asks for a proof for the store, sends it in the header and saves', { timeout: 30000 }, async () => {
      const { backend, drawer } = await limitToFirst();
      backend.on(SAVE, required(), saved());
      fireEvent.click(within(drawer).getByRole('button', { name: 'Save locations' }));
      await verify(backend);
      expect(await toast('Locations saved')).toBeTruthy();
      expect(backend.last('POST /auth/step-up/totp').body).toMatchObject({ action: 'STORE_SETTINGS_CHANGE', targetRef: 's1' });
      const saves = backend.calls.filter((c) => c.key === SAVE);
      expect(saves.map((c) => c.headers.get('X-Step-Up-Token'))).toEqual([null, 'proof-1']);
      expect(saves[1].body).toEqual({ locationIds: ['loc1'] });
    });

    it('shows the prompt again, not a generic error, when the store refuses the proof', { timeout: 30000 }, async () => {
      const { backend, drawer } = await limitToFirst();
      backend.on(SAVE, required(), required(), required(), saved());
      fireEvent.click(within(drawer).getByRole('button', { name: 'Save locations' }));
      await verify(backend);
      expect(await within(drawer).findByText(/verification was not accepted, so nothing was saved/)).toBeTruthy();
      expect(within(drawer).queryByText(/store\.roles\.manage/)).toBeNull();
      fireEvent.click(within(drawer).getByRole('button', { name: 'Save locations' }));
      await verify(backend);
      expect(await toast('Locations saved')).toBeTruthy();
      expect(backend.calls.filter((c) => c.key === SAVE)).toHaveLength(4);
    });

    it('saves nothing when verification is cancelled, and keeps the draft', { timeout: 30000 }, async () => {
      const { backend, drawer } = await limitToFirst();
      backend.on(SAVE, required());
      fireEvent.click(within(drawer).getByRole('button', { name: 'Save locations' }));
      expect(await screen.findByRole('heading', { name: "Confirm it's you" })).toBeTruthy();
      fireEvent.click(within(screen.getByRole('dialog', { name: /Confirm/ })).getByRole('button', { name: 'Cancel' }));
      expect(await toast('Not saved')).toBeTruthy();
      expect(backend.calls.filter((c) => c.key === SAVE)).toHaveLength(1);
      expect(within(drawer).getByRole('checkbox', { name: 'Stall pantry' }).checked).toBe(true);
      expect(within(drawer).queryByText(/No answer from the server/)).toBeNull();
    });
  });
});
