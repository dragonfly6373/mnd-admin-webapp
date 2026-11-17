# TASK-013: Implement system operations

- **Status:** Blocked (2026-11-17). The backend has no staff API for this domain yet. Waiting on `ADMIN-REQ-2026-11-17-admin-api-inventory.md` §6 (system; backend E11-T03/T05). Discovery: [TASK-007](./TASK-007-implement-catalog-and-inventory.md#discovery-2026-11-17).
- **Priority:** P2
- **Plan:** [Operations and finance](../../plans/04-operations-and-finance.md)
- **Specification:** [Operations and integration](../../specs/operations-and-integration.md)
- **Depends on:** [TASK-003](../completed/TASK-003-build-shared-api-and-test-foundations.md), [TASK-005](../completed/TASK-005-add-route-access-and-navigation-rules.md), [TASK-006](../completed/TASK-006-build-responsive-application-shells.md)

## Scope

Implement approved dashboard summaries, workflow monitoring, search-index status, and notifications, including server-supported workflow recovery controls.

## Acceptance criteria

- Polling/freshness behavior is explicit and does not overload the backend.
- Failed workflow diagnostics distinguish known state from unavailable data.
- Retry/recovery is available only for authorized operations with verified idempotency/checkpoint semantics.
