# TASK-013: Implement system operations

- **Status:** Blocked (2026-11-20). Unchanged on the backend: E11-T03/E11-T05 still wait for epic E13 (workflow contracts).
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

## Backend update (2026-11-20)

The backend processed our six requests on 2026-11-18 ([processing summary](../../backend-api/docs/ADMIN_WEBAPP_REQUESTS_PROCESSING_SUMMARY.md), [ADR-038](../../backend-api/adr/038-admin-client-staff-api-access.md)–041, [admin staff API plan](../../backend-api/plans/admin-staff-api-plan.md)).

- The [admin staff API plan](../../backend-api/plans/admin-staff-api-plan.md) keeps system screens in Wave 4: workflow lists, detail and idempotent retry, plus notifications and search-index status. They wait for E13.
- **Next:** nothing to do until E13 lands.
