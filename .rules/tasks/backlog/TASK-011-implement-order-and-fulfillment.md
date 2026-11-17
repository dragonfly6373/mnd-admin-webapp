# TASK-011: Implement order and fulfillment

- **Status:** Blocked (2026-11-17). The backend has no staff API for this domain yet. Waiting on `ADMIN-REQ-2026-11-17-admin-api-inventory.md` §4 (orders and fulfillment); also needs TASK-007. Discovery: [TASK-007](./TASK-007-implement-catalog-and-inventory.md#discovery-2026-11-17).
- **Priority:** P2
- **Plan:** [Operations and finance](../../plans/04-operations-and-finance.md)
- **Specification:** [Operations and integration](../../specs/operations-and-integration.md)
- **Depends on:** [TASK-003](../completed/TASK-003-build-shared-api-and-test-foundations.md), [TASK-006](../completed/TASK-006-build-responsive-application-shells.md), [TASK-007](./TASK-007-implement-catalog-and-inventory.md)

## Scope

Implement order list/detail, versioned order changes, returns, claims, fulfillment queue, labels, and shipping/provider assignment only for verified supported operations.

## Acceptance criteria

- Historical order state is not mutated by client-side shortcuts; change history and mutation results remain auditable.
- High-impact actions have validated inputs, explicit confirmation where required, and role checks.
- Fulfillment interactions respect stock/location and backend lifecycle rules.
