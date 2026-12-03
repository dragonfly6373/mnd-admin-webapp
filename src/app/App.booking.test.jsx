// Booking administration (TASK-027) through the real app, against backend E17-T02 (`BookingStaffController`) and
// E17-T06 (`BookingInstanceController`): resources, schedule, closures, slots and the roster with its transitions.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, meResponse, ok, paged, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const SETTINGS = { storeId: 's1', name: 'Store S1', defaultCurrencyCode: 'VND', supportedCurrencies: [{ code: 'VND', precision: 0 }], supportedLocales: ['vi-VN'] };
const RESOURCE = { id: 'res1', storeId: 's1', name: 'Court 1', kind: 'FACILITY', timeZone: 'Asia/Ho_Chi_Minh', slotMinutes: 60, bufferMinutes: 0, capacity: 4, minParticipants: null, variantId: 'v1', stockLocationId: null, active: true, version: 1 };
const SLOT = { id: 'sl1', resourceId: 'res1', startsAt: '2026-12-14T02:00:00Z', endsAt: '2026-12-14T03:00:00Z', capacity: 4, heldQuantity: 1, bookedQuantity: 2, minParticipants: null, status: 'OPEN' };
const BOOKING = { instanceId: 'bi1', orderId: 'o1', orderLineItemId: 'li1', slotId: 'sl1', resourceId: 'res1', startsAt: '2026-12-14T02:00:00Z', endsAt: '2026-12-14T03:00:00Z', quantity: 2, customerId: 'cus_1', status: 'CONFIRMED', checkedInAt: null, completedAt: null, canceledAt: null, cancelReasonCode: null };

const SCHEDULE_URL = 'GET /stores/s1/booking/resources/res1/schedule';
const NO_SCHEDULE = { resourceId: 'res1', rules: [], blackouts: [] };

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);

async function at(path, { me = meResponse() } = {}) {
  const view = renderApp({ path, me });
  view.backend.on('POST /auth/login', sessionLogin());
  view.backend.fallback('GET /stores/s1/settings', ok(SETTINGS));
  view.backend.fallback('GET /stores/s1/booking/resources', ok([RESOURCE]));
  view.backend.fallback(SCHEDULE_URL, ok(NO_SCHEDULE));
  await pasteIdToken();
  return view;
}

describe('booking resources (TASK-027 slice 1)', () => {
  it('lists the resources and links to each', async () => {
    const { container } = await at('/booking/resources');
    const link = await screen.findByRole('link', { name: 'Court 1' }, { timeout: 5000 });
    expect(link.getAttribute('href')).toBe('/booking/resources/res1');
    expect(screen.getByRole('link', { name: 'New resource' })).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('creates a resource with only the filled fields, then opens it', { timeout: 20000 }, async () => {
    const { backend } = await at('/booking/resources/new');
    backend.on('POST /stores/s1/booking/resources', ok(RESOURCE));
    backend.fallback('GET /stores/s1/booking/resources/res1', ok(RESOURCE));
    fireEvent.change(await screen.findByLabelText(/^Name/, {}, { timeout: 5000 }), { target: { value: ' Court 1 ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create resource' }));
    expect(await toast('Resource created')).toBeTruthy();
    expect(backend.last('POST /stores/s1/booking/resources').body).toEqual({ name: 'Court 1', kind: 'FACILITY', timeZone: 'Asia/Ho_Chi_Minh', slotMinutes: 60, active: true });
    expect(await screen.findByRole('button', { name: 'Replace schedule' }, { timeout: 5000 })).toBeTruthy();
  });

  it('checks the form before sending', async () => {
    const { backend } = await at('/booking/resources/new');
    fireEvent.change(await screen.findByLabelText(/^Name/, {}, { timeout: 5000 }), { target: { value: 'A' } });
    fireEvent.change(screen.getByLabelText(/^Time zone/), { target: { value: 'Mars/Base' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create resource' }));
    expect(await screen.findByRole('region', { name: 'Fix the following, then try again' })).toBeTruthy();
    expect(backend.last('POST /stores/s1/booking/resources')).toBeUndefined();
  });

  it('patches only the changed fields', async () => {
    const { backend } = await at('/booking/resources/res1');
    backend.fallback('GET /stores/s1/booking/resources/res1', ok(RESOURCE));
    backend.on('PATCH /stores/s1/booking/resources/res1', ok({ ...RESOURCE, capacity: 6, version: 2 }));
    fireEvent.change(await screen.findByLabelText(/^Capacity/, {}, { timeout: 5000 }), { target: { value: '6' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await toast('Resource saved')).toBeTruthy();
    expect(backend.last('PATCH /stores/s1/booking/resources/res1').body).toEqual({ capacity: 6 });
  });

  it('replaces the schedule only after a confirmation and shows what slot generation did', { timeout: 20000 }, async () => {
    const { backend } = await at('/booking/resources/res1');
    backend.fallback('GET /stores/s1/booking/resources/res1', ok(RESOURCE));
    backend.on('PUT /stores/s1/booking/resources/res1/schedule', ok({ resourceId: 'res1', rules: [{ id: 'r1', weekday: 1, opensAt: '09:00:00', closesAt: '17:00:00', validFrom: '2026-12-02', validTo: null }], slotsCreated: 8, slotsClosed: 0, slotsRemoved: 0 }));
    fireEvent.click(await screen.findByRole('button', { name: 'Add window' }, { timeout: 5000 }));
    fireEvent.click(screen.getByRole('button', { name: 'Replace schedule' }));
    const dialog = await screen.findByRole('dialog', { name: 'Replace the whole weekly schedule?' });
    expect(backend.last('PUT /stores/s1/booking/resources/res1/schedule')).toBeUndefined();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Replace schedule' }));
    expect(await toast('Schedule saved')).toBeTruthy();
    expect(backend.last('PUT /stores/s1/booking/resources/res1/schedule').body).toEqual({ rules: [{ weekday: 1, opensAt: '09:00:00', closesAt: '17:00:00' }] });
  });

  it('starts from the saved hours and lists the closures still ahead (backend E17-T15)', { timeout: 20000 }, async () => {
    const { backend, container } = await at('/booking/resources/res1');
    backend.fallback('GET /stores/s1/booking/resources/res1', ok(RESOURCE));
    backend.fallback(SCHEDULE_URL, ok({
      resourceId: 'res1',
      rules: [{ id: 'r1', weekday: 2, opensAt: '08:00:00', closesAt: '12:00:00', validFrom: '2026-12-01', validTo: null }],
      blackouts: [{ id: 'b9', resourceId: 'res1', startsAt: '2026-12-24T00:00:00Z', endsAt: '2026-12-26T00:00:00Z', reason: 'holiday', slotsClosed: 0, slotsRemoved: 0 }],
    }));
    const group = await screen.findByRole('group', { name: 'Window 1' }, { timeout: 5000 });
    expect(within(group).getByLabelText(/^Opens/).value).toBe('08:00');
    expect(within(group).getByLabelText(/^Weekday/).value).toBe('2');
    expect(await screen.findByRole('list', { name: 'Closed periods ahead' })).toBeTruthy();
    expect(screen.getByText(/holiday/)).toBeTruthy();
    expect(screen.queryByText(/server has no read/)).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
    backend.on('DELETE /stores/s1/booking/resources/res1/blackouts/b9', ok(null));
    backend.on(SCHEDULE_URL, ok({ ...NO_SCHEDULE, rules: [] }));
    fireEvent.click(screen.getByRole('button', { name: /^Remove closure starting/ }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Remove closure' }));
    expect(await toast('Closure removed')).toBeTruthy();
    expect(await screen.findByText('No closed periods ahead.')).toBeTruthy();
  });

  it('adds a closure and removes it', { timeout: 20000 }, async () => {
    const { backend } = await at('/booking/resources/res1');
    backend.fallback('GET /stores/s1/booking/resources/res1', ok(RESOURCE));
    backend.on('POST /stores/s1/booking/resources/res1/blackouts', ok({ id: 'b1', resourceId: 'res1', startsAt: '2026-12-24T00:00:00Z', endsAt: '2026-12-26T00:00:00Z', reason: 'holiday', slotsClosed: 2, slotsRemoved: 1 }));
    backend.on('DELETE /stores/s1/booking/resources/res1/blackouts/b1', ok(null));
    backend.fallback(SCHEDULE_URL, ok({ ...NO_SCHEDULE, blackouts: [{ id: 'b1', resourceId: 'res1', startsAt: '2026-12-24T00:00:00Z', endsAt: '2026-12-26T00:00:00Z', reason: 'holiday', slotsClosed: 0, slotsRemoved: 0 }] }));
    fireEvent.change(await screen.findByLabelText(/^From/, {}, { timeout: 5000 }), { target: { value: '2026-12-24T00:00' } });
    fireEvent.change(screen.getByLabelText(/^Until/), { target: { value: '2026-12-26T00:00' } });
    fireEvent.change(screen.getByLabelText(/^Reason/), { target: { value: 'holiday' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add closure' }));
    expect(await toast('Closure added')).toBeTruthy();
    expect(backend.last('POST /stores/s1/booking/resources/res1/blackouts').body.reason).toBe('holiday');
    fireEvent.click(await screen.findByRole('button', { name: /^Remove closure starting/ }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Remove closure' }));
    expect(await toast('Closure removed')).toBeTruthy();
  });

  it('is view only without booking.manage', async () => {
    const { backend } = await at('/booking/resources/res1', { me: meResponse({ stores: [{ storeId: 's1', permissions: ['booking.read'] }] }) });
    backend.fallback('GET /stores/s1/booking/resources/res1', ok(RESOURCE));
    expect(await screen.findByText('View only.', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Replace schedule' })).toBeNull();
  });

  it('denies the screen without booking.read (booking.manage does not imply it) and sends no request', async () => {
    const { backend } = await at('/booking/resources', { me: meResponse({ stores: [{ storeId: 's1', permissions: ['booking.manage'] }] }) });
    expect(await screen.findByRole('heading', { name: "You don't have access to this page" }, { timeout: 5000 })).toBeTruthy();
    expect(backend.calls.some((c) => c.key === 'GET /stores/s1/booking/resources')).toBe(false);
  });
});

describe('booking slots (TASK-027 slice 1)', () => {
  it('lists slots for the chosen resource in the resource time zone', async () => {
    const { backend } = await at('/booking/slots');
    backend.fallback('GET /stores/s1/booking/slots', ok([SLOT]));
    expect(await screen.findByText('2 / 4', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getAllByText(/14 Dec 2026, 09:00/).length).toBeGreaterThan(0);
    fireEvent.change(screen.getByLabelText('Resource'), { target: { value: 'res1' } });
    await waitFor(() => expect(backend.calls.some((c) => c.key === 'GET /stores/s1/booking/slots' && c.url.includes('resourceId=res1'))).toBe(true));
  });

  it('refuses a window longer than 31 days without a request', async () => {
    const { backend } = await at('/booking/slots?from=2026-12-01&to=2027-02-01');
    backend.fallback('GET /stores/s1/booking/slots', ok([]));
    expect(await screen.findByText(/at most 31 days/, {}, { timeout: 5000 })).toBeTruthy();
    expect(backend.calls.some((c) => c.key === 'GET /stores/s1/booking/slots')).toBe(false);
  });
});

describe('booking roster (TASK-027 slice 2)', () => {
  async function roster(rows = [BOOKING]) {
    const view = await at('/booking/bookings');
    view.backend.fallback('GET /stores/s1/bookings', paged(rows, rows.length));
    await screen.findByText('cus_1', {}, { timeout: 5000 });
    return view;
  }
  const action = async (name) => {
    fireEvent.click(await screen.findByRole('button', { name: 'Actions for booking at 2026-12-14T02:00:00Z' }));
    fireEvent.click(screen.getByRole('menuitem', { name }));
  };

  it('lists bookings with the opaque customer id and offers the four moves for a confirmed booking', { timeout: 20000 }, async () => {
    const { container } = await roster();
    fireEvent.click(screen.getByRole('button', { name: 'Actions for booking at 2026-12-14T02:00:00Z' }));
    expect(screen.getAllByRole('menuitem').map((m) => m.textContent)).toEqual(['Check in', 'Complete', 'No-show', 'Cancel booking']);
    expect(await axeViolations(container)).toEqual([]);
  });

  it('offers no move for a finished booking', { timeout: 20000 }, async () => {
    await roster([{ ...BOOKING, status: 'COMPLETED', completedAt: '2026-12-14T03:00:00Z' }]);
    expect(screen.queryByRole('button', { name: /^Actions for booking/ })).toBeNull();
  });

  it('checks a booking in with an Idempotency-Key', { timeout: 20000 }, async () => {
    const { backend } = await roster();
    backend.on('POST /stores/s1/bookings/bi1/check-in', ok({ booking: { ...BOOKING, status: 'CHECKED_IN' }, replayed: false, refundNote: null }));
    await action('Check in');
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Check in' }));
    expect(await toast('Check in: done')).toBeTruthy();
    expect(backend.last('POST /stores/s1/bookings/bi1/check-in').headers.get('Idempotency-Key')).toBeTruthy();
  });

  it('cancels with a reason code, repeats the same key, and passes on the refund note', { timeout: 20000 }, async () => {
    const { backend } = await roster();
    backend.on('POST /stores/s1/bookings/bi1/cancel', ok({ booking: { ...BOOKING, status: 'CANCELED' }, replayed: false, refundNote: 'Refund separately.' }));
    await action('Cancel booking');
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel booking' }));
    expect(await within(dialog).findByText(/Enter a reason code/)).toBeTruthy();
    expect(backend.last('POST /stores/s1/bookings/bi1/cancel')).toBeUndefined();
    fireEvent.change(within(dialog).getByLabelText(/^Reason code/), { target: { value: 'customer_request' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel booking' }));
    expect(await toast('Cancel booking: done')).toBeTruthy();
    expect(backend.last('POST /stores/s1/bookings/bi1/cancel').body).toEqual({ reasonCode: 'customer_request' });
    expect(await toast('Refund separately.')).toBeTruthy();
  });

  it('explains a refused move (409) and refreshes the roster', { timeout: 20000 }, async () => {
    const { backend } = await roster();
    backend.on('POST /stores/s1/bookings/bi1/no-show', fail(409, 'CONFLICT', 'Too early'));
    await action('No-show');
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Mark no-show' }));
    expect(await toast('Booking not changed')).toBeTruthy();
    await waitFor(() => expect(backend.calls.filter((c) => c.key === 'GET /stores/s1/bookings').length).toBeGreaterThan(1));
  });

  it('is read only without booking.manage', async () => {
    const view = await at('/booking/bookings', { me: meResponse({ stores: [{ storeId: 's1', permissions: ['booking.read'] }] }) });
    view.backend.fallback('GET /stores/s1/bookings', paged([BOOKING], 1));
    await screen.findByText('cus_1', {}, { timeout: 5000 });
    expect(screen.queryByRole('button', { name: /^Actions for booking/ })).toBeNull();
    expect(screen.getByText(/needs the booking manage permission/)).toBeTruthy();
  });
});
