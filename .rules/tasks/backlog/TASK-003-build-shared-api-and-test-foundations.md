# TASK-003: Build shared API and test foundations

- **Status:** Backlog
- **Priority:** P0
- **Plan:** [Foundation and contract discovery](../../plans/01-foundation-and-contract-discovery.md)
- **Specification:** [Data and API](../../specs/data-and-api.md)
- **Depends on:** [TASK-002](./TASK-002-establish-app-architecture-boundaries.md)

## Scope

Implement the verified shared response types, transport configuration, query-client/provider setup, error boundaries, and focused test harness selected during discovery. Keep feature endpoints out of this shared layer.

## Acceptance criteria

- Shared types match authoritative API contracts.
- Authentication/header and error behavior are configurable, testable, and avoid exposing secret credentials in browser code.
- `401`, `403`, `422`, server, and network failures have focused tests and no React hooks are called outside React.
- A representative query and mutation demonstrate cache-key/invalidation conventions.
