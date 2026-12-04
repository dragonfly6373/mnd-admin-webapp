# Plan 5: Integration and Readiness

## Outcome

Verify cross-domain flows and failure recovery end to end, then resolve release-blocking quality gaps.

## Sequence

1. [TASK-014: Integrate cross-domain recovery flows](../tasks/completed/TASK-014-integrate-cross-domain-recovery.md) (moved to mnd-system-webapp, SYS-031; user decision 2026-12-04)
2. [TASK-015: Verify end-to-end behavior and readiness](../tasks/active/TASK-015-verify-end-to-end-readiness.md)
3. [TASK-021: Production container image](../tasks/completed/TASK-021-production-container-image.md) (completed 2026-11-24; independent of the others)

## Dependencies and risks

TASK-014 depends on the relevant domain workflows (TASK-007, TASK-011, TASK-012, TASK-013). TASK-015 depends on TASK-014 and all route/domain tasks. Recovery controls must be backed by explicit server-supported operations; do not invent retry or payment behavior in the client.

## Exit criteria

- Representative user journeys and failure states pass focused automated checks.
- Accessibility, responsive behavior, authorization expectations, and operational recovery have recorded verification evidence.
- Remaining contract gaps and release blockers are explicit.
