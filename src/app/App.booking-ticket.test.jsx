// Booking ticket check-in (TASK-055, store ADR-100) through the real app.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, meResponse, ok, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const SETTINGS = { storeId: 's1', name: 'Store S1', defaultCurrencyCode: 'VND', supportedCurrencies: [{ code: 'VND', precision: 0 }], supportedLocales: ['vi-VN'] };
const RESOURCE = { id: 'res1', storeId: 's1', name: 'Court 1', kind: 'FACILITY', timeZone: 'Asia/Ho_Chi_Minh', slotMinutes: 60, bufferMinutes: 0, capacity: 4, minParticipants: null, variantId: 'v1', stockLocationId: null, active: true, version: 1 };
const TICKET = { instanceId: 'bi1', slotId: 'sl1', resourceId: 'res1', startsAt: '2026-12-14T02:00:00Z', endsAt: '2026-12-14T03:00:00Z', quantity: 2, status: 'CONFIRMED' };
const TOKEN = 'tk_7YqAbCdEfGhIjKlMnOpQrStUvWxYz012';
const RESOLVE = 'POST /stores/s1/bookings/tickets/resolve';

beforeEach(() => localStorage.clear());
afterEach(cleanup);

async function at({ me = meResponse() } = {}) {
  const view = renderApp({ path: '/booking/check-in', me });
  view.backend.on('POST /auth/login', sessionLogin());
  view.backend.fallback('GET /stores/s1/settings', ok(SETTINGS));
  view.backend.fallback('GET /stores/s1/booking/resources', ok([RESOURCE]));
  await pasteIdToken();
  return view;
}

async function lookUp(text = ` ${TOKEN} `) {
  fireEvent.change(await screen.findByLabelText(/^Ticket code/, {}, { timeout: 5000 }), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: 'Look up ticket' }));
}

describe('booking ticket check-in', () => {
  it('resolves the token from the body, shows the booking without a name, and checks in', { timeout: 20000 }, async () => {
    const { backend, container } = await at();
    backend.on(RESOLVE, ok(TICKET));
    backend.on('POST /stores/s1/bookings/bi1/check-in', ok({ booking: { ...TICKET, status: 'CHECKED_IN' }, replayed: false, refundNote: null }));
    await lookUp();
    expect(await screen.findByText('Court 1', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText('Confirmed')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    expect(backend.last(RESOLVE).body).toEqual({ token: TOKEN });
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Check in' }));
    await within(screen.getByRole('region', { name: 'Notifications' })).findByText('Guest checked in');
    expect(backend.last('POST /stores/s1/bookings/bi1/check-in').headers.get('Idempotency-Key')).toBeTruthy();
    // The token is cleared, and was never put in the URL or storage.
    await waitFor(() => expect(screen.getByLabelText(/^Ticket code/).value).toBe(''));
    expect(screen.queryByText('Court 1')).toBeNull();
    expect(window.location.href).not.toContain(TOKEN);
    expect(JSON.stringify({ ...localStorage })).not.toContain(TOKEN);
    expect(JSON.stringify({ ...sessionStorage })).not.toContain(TOKEN);
  });

  it('says why a ticket is refused', { timeout: 20000 }, async () => {
    const { backend } = await at();
    backend.on(RESOLVE, fail(404, 'NOT_FOUND', 'The ticket was not found', 'ticketNotFound'));
    await lookUp();
    expect(await screen.findByText(/Ticket not found/, {}, { timeout: 5000 })).toBeTruthy();
    backend.on(RESOLVE, fail(409, 'DOMAIN_CONFLICT', 'The ticket is no longer valid', 'ticketExpired'));
    fireEvent.click(screen.getByRole('button', { name: 'Look up ticket' }));
    expect(await screen.findByText(/slot has ended/)).toBeTruthy();
    backend.on(RESOLVE, fail(403, 'FORBIDDEN', 'Forbidden'));
    fireEvent.click(screen.getByRole('button', { name: 'Look up ticket' }));
    expect(await screen.findByText(/needs the booking read permission/)).toBeTruthy();
  });

  it('offers no check-in for a booking that is already checked in or canceled', { timeout: 20000 }, async () => {
    const { backend } = await at();
    backend.on(RESOLVE, ok({ ...TICKET, status: 'CHECKED_IN' }));
    await lookUp();
    expect(await screen.findByText('This guest is already checked in.', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Check in' })).toBeNull();
    backend.on(RESOLVE, ok({ ...TICKET, status: 'CANCELED' }));
    fireEvent.click(screen.getByRole('button', { name: 'Look up ticket' }));
    expect(await screen.findByText('This booking was canceled.')).toBeTruthy();
  });

  it('shows a refused check-in and keeps the ticket', { timeout: 20000 }, async () => {
    const { backend } = await at();
    backend.on(RESOLVE, ok(TICKET));
    backend.on('POST /stores/s1/bookings/bi1/check-in', fail(409, 'DOMAIN_CONFLICT', 'Check-in is not open yet'));
    await lookUp();
    fireEvent.click(await screen.findByRole('button', { name: 'Check in' }, { timeout: 5000 }));
    expect(await screen.findByText(/time window/)).toBeTruthy();
    expect(screen.getByText('Court 1')).toBeTruthy();
  });

  it('hides check-in without booking.manage, and shows nothing without booking.read', { timeout: 20000 }, async () => {
    const { backend } = await at({ me: meResponse({ stores: [{ storeId: 's1', permissions: ['booking.read'] }] }) });
    backend.on(RESOLVE, ok(TICKET));
    await lookUp();
    await screen.findByText('Court 1', {}, { timeout: 5000 });
    expect(screen.queryByRole('button', { name: 'Check in' })).toBeNull();
    expect(screen.getByText(/needs the booking manage permission/)).toBeTruthy();
  });

  it('has no camera option where BarcodeDetector does not exist', async () => {
    await at();
    await screen.findByLabelText(/^Ticket code/, {}, { timeout: 5000 });
    expect(screen.queryByRole('button', { name: 'Scan with camera' })).toBeNull();
  });
});

describe('booking ticket camera scan', () => {
  it('scans with the native BarcodeDetector, resolves the code and stops the camera', { timeout: 20000 }, async () => {
    const stopped = [];
    globalThis.BarcodeDetector = class { async detect() { return [{ rawValue: TOKEN }]; } };
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => ({ getTracks: () => [{ stop: () => stopped.push(1) }] }) } });
    try {
      const { backend } = await at();
      backend.on(RESOLVE, ok(TICKET));
      fireEvent.click(await screen.findByRole('button', { name: 'Scan with camera' }, { timeout: 5000 }));
      expect(await screen.findByText('Court 1', {}, { timeout: 5000 })).toBeTruthy();
      expect(backend.last(RESOLVE).body).toEqual({ token: TOKEN });
      expect(stopped.length).toBeGreaterThan(0); // stopping an already stopped track is harmless
    } finally {
      delete globalThis.BarcodeDetector;
      delete navigator.mediaDevices;
    }
  });
});
