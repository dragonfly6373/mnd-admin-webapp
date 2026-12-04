# TASK-046: Payments awaiting reconciliation (store-wide worklist)

- **Status:** Completed (autopilot run 25, 2026-12-04; user decision Q6 C; store answer `STORE-ANSWER-2026-12-04-reconciliation-worklist.md`). Host e2e pending.
- **Priority:** P2
- **Depends on:** TASK-044 (completed, the per-order "Check with the provider" action), the store route requested in `/contracts/backend-requests/STORE-DECISION-2026-12-04-admin-reconciliation-worklist.md` (user decision Q6 C, 2026-12-04).
- **Source:** admin open question Q6 (`.rules/specs/ADMIN_OPEN_QUESTIONS_2026-12-04.md`).

## Contract (store answer E07-T34, now a contract)
`GET /stores/{storeId}/payment-reconciliation-worklist?page=&limit=` (`payment.read` in the path store; `page` from 0, `limit` 1-100 default 30, `(page + 1) * limit` at most 1000 else `400`) → rows `{ orderId|null, orderDisplayId|null, operationKind: capture|refund, operationId, paymentId, collectionId, amount (number), currencyCode, providerId, state, createdAt, updatedAt }`, newest `createdAt` first, pagination in `meta`. Reconcile routes as TASK-044. (Original request text kept below.)

### Original request
ONE store-scoped staff list under `/stores/{storeId}/...`: payment operations in `requires_reconciliation`, newest first, paged; each row has order id and display id, operation kind and id, amount, currency, provider, state, created/updated at. Read only. The permission (payment read or `payment.manage`) comes from the store's answer. Field names are unknown until the answer exists: do not build against this text.

## Scope (after the answer)
1. A worklist page `/payments/reconciliation` (replaces the `unavailable` payment-list entries only for this list; the other three stay unavailable), `DataTable` + `Pagination`, filters and page in the URL.
2. Each row links to the order's payments tab and offers the TASK-044 action ("Check with the provider", `payment.manage`) with the same wording per outcome; a settled row leaves the list after the refresh.
3. Access from the store's answer; no request without the code; 403/404 as everywhere.
4. Refresh the list after a reconcile, and on window focus (no polling).

## Out of scope
Collections, captures and refunds lists by other states; blockchain transactions.

## Verification
Unit tests for the API and row mapping, app test (rows, reconcile outcome, 403), stubbed Playwright spec (desktop and phone). Live: host-only.

## Built (run 25)
- `api/payment-api.js` `listReconciliationWorklist`; `hooks/usePayments.js` `useReconciliationWorklist` (keeps the previous page), `useReconcileFromWorklist` (every outcome refreshes the worklist and the cached order payments reads); `reconcileFailure` moved to `utils/payment-money.js` and shared with the order tab.
- `pages/ReconciliationWorklistPage.jsx` at `/payments/reconciliation` ("Awaiting reconciliation", `payment.read`, Payments navigation section, the other three payment lists stay unavailable). Columns: order (link to `/orders/:id/payments` with `order.read`; "No order in this store" when null), operation, amount, provider, started, last change, operation ID. Row menu "Check with the provider" for `payment.manage` with the TASK-044 wording per outcome. A "Rows per page" select (20/30/50/100) and a Refresh button; refetch on window focus, no polling. A page beyond the store's 1000-row window is clamped with a notice.
- **Saved views (TASK-051 parked item):** `SavedViewControls` entity `payments-reconciliation`, saves `limit` (rows per page) only: the list has no filter (one fixed state), and the page number moves with the data.

## ASSUMPTION (needs user confirmation)
- The saved view holds the page size only, because the worklist has no filter. `ReconciliationWorklistPage.jsx` `SAVED_KEYS`.
- The navigation item is listed for every `payment.read` holder in any store kind. `route-table.js`.
- The order link goes to the order's Payments tab, not the order summary. `ReconciliationWorklistPage.jsx`.

## Verified (run 25)
- vitest: `App.payments` (+6), `App.saved-views` (+3 generic cases for `payments-reconciliation`), `App.shell`, `App.routes`, `src/app/routes`, `src/features/payment` (+2 API cases): all pass; `npm run lint` clean; `npm run build` passes. `e2e/payments-worklist.spec.js --list`: 4 cases (desktop + mobile); Playwright run host-only. Live: SKIPPED: host-only (live suite). Full suite: not run (scoped per testing plan).

## Run 26 evidence
- Included in the run 25 host gate at `97fe108` (Playwright 186/186, vitest 1059/1060; the failure was the `App.pricing` kindPending race, fixed in `f101396`).

## Run 27
The kind filter (All / Capture / Refund) was added in TASK-053 (store E07-T35); the "no filter" remark in the saved-view ASSUMPTION above is now about the saved view only (the kind is not saved).
