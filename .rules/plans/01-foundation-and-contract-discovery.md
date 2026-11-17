# Plan 1: Foundation and Contract Discovery

## Outcome

Replace architectural guesswork with validated stack and API decisions, then establish the minimum app structure and shared infrastructure needed by later plans.

## Sequence

1. [TASK-001: Verify stack and API contracts](../tasks/completed/TASK-001-verify-stack-and-api-contracts.md)
2. [TASK-002: Establish app architecture boundaries](../tasks/completed/TASK-002-establish-app-architecture-boundaries.md)
3. [TASK-003: Build shared API and test foundations](../tasks/completed/TASK-003-build-shared-api-and-test-foundations.md)

## Dependencies and risks

TASK-002 depends on TASK-001. TASK-003 depends on TASK-002. Backend OpenAPI or equivalent contract access is a prerequisite for finalizing generated types and feature API clients.

## Exit criteria

- Stack decisions account for current React 19/Vite/JavaScript baseline.
- Backend contract sources and unresolved product/security decisions are recorded.
- App boundaries are enforceable and the selected shared transport/query/testing choices are validated.
