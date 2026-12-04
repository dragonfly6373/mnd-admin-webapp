# TASK-014: Integrate cross-domain recovery

- **Status:** Backlog. Run 23: NOT buildable here. Cross-domain recovery is named in the scope rule (user decision 2026-12-03, ADR-002 B): NEW platform operations are built in mnd-system-webapp. **ASSUMPTION (needs user confirmation):** that rule moves this task there as it moved TASK-035 and TASK-036 (the user's note named those two only); see open question in `.rules/specs/ADMIN_OPEN_QUESTIONS_2026-12-04.md`. The store side is still unbuilt (E13-T06 recovery controls: notification retry, search reindex).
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
