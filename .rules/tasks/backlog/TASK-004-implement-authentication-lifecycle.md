# TASK-004: Implement authentication lifecycle

- **Status:** Backlog
- **Priority:** P1
- **Plan:** [Identity and application shell](../../plans/02-identity-and-application-shell.md)
- **Specification:** [Identity and routing](../../specs/identity-and-routing.md)
- **Depends on:** [TASK-003](./TASK-003-build-shared-api-and-test-foundations.md)

## Scope

Implement login, MFA, refresh/session expiry, logout, and invite-completion state using the verified backend contracts. Keep access tokens in memory if confirmed; use only the backend-supported secure refresh mechanism.

## Acceptance criteria

- Anonymous, MFA-pending, authenticated, expired, logged-out, and invite-pending transitions are covered by focused tests.
- Refresh and logout failures are surfaced safely without redirect loops or stale authenticated UI.
- No credentials or access tokens are persisted to browser storage unless an approved security decision explicitly requires it.
