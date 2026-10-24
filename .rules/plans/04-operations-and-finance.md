# Plan 4: Operations and Finance

## Outcome

Deliver order, fulfillment, payment, and platform-operations workflows that depend on the foundational and commerce layers.

## Sequence

1. [TASK-011: Implement order and fulfillment workflows](../tasks/backlog/TASK-011-implement-order-and-fulfillment.md)
2. [TASK-012: Implement payment operations](../tasks/backlog/TASK-012-implement-payment-operations.md)
3. [TASK-013: Implement system operations views](../tasks/backlog/TASK-013-implement-system-operations.md)

## Dependencies and risks

All tasks depend on TASK-003 and TASK-006. TASK-011 depends on TASK-007 for inventory/location interactions. Verify immutable order-change behavior, financial authorization, provider integration, and workflow retry/idempotency semantics before exposing mutations.

## Exit criteria

- Operational actions reflect confirmed contracts and expose auditable outcomes.
- Financial and recovery actions are protected by backend authorization and clear confirmation/error states.
- Polling and freshness policies are explicit and tested.
