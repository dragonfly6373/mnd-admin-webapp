# Plan 4: Operations and Finance

## Outcome

Deliver order, fulfillment, payment, and platform-operations workflows that depend on the foundational and commerce layers.

## Sequence

**Status (2026-11-21):** TASK-011's read-only order list, detail and change history are built (backend E08-T06-A). Its returns, claims, cancellation (backend E08-T04) and fulfillment screens (no backend routes) are blocked, so the task stays active. TASK-012 is complete: the order's Payments tab shows the payment records, with capture and refund (backend E07-T12, E07-T11). Store-wide payment lists and blockchain views have no backend routes, and recovering an operation awaiting the provider is requested in `ADMIN-REQ-2026-11-21-reconcile-pending-payment-operations.md`. TASK-013 still waits for backend E13. **Recheck (2026-11-23):** nothing has changed. E08-T04, E09-T06 (staff fulfillment routes) and E13 are all not started. **Update (2026-11-27):** TASK-011's fulfillment screens are built against backend E09-T06: the list, the detail with its actions, planning from an order, and read-only shipping profiles. Providers wait for `ADMIN-REQ-2026-11-27-fulfillment-provider-reads`, and returns and claims still wait for E08-T04.

1. [TASK-011: Implement order and fulfillment workflows](../tasks/active/TASK-011-implement-order-and-fulfillment.md)
2. [TASK-012: Implement payment operations](../tasks/completed/TASK-012-implement-payment-operations.md)
3. [TASK-013: Implement system operations views](../tasks/active/TASK-013-implement-system-operations.md)
4. [TASK-039: Chat moderation queue](../tasks/completed/TASK-039-chat-moderation-queue.md) (user decision 2026-12-04, follow-up 8; built in run 18, host e2e passed at 50920f7)

## Dependencies and risks

All tasks depend on TASK-003 and TASK-006. TASK-011 depends on TASK-007 for inventory/location interactions. Verify immutable order-change behavior, financial authorization, provider integration, and workflow retry/idempotency semantics before exposing mutations.

## Exit criteria

- Operational actions reflect confirmed contracts and expose auditable outcomes.
- Financial and recovery actions are protected by backend authorization and clear confirmation/error states.
- Polling and freshness policies are explicit and tested.
