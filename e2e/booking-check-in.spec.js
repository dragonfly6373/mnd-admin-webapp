// TASK-055 browser check: staff booking ticket check-in against a stubbed backend (store ADR-100). Desktop and mobile.
// The token is typed in (the camera option is hidden where BarcodeDetector does not exist). Behaviour is in Vitest
// (App.booking-ticket.test.jsx); this checks layout, real focus, axe and the request bodies.
import { axeViolations, expect, noSidewaysScroll, ok, openNav, signIn, test } from './support/backend.js';

const RESOURCE = { id: 'res1', storeId: 's1', name: 'Tennis court number one', kind: 'FACILITY', timeZone: 'Asia/Ho_Chi_Minh', slotMinutes: 60, bufferMinutes: 0, capacity: 4, minParticipants: null, variantId: 'v1', stockLocationId: null, active: true, version: 1 };
const SETTINGS = { storeId: 's1', name: 'Store S1', defaultCurrencyCode: 'VND', supportedCurrencies: [{ code: 'VND', precision: 0 }], supportedLocales: ['vi-VN'] };
const TICKET = { instanceId: 'bi1', slotId: 'sl1', resourceId: 'res1', startsAt: '2026-12-14T02:00:00Z', endsAt: '2026-12-14T03:00:00Z', quantity: 2, status: 'CONFIRMED' };
const TOKEN = 'tk_7YqAbCdEfGhIjKlMnOpQrStUvWxYz012';
const refusal = (status, code, reason) => ({ status, contentType: 'application/json', body: JSON.stringify({ data: null, errors: [{ code, message: 'refused', reason }] }) });

test('ticket check-in: look up, refusal messages, check in and clear', async ({ page, backend }) => {
  backend.signedInWith(['s1']);
  backend.on('GET /stores/s1/settings', ok(SETTINGS));
  backend.on('GET /stores/s1/booking/resources', ok([RESOURCE]));
  const resolved = [];
  const answers = [refusal(404, 'NOT_FOUND', 'ticketNotFound'), refusal(409, 'DOMAIN_CONFLICT', 'ticketExpired'), ok(TICKET)];
  backend.on('POST /stores/s1/bookings/tickets/resolve', async (request) => {
    resolved.push(request.postDataJSON());
    return answers[Math.min(resolved.length - 1, answers.length - 1)];
  });
  const checkIns = [];
  backend.on('POST /stores/s1/bookings/bi1/check-in', async (request) => {
    checkIns.push(request.headers()['idempotency-key']);
    return ok({ booking: { ...TICKET, status: 'CHECKED_IN' }, replayed: false, refundNote: null });
  });
  await signIn(page);
  await openNav(page, 'Ticket check-in');

  const field = page.getByLabel('Ticket code');
  const lookUp = page.getByRole('button', { name: 'Look up ticket' });
  await expect(lookUp).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Scan with camera' })).toHaveCount(0);
  await field.fill(TOKEN);
  await lookUp.click();
  await expect(page.getByText(/Ticket not found/)).toBeVisible();
  await lookUp.click();
  await expect(page.getByText('This ticket has expired: its slot has ended.')).toBeVisible();
  await lookUp.click();
  await expect(page.getByRole('heading', { name: 'Booking' })).toBeVisible();
  await expect(page.getByText('Tennis court number one')).toBeVisible();
  expect(await axeViolations(page), 'axe on ticket check-in').toEqual([]);
  await noSidewaysScroll(page);

  await page.getByRole('button', { name: 'Check in', exact: true }).click();
  await expect(page.getByText('Guest checked in')).toBeVisible();
  await expect(field).toHaveValue('');
  await expect(page.getByRole('heading', { name: 'Booking' })).toHaveCount(0);
  expect(resolved).toEqual([{ token: TOKEN }, { token: TOKEN }, { token: TOKEN }]);
  expect(checkIns).toHaveLength(1);
  expect(page.url()).not.toContain(TOKEN);
});
