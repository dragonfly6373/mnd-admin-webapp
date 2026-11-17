# TASK-012: Implement payment operations

- **Status:** Blocked (2026-11-17). The backend has no staff API for this domain yet. Waiting on `ADMIN-REQ-2026-11-17-admin-api-inventory.md` §5 (payments). Discovery: [TASK-007](./TASK-007-implement-catalog-and-inventory.md#discovery-2026-11-17).
- **Priority:** P2
- **Plan:** [Operations and finance](../../plans/04-operations-and-finance.md)
- **Specification:** [Operations and integration](../../specs/operations-and-integration.md)
- **Depends on:** [TASK-003](../completed/TASK-003-build-shared-api-and-test-foundations.md), [TASK-006](../completed/TASK-006-build-responsive-application-shells.md)

## Scope

Implement verified payment-session monitoring, capture/refund actions, and blockchain transaction views if approved for scope.

## Acceptance criteria

- Every financial action uses verified authorization, amount/currency rules, and backend-supported confirmation semantics.
- Outcomes, failures, and pending states are displayed distinctly and auditable.
- Blockchain status/confirmation and any top-up/downscale flow match confirmed contracts; unsupported controls are omitted.
