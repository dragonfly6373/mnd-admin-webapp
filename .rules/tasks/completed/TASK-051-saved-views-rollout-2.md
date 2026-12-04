# TASK-051: Saved views for bookings, fulfillments and payments

- **Status:** Completed for bookings and fulfillments (autopilot run 24, 2026-12-04; user decision Q4 B). Payments: no list screen to roll out to (parked, see below). Host e2e pending.
- **Priority:** P3
- **Depends on:** TASK-037 (mechanism: `SavedViewControls`, `useSavedView`, `pickFilters`, `useApplySavedFilters`, `noSavedView` in e2e).

## Scope
Add `SavedViewControls` with a constant `SAVED_KEYS` to the bookings roster, the fulfillments list and the per-order or store payment lists that use `useUrlFilters` (decide each screen from its filters; a screen with no filters worth saving is listed as skipped here). Every e2e spec and app test that opens such a list stubs the read (`noSavedView(backend, entity)`); a failed read hides the controls.

## Built (run 24)
- `bookings` (`/booking/bookings`): saves `status` only. `fulfillments` (`/fulfillments`): saves `status` only (a location belongs to one store and a saved view is per person; an order ID is a deep link; days move on). Each page has a constant `SAVED_KEYS`, `SavedViewControls` and `useApplySavedFilters` as in TASK-037. Shape `{ version: 1, filters }`, the unnamed `default` view.
- Tests: `App.saved-views.test.jsx` (+6: the generic restore, shared-link and save/reset cases for both entities); `e2e/booking.spec.js` and `e2e/fulfillments.spec.js` stub the reads with `noSavedView`.
- **Payments: built in TASK-046 (run 25)**, entity `payments-reconciliation`, saving the page size. Earlier note:  The store-wide payment lists (`/payments/collections`, `/captures`, `/refunds`) are still `unavailable` (no staff route) and the order's Payments tab has no filters, so there is nothing to save. The reconciliation worklist (TASK-046, blocked on the store) should adopt `SavedViewControls` with entity `payments-reconciliation` when it is built.
- No column model and no named views (decision Q4 B).

## Verified (run 24)
- vitest: `App.saved-views`, `App.booking*`, `App.fulfillments`, `src/features/booking`, `src/features/oms`: 15 files, 118 tests pass; `npm run lint` clean; `npm run build` passes. `e2e/booking.spec.js` and `e2e/fulfillments.spec.js --list`: 12 cases (desktop + mobile); Playwright run host-only. Live: SKIPPED: host-only (live suite). Full suite: not run (scoped per testing plan).

## Host gate evidence (orchestrator, 2026-12-04)
FULL host gate at `d83180a` (`main` = `sandbox/main`): lint clean, vitest 1026/1026 (133 files), build clean, stubbed Playwright 178/178 (`logs/host-gate-admin-full-d83180a.log`). The first scoped gate at `b562bbe` was red on two test issues (route-table test lacked `/settings/team`; `e2e/order-messages.spec.js` lacked the `GET /stores/s1/sales-channels` stub), fixed in `d83180a`.
