# TASK-051: Saved views for bookings, fulfillments and payments

- **Status:** Approved under autopilot (run 24, 2026-12-04; user decision Q4 B). Closes the TASK-037 rollout items; column models and named views stay out.
- **Priority:** P3
- **Depends on:** TASK-037 (mechanism: `SavedViewControls`, `useSavedView`, `pickFilters`, `useApplySavedFilters`, `noSavedView` in e2e).

## Scope
Add `SavedViewControls` with a constant `SAVED_KEYS` to the bookings roster, the fulfillments list and the per-order or store payment lists that use `useUrlFilters` (decide each screen from its filters; a screen with no filters worth saving is listed as skipped here). Every e2e spec and app test that opens such a list stubs the read (`noSavedView(backend, entity)`); a failed read hides the controls.

## Verification
App tests per list (apply a saved view once when the URL has no filter), updated stubbed specs `--list`. Live: host-only.
