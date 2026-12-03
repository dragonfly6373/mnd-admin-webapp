# TASK-027: Booking resources, slots and bookings

- **Status:** Completed 2026-12-02 (autopilot run 3; both slices built in run 2, host gate green; live suite SKIPPED: host-only). Approved for implementation (user decision 2026-12-02).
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

## Acceptance criteria (set at activation, 2026-12-02)
- Resources can be listed, created, edited and switched off; the weekly schedule and closed periods can be written; slots can be read; the roster lists bookings and offers the four transitions the status allows. Writes use `booking.manage`, reads `booking.read`; a person without the code sees the screen read only (or a notice) and no write request is sent.
- Validation errors map to fields; the backend's 404/409 refusals are explained and the affected views refresh; unknown outcomes never double-apply (idempotency key on transitions; lock-and-check for creates).

## Delivered (2026-12-02)
Backend re-read at activation: `BookingStaffController`, `BookingInstanceController` and their DTOs in `/mnd-store-api/src` (E17-T02, E17-T06, E17-T09, E17-T10, E17-T12 briefs). No module switch exists for booking (no `MODULE_OFF`). The two open questions above are answered: no switch to handle, and a filtered table instead of a calendar (a calendar grid needs a product choice).

**Built** (`src/features/booking/`): `ResourcesPage` (`/booking/resources`), `ResourcePage` (`/booking/resources/new`, `/:id`: `ResourceForm`, `ScheduleCard`, `BlackoutsCard`), `SlotsPage` (`/booking/slots`: read only, resource and day filters, a window of at most 31 days, times in the resource's zone), `BookingsPage` (`/booking/bookings`: roster with status, day and slot filters; row actions from `actionsFor(status)`: confirmed offers check-in, complete, no-show and cancel, checked-in offers complete; `TransitionDialog` with one `Idempotency-Key` per opening, a required reason code for cancel, and the backend's `refundNote` shown as received). Routes need `booking.read` (`booking.manage` does not imply it, backend D3); nav section "Booking".
- `DataTable` now shows no action menu for a row whose `rowActions` is empty (test in `table.test.jsx`).
- Create is not replay-safe: after an unknown outcome the form locks and says to check the list. The schedule `PUT` is retry-safe ("Send again"). Adding a closure is not replay-safe (locks); deleting one is a 404 on replay.
- Time-window refusals (check-in too early or too late, no-show before the start) are the backend's `409`; the UI offers every move the status allows and explains the refusal (`describeTransitionFailure`), refreshing the roster.
- Customers appear only as the opaque `customerId` (backend rule, SAD §10); the order id links to `/orders/:id` only with `order.read`.

**Request sent:** `/contracts/backend-requests/ADMIN-REQ-2026-12-02-booking-schedule-reads.md`: no route reads a resource's saved weekly rules or closures, so the editor starts empty and lists only closures added in the current visit (provisional).

**Confirmed by user decision 2026-12-03:** without a schedule read, the schedule editor starts empty, says that saving replaces the whole schedule and asks for a confirmation before sending (`ScheduleCard.jsx`). (confirmed by user decision 2026-12-03)
**Confirmed by user decision 2026-12-03:** closed-period times are entered in the browser's local time and sent as UTC instants, not in the resource's zone (`BlackoutsCard.jsx`; same convention as pricing windows). (confirmed by user decision 2026-12-03)
**Confirmed by user decision 2026-12-03:** the cancel reason is a typed code (1-64 of letters, digits, `_`, `.`, `-`) with no fixed list, because the backend defines none (`TransitionDialog.jsx`). (confirmed by user decision 2026-12-03)
**Confirmed by user decision 2026-12-03:** the variant and venue are typed IDs; there is no picker (the backend checks that the variant is bookable and unlinked). (confirmed by user decision 2026-12-03)
**Not built:** a calendar grid; slot price display (E17-T10 prices are storefront-side); slot markdown rules (TASK-028).

**Verified 2026-12-02:** `npm run lint` clean; scoped Vitest (booking utils 14, `App.booking.test.jsx` 16, `table.test.jsx`, routes, shell, architecture): 91 passed. `npx playwright test --list`: 104 tests (new `e2e/booking.spec.js`). **DEFERRED: full suite and build (resource check: MemAvailable about 1.5 GiB, below 2 GiB).** **Host e2e pending** (`npx playwright test --workers=1`, new case at desktop and phone width). Live: SKIPPED: host-only (live suite).

## Host evidence (2026-12-02, orchestrator, run 2 result)
At `6956852`: `npm run lint` clean, `npm run build` clean, stubbed `npx playwright test --workers=1` 106/106 (incl. `e2e/booking.spec.js`). Full vitest 667/668: the one failure was `tests/styles/design-sync.test.js` (icons.scss), because the booking icons were not copied to `.rules/design/output/scss/icons.scss`. Fixed in `944dd0b` (copied the file, ran `npm run design:build`); full vitest at `944dd0b` 668/668. Live: SKIPPED: host-only (live suite). The ASSUMPTION markers above stay open (not confirmed by the user); the ADMIN-REQ for schedule reads stays open with the backend.

## Alignment with the schedule read (2026-12-03, autopilot run 4)
Backend E17-T15 (ADR-078) answered `ADMIN-REQ-2026-12-02-booking-schedule-reads` (reply in `/contracts/backend-requests/processed/`): `GET /stores/{storeId}/booking/resources/{resourceId}/schedule` (`booking.read`) returns `{ resourceId, rules, blackouts }` (every live rule; closures that end after now, soonest first; a past closure is not listed; another store's or unknown resource 404). **Built:** `fetchSchedule`, `useSchedule`; `ScheduleCard` starts from the saved rules (loading and error states) and keeps the confirmation before the replace-all `PUT`; `BlackoutsCard` lists the future closures from the read (add and remove refresh it) and no longer keeps a local "added in this visit" list. The provisional wording ("starts empty", "no read") is removed. e2e `booking.spec.js` has the schedule stub. The two schedule/closure ASSUMPTIONs above about the missing read are superseded; the others stay open (closure times in browser local time, typed cancel reason code, typed variant and venue IDs).
**Confirmed by user decision 2026-12-03:** the confirmation before a schedule replace is kept although the saved rules are now shown (the `PUT` still removes every rule not on screen) (`ScheduleCard.jsx`). (confirmed by user decision 2026-12-03)
**Verified 2026-12-03:** see TASK-029 slice 7 verification line (same gate run).

## Host evidence for the schedule alignment (2026-12-03, orchestrator, run 4 result)
At `c3b3698`: lint clean, build clean, stubbed Playwright 106/106 (incl. `e2e/booking.spec.js` with the schedule stub), full vitest 706/706 (`--maxWorkers=1`). Live: SKIPPED: host-only (live suite). The ASSUMPTION markers stay open.
