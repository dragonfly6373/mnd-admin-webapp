# TASK-012: Implement payment operations

- **Status:** Partly unblocked (2026-11-20). Staff payment reads (backend E07-T12) and capture/refund authorization (backend E07-T11) are approved. Blockchain views are not in the backend plan. Payment reads hang off an order, so pair this with TASK-011's order detail.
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
