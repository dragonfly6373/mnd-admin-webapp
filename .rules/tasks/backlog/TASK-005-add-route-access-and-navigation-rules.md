# TASK-005: Add route access and navigation rules

- **Status:** Backlog
- **Priority:** P1
- **Plan:** [Identity and application shell](../../plans/02-identity-and-application-shell.md)
- **Specification:** [Identity and routing](../../specs/identity-and-routing.md)
- **Depends on:** [TASK-004](../completed/TASK-004-implement-authentication-lifecycle.md)

## Scope

Implement public/protected nested routes, role-aware route guards, safe return navigation, lazy loading, and route-level error/loading behavior using the agreed router and verified permission matrix.

## Acceptance criteria

- Every approved route has an explicit access rule and correct layout assignment.
- Direct navigation, expired sessions, insufficient roles, and invite-pending access are tested.
- Unauthorized UI behavior does not imply backend authorization has been replaced.
