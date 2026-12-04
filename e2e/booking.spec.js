// TASK-027 browser check: the booking screens (backend E17-T02, E17-T06) at desktop and phone width (layout, overflow,
// real focus, axe with colour contrast). Behaviour is covered in Vitest (App.booking.test.jsx).
import { axeViolations, expect, noSavedView, noSidewaysScroll, ok, openNav, paged, signIn, test } from './support/backend.js';

const RESOURCE = { id: 'res1', storeId: 's1', name: 'Tennis court number one', kind: 'FACILITY', timeZone: 'Asia/Ho_Chi_Minh', slotMinutes: 60, bufferMinutes: 10, capacity: 4, minParticipants: 2, variantId: 'variant_01HZX0000000000000000001', stockLocationId: null, active: true, version: 1 };
const SLOT = { id: 'sl1', resourceId: 'res1', startsAt: '2026-12-14T02:00:00Z', endsAt: '2026-12-14T03:00:00Z', capacity: 4, heldQuantity: 1, bookedQuantity: 2, minParticipants: 2, status: 'OPEN' };
const BOOKING = { instanceId: 'bi1', orderId: 'order_01HZX0000000000000000001', orderLineItemId: 'li1', slotId: 'sl1', resourceId: 'res1', startsAt: '2026-12-14T02:00:00Z', endsAt: '2026-12-14T03:00:00Z', quantity: 2, customerId: 'cus_01HZX0000000000000000001', status: 'CONFIRMED', checkedInAt: null, completedAt: null, canceledAt: null, cancelReasonCode: null };
const SETTINGS = { storeId: 's1', name: 'Store S1', defaultCurrencyCode: 'VND', supportedCurrencies: [{ code: 'VND', precision: 0 }], supportedLocales: ['vi-VN'] };

async function checkScreen(page, testInfo, name) {
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: true });
  expect(await axeViolations(page), `axe on ${name}`).toEqual([]);
}

test('booking: resources, resource editor, slots and bookings fit the screen and pass axe', async ({ page, backend }, testInfo) => {
  backend.signedInWith(['s1']);
  backend.on('GET /stores/s1/settings', ok(SETTINGS));
  backend.on('GET /stores/s1/booking/resources', ok([RESOURCE]));
  backend.on('GET /stores/s1/booking/resources/res1', ok(RESOURCE));
  backend.on('GET /stores/s1/booking/resources/res1/schedule', ok({ resourceId: 'res1', rules: [{ id: 'r1', weekday: 1, opensAt: '09:00:00', closesAt: '17:00:00', validFrom: null, validTo: null }], blackouts: [] }));
  backend.on('GET /stores/s1/booking/slots', ok([SLOT]));
  backend.on('GET /stores/s1/bookings', paged([BOOKING], 1));
  noSavedView(backend, 'bookings');
  await signIn(page);

  await openNav(page, 'Booking resources');
  await expect(page.getByRole('rowheader', { name: /Tennis court/ })).toBeVisible();
  await checkScreen(page, testInfo, 'booking-resources');

  await page.getByRole('link', { name: /Tennis court/ }).click();
  await expect(page.getByRole('button', { name: 'Replace schedule' })).toBeVisible();
  await checkScreen(page, testInfo, 'booking-resource-editor');

  await openNav(page, 'Booking slots');
  await expect(page.getByText('2 / 4')).toBeVisible();
  await checkScreen(page, testInfo, 'booking-slots');

  await openNav(page, 'Bookings');
  await expect(page.getByText('cus_01HZX0000000000000000001')).toBeVisible();
  await checkScreen(page, testInfo, 'booking-roster');
});
