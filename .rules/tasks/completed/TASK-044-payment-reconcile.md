# TASK-044: Reconcile a pending capture or refund

- **Status:** Completed (autopilot run 23, 2026-12-04; brief proposed and approved under autopilot the same run). PASSED host scoped gate at 148d541 (orchestrator, 2026-12-04): lint clean, vitest 514/514, build clean, changed Playwright specs 20/20 (`logs/host-gate-admin-scoped-148d541.log`).
- **Priority:** P2 (money left "awaiting the provider" stays reserved until someone settles it)
- **Depends on:** TASK-012 (completed; its "Limitation" says an awaiting operation can be rechecked only while its dialog is open).
- **Source:** store E07-T14 (`/mnd-store-api/.rules/tasks/completed/E07-T14-staff-reconcile-pending-operations.md`), `PaymentStaffController`, `PaymentOperatorService`.

## Contract
- `POST /stores/{storeId}/payments/{paymentId}/captures/{captureId}/reconcile` and `…/refunds/{refundId}/reconcile`: no body, no key to know; settles an operation in `requires_reconciliation` through its own stored operation key; answers a `PaymentOperationResponse` (status `succeeded`, `failed` or still `requires_reconciliation`). `payment.manage`, checked before any lookup (`403` first); another store or a wrong payment is `404`; a settled row replays harmlessly (store E07-T14 OD3). A COD capture with missing delivery metadata is `409`.
- `GET /stores/{storeId}/payment-collections/{collectionId}` (E07-T12): one collection's detail.

## Scope
1. On `/orders/:id/payments`, each capture or refund in `requires_reconciliation` gets a "Check with the provider" action for `payment.manage` holders; the answer replaces the row, and the three outcomes read distinctly (settled, declined and released, still pending).
2. Safe to repeat, so no lock after an unknown outcome beyond a plain retry.
3. Refresh the order detail and payment lists after the answer (as capture and refund do).
4. Remove the "only while the dialog is open" limitation text from TASK-012's notes.

## Out of scope
Store-wide payment lists (no staff route; see the open question) and the VietQR confirm-received action (open question, depends on the user's VietQR input).

## Verification
Unit and app tests for the three outcomes and the 403/404/409, stubbed Playwright spec (desktop and phone). Live: host-only.

## Built (run 23)
- `api/payment-api.js` `reconcileOperation`; `hooks/usePayments.js` `useReconcileOperation` (every outcome refreshes the order's payments and the order, a failure included); `utils/payment-money.js` `isAwaitingProvider`, `reconcileOutcome`.
- `OrderPayments.jsx`: a row menu "Check with the provider" on each capture or refund awaiting the provider, for `payment.manage` only (a settled row has no menu). The answer is a toast: settled, declined (the reserved amount was released) or still waiting (asking again is safe). 403, 404, 409 and a lost answer have their own wording, by status, never by message text. Server-confirmed: the table shows only what the refreshed read says.
- Not built: the `GET …/payment-collections/{id}` detail (the order's payments read already carries every collection).

## ASSUMPTION (needs user confirmation)
- The action is a row menu item and has no confirmation dialog, because the call is read-like for the buyer and repeating it is harmless (store E07-T14). `OrderPayments.jsx`.

## Verified
- vitest: `src/app/App.payments.test.jsx` (+4), `src/features/payment` (api and utils), `App.orders`: 4 files, 45 tests pass; `npm run lint` clean; `npm run build` passes. `e2e/payments.spec.js --list`: 4 cases (desktop + mobile); Playwright run host-only. Live: SKIPPED: host-only (live suite). Full suite: not run (scoped per testing plan).
