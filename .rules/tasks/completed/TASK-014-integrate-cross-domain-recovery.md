# TASK-014: Integrate cross-domain recovery

- **Status:** Closed as "moved to mnd-system-webapp (SYS-031)" (user decision 2026-12-04, Q8 A: the ADR-002 B scope rule moves cross-domain recovery with the other NEW platform operations). Nothing is built or planned in this app. The earlier ASSUMPTION about the scope rule is confirmed. Store recovery controls (E13-T06) are still unbuilt.
- **Priority:** P3
- **Plan:** [Integration and readiness](../../plans/05-integration-and-readiness.md)
- **Specification:** [Data and API](../../specs/data-and-api.md), [Operations and integration](../../specs/operations-and-integration.md)
- **Depends on:** [TASK-007](../completed/TASK-007-implement-catalog-and-inventory.md), [TASK-011](../active/TASK-011-implement-order-and-fulfillment.md), [TASK-012](../completed/TASK-012-implement-payment-operations.md), [TASK-013](./TASK-013-implement-system-operations.md)

## Scope

Connect approved reservation-expiry, payment-to-order, and payment-to-fulfillment failure/recovery workflows across features using explicit events or query invalidation.

## Acceptance criteria

- Each implemented recovery path is backed by a documented server operation and authorization rule.
- A completed mutation refreshes every affected view without direct cross-feature state mutation.
- Partial failures and retry outcomes are tested, including duplicate submission/idempotency behavior.

## Recheck 2026-12-02 (autopilot run 1)
Stays in backlog: it depends on TASK-013 (backend E13 unchecked) and the TASK-011 writes (E08-T04 unchecked). Nothing documented to integrate.
