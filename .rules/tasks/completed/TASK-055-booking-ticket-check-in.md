# TASK-055: Booking ticket check-in for store staff

- **Status:** Completed (autopilot run 28, 2026-12-04; brief approved under autopilot). Host gate PASSED at `5cc43e8` (run 29 record); live check is host-only.
- **Priority:** P2
- **Depends on:** store E17-T17 / ADR-100 (merged at store `0564eff3`), `/contracts/admin-notes/ORCH-NOTE-2026-12-04-booking-ticket-check-in.md`, `/contracts/market-notes/STORE-ANSWER-2026-12-04-booking-ticket-token.md`.

## Contract (verified in `/mnd-store-api` `BookingInstanceService`, ADR-100 D6)
`POST /stores/{storeId}/bookings/tickets/resolve` body `{ token }` (`booking.read`) answers `{ instanceId, slotId, resourceId, startsAt, endsAt, quantity, status }` (no buyer name). `404 reason=ticketNotFound` (unknown, other store, revoked), `409 reason=ticketExpired`, `403`, `400`. The `reason` arrives as `errors[].reason` and is kept by `ApiRequestError.errors`. Check-in: the existing `POST …/bookings/{instanceId}/check-in` (`booking.manage`, own time window, `Idempotency-Key`). The route gives everything the screen needs: no ADMIN-REQ.

## Built
- Screen `/booking/check-in` ("Ticket check-in", Booking group, `booking.read`): `pages/TicketCheckInPage.jsx`. Text field "Ticket code" (always available), "Look up ticket", then a Booking card: slot time in the resource's zone, resource name, places, status badge. "Check in" (through `useBookingTransition`, one `Idempotency-Key` per look-up; shown only with `booking.manage`, otherwise a note). CHECKED_IN, COMPLETED, NO_SHOW and CANCELED show a message and no button. Messages for 404, 409, 403, 400 and for a refused check-in (`utils/ticket.js`); an unknown outcome of the check-in offers "Send again" with the same key.
- Camera: `components/TicketScanner.jsx`, offered only when `canScanWithCamera()` (native `BarcodeDetector` and `getUserMedia`; no dependency, no fallback decoder). The first QR read fills the field, resolves it and stops the camera; the stream is also stopped on close and unmount.
- Token handling: component state only (never URL, storage, query key or log); the resolve is a mutation, reset after a check-in or "Clear". `api/booking-api.js` `resolveTicket`, `hooks/useBooking.js` `useResolveTicket`.
- Style: one class `.scan-video` in `style.scss` (mirrored to `.rules/design/output/scss/styles.scss`).

## ASSUMPTIONS (CONFIRMED by user decision 2026-12-04, run 28 answers: `.rules/input/ADMIN-DECISION-2026-12-04-run28-ticket-check-in.md`)
- Check-in on this screen needs `booking.manage` (the permission the roster's check-in action already uses), shown from the store grants; the backend decides. `TicketCheckInPage.jsx`.
- After a successful check-in the screen clears and shows a toast "Guest checked in" (ready for the next guest) instead of keeping the booking on screen. `TicketCheckInPage.jsx` `confirm`.
- The refusal text for `ticketNotFound` mentions "replaced or used" because the store revokes a token on reschedule and on check-in. `utils/ticket.js`.

## Decision (QR decoder library): ANSWERED, option A (user decision 2026-12-04)
Native `BarcodeDetector` only; no decoder library now. Revisit B (for example `jsqr`) only if staff report devices without native scanning. The original question follows for history.
Q1. Where the browser has no `BarcodeDetector` (Safari, Firefox, some desktops) there is no camera option; staff type or paste the code. Options: (A) keep it that way (recommended for now: zero dependency; Chrome/Edge on Android, where staff scan, have it); (B) add a small QR decoder library (for example `jsqr`, about 40 kB, or `@zxing/browser`, larger) as a fallback: needs your approval of a new dependency and its licence; (C) a hardware USB scanner types into the text field already, so no work is needed for that case. Recommendation: A, then B only if staff report devices without `BarcodeDetector`.

## Verified (run 28)
`npm run lint` clean; vitest `src/features/booking` (incl. new `ticket.test.js`, 4), `App.booking-ticket.test.jsx` (7: resolve and check-in with the body and Idempotency-Key, token cleared and absent from URL and storage, 404/409/403 messages, already checked in and canceled, refused check-in, read only without `booking.manage`, no camera option without `BarcodeDetector`, camera scan with a stubbed detector), `App.booking`, `App.routes`, `tests/styles`: pass; `npm run build` passes. `e2e/booking-check-in.spec.js --list`: 2 tests (desktop, mobile); Playwright run: SKIPPED: host-only (no browsers). Live: SKIPPED: host-only (live suite). Full suite: not run (scoped per testing plan).

## Host gate (run 28, orchestrator; recorded in run 29)
Scoped gate at `5cc43e8` (`logs/host-gate-admin-scoped-5cc43e8.log`, exit=0): lint, vitest 560/560, build, Playwright 8/8 PASSED. `main` = `sandbox/main` = `5cc43e8` (merged). Live: SKIPPED: host-only (live suite). Full suite: not run (scoped per testing plan).
