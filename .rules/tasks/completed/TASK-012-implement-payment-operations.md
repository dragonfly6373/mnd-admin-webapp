# TASK-012: Implement payment operations

- **Status:** Completed (2026-11-21). The order's Payments tab shows collections, sessions, payments, captures and refunds, with capture and refund for `payment.manage` holders. Store-wide payment lists and blockchain views have no backend routes, so they are marked `unavailable`. Follow-up: `ADMIN-REQ-2026-11-21-reconcile-pending-payment-operations.md`.
- **Priority:** P2
- **Plan:** [Operations and finance](../../plans/04-operations-and-finance.md)
- **Specification:** [Operations and integration](../../specs/operations-and-integration.md)
- **Depends on:** [TASK-003](../completed/TASK-003-build-shared-api-and-test-foundations.md), [TASK-006](../completed/TASK-006-build-responsive-application-shells.md), [TASK-020](../completed/TASK-020-adopt-current-identity-and-store-context.md)

## Scope

Implement verified payment-session monitoring, capture/refund actions, and blockchain transaction views if approved for scope.

## Acceptance criteria

- Every financial action uses verified authorization, amount/currency rules, and backend-supported confirmation semantics.
- Outcomes, failures, and pending states are displayed distinctly and auditable.
- Blockchain status/confirmation and any top-up/downscale flow match confirmed contracts; unsupported controls are omitted.

## Backend update (2026-11-20)

The backend processed our six requests on 2026-11-18 ([processing summary](../../backend-api/docs/ADMIN_WEBAPP_REQUESTS_PROCESSING_SUMMARY.md), [ADR-038](../../backend-api/adr/038-admin-client-staff-api-access.md)–041, [admin staff API plan](../../backend-api/plans/admin-staff-api-plan.md)).

- **Payment reads: available.** [E07-T12](../../backend-api/tasks/completed/E07-T12-staff-payment-reads.md) (approved 2026-11-19), with `payment.read`:
  - `GET /stores/{storeId}/orders/{orderId}/payments` (collections, sessions, captures, refunds)
  - `GET /stores/{storeId}/payment-collections/{collectionId}`
  - `GET /stores/{storeId}/payment-refund-reasons`
- **Capture and refund:** [E07-T11](../../backend-api/tasks/completed/E07-T11-payment-capture-refund-authorization.md) (approved 2026-11-19): `POST /payments/capture` and `POST /payments/refund` now check `payment.manage`, and refunds need a `PAYMENT_REFUND` step-up proof ([ADR-038](../../backend-api/adr/038-admin-client-staff-api-access.md) D9, user decision Q3). Before exposing these buttons, confirm from the brief how a human caller names the store and the payment.
- **Blockchain:** the backend plan has no staff blockchain reads. Omit those controls, as the acceptance criteria already require.
- **Next:** build after TASK-011's order detail, so payments appear as an order panel.

## Session 2026-11-21: Payments tab, capture and refund

**Backend check (source at mnd-store-api `d2e6085`):**
- Reads: `GET /stores/{storeId}/orders/{orderId}/payments` (OMS `OrderPaymentController`, `payment.read`; `payment.manage` does not imply it) returns `{ orderId, storeId, collections: PaymentCollectionDetail[] }`. Collections nest sessions and payments, and payments nest captures and refunds. Collections of another store or with no store are left out. **There is no `GET /stores/{storeId}/payment-refund-reasons`** (E07-T12 D5c): reasons appear only on each refund as `refundReasonId` and `reasonCode`. The 2026-11-20 note above was wrong about that. `GET /stores/{s}/payment-collections/{id}` exists but is not needed by the per-order view.
- Writes: `POST /payments/capture` `{ paymentId, amount }` and `POST /payments/refund` `{ paymentId, amount, refundReasonId?, note? (≤1000) }`. The store comes from the payment's collection, so a human needs `payment.manage` there: `403` without it in any store, `404` for another store. `Idempotency-Key` is required (`[A-Za-z0-9._:-]{1,200}`), and the same key replays the operation, asking the provider again when it is awaiting. A refund replay must repeat the amount and note (else `409`). Refunds need a `PAYMENT_REFUND` step-up proof bound to the payment ID, except on a replay. Capture has no step-up.
- Amount rules: the amount must be greater than 0 and exact at the currency's standard fraction digits (else `400`). Capture is limited to the payment amount minus succeeded and awaiting captures, and refund to succeeded captures minus succeeded and awaiting refunds (else `409`). A canceled payment cannot be captured (`409`).
- Results: `succeeded`, `failed` (declined), or `requires_reconciliation` (provider timeout; the amount stays reserved).
- A COD payment is captured only by the carrier delivery event (`CodGatewayAdapter.capture` needs delivery data). A staff COD refund records cash handed back.

**Done:**
- `src/features/payment/`: `api/payment-api.js`, `hooks/usePayments.js` (`paymentKeys`, `useOrderPayments`, `usePaymentAccess`, capture and refund mutations; refund through `withStepUp` with `PAYMENT_REFUND`), `utils/payment-money.js` (exact BigInt balances, amount checks, status labels, operation keys), `components/OrderPayments.jsx`, and `components/PaymentOperationDialog.jsx`. `StepUpAction.PAYMENT_REFUND` was added to `iam`.
- `oms`: `OrderPaymentsPage` at `/orders/:id/payments` (`Access.store('payment.read')`). `OrderTabs` shows **Payments** only with `payment.read` in the current store. After any capture or refund attempt, the page refreshes the order detail and lists, because OMS reconciliation may change them.
- The dialog is the explicit confirmation. It shows the amount, the remaining limit, and the consequence. Capture is prefilled with the remaining balance; a refund amount is always typed. The key is made when the dialog opens. **Unknown outcomes freeze the request:** after an awaiting result, no answer, or a 5xx, the fields lock and only **Check again**/**Try again** is offered, which sends the same body with the same key, so money never moves twice. Succeeded and declined results close the dialog with a toast and appear in the tables. A 409 or 404 shows the backend reason and refreshes the payment. A 403 explains the missing permission, and a cancelled verification says nothing was refunded.
- Routes: `/payments/collections|captures|refunds` are `unavailable` (no store-wide lists; tracked under admin-api-inventory §5, not in E07-T12) and `/payments/blockchain-transactions` is `unavailable` (no backend plan). The Payments navigation section is now empty, so it is no longer shown.

**Acceptance criteria:**
- Verified authorization, amount/currency rules, confirmation: met. The UI uses the backend codes only as rendering hints, checks amounts exactly at the currency precision and against the same balances the backend uses, and gets refund step-up from the backend's `STEP_UP_REQUIRED`.
- Outcomes, failures and pending states are distinct and auditable: met. Succeeded, declined and awaiting results each show distinctly, and every attempt stays listed with its result, actor and time. **Limitation:** an awaiting operation can be rechecked only while its dialog is open, because reads never return the key (D5) → `ADMIN-REQ-2026-11-21-reconcile-pending-payment-operations.md`. The reserved amount stops a double charge in the meantime.
- Blockchain: no confirmed contract, so the controls are omitted (`unavailable`).

**Not done (deliberately):** refund reasons. There is no staff list, so none can be chosen. The field is optional on the backend, and recorded reason codes are shown.

**Verified:** `npm run lint` clean; `npm test` 50 files / 396 tests passed (new: `App.payments.test.jsx` with 12 tests, `payment-money.test.js`, `payment-api.test.js`; updated: route-table and shell tests); `npm run build` clean; `npx playwright test` 26/26 passed (new `e2e/payments.spec.js` at desktop and phone width: no sideways scroll, axe clean, dialog focus in and back). Screenshots checked at both widths.

## Follow-up (run 23)
The limitation "an awaiting operation can be rechecked only while its dialog is open" is lifted: staff with `payment.manage` can check any capture or refund awaiting the provider from its row ([TASK-044](./TASK-044-payment-reconcile.md), store E07-T14).
