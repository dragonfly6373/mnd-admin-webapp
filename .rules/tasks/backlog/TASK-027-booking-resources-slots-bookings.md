# TASK-027: Booking resources, slots and bookings

- **Status:** Approved for implementation (user decision 2026-12-02); backlog until activated in autopilot run 2. Re-read the backend briefs at activation.
- **Priority:** P2
- **Plan:** [Operations and finance](../../plans/04-operations-and-finance.md)
- **Depends on:** TASK-005, TASK-006, TASK-020 (completed)
- **Backend source checked:** mnd-store-api `main` `7aba1b2` (controllers and approved briefs under `/mnd-store-api/.rules/tasks/completed/`, read 2026-12-02).

## Why
The backend serves staff booking routes that no admin task covers.

## Backend contract (to be re-read from the approved briefs at activation)
- **Resources, schedules, blackouts, slots** ([E17-T02](../../backend-api/tasks/completed/E17-T02-staff-resources-schedules-slots.md), approved): `GET`/`POST /stores/{storeId}/booking/resources`, `GET`/`PATCH …/resources/{id}`, `PUT …/resources/{id}/schedule`, `POST`/`DELETE …/resources/{id}/blackouts[/{id}]`, `GET …/booking/slots`. Codes `booking.read` / `booking.manage` ([E02-T20](../../backend-api/tasks/completed/E02-T20-booking-read-manage-permissions.md)).
- **Bookings and transitions** ([E17-T06](../../backend-api/tasks/completed/E17-T06-staff-transitions-roster.md), approved): `GET /stores/{storeId}/bookings` (roster), `POST …/{id}/check-in|complete|no-show|cancel`. Query contract: [E17-T09](../../backend-api/tasks/completed/E17-T09-booking-query-contract.md); slot facts and prices: [E17-T10](../../backend-api/tasks/completed/E17-T10-slot-facts-and-availability-prices.md); refusal reasons: [E17-T12](../../backend-api/tasks/completed/E17-T12-booking-refusal-reasons.md).

## Proposed slices
1. Resources list/detail/create/edit, weekly schedule, blackouts, and a read-only slot calendar.
2. Booking roster with the four transitions (each with a confirmation and the backend's refusal reason).

## Open questions for the user
- Which store kinds use booking (the module may be switched off: expect `404`; same `MODULE_OFF` pattern as local market)?
- Does the roster need a calendar view, or is a filtered table enough?
