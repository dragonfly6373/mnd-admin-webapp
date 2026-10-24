# TASK-001: Verify stack and API contracts

- **Status:** Backlog
- **Priority:** P0 — prerequisite
- **Plan:** [Foundation and contract discovery](../../plans/01-foundation-and-contract-discovery.md)
- **Specification:** [Platform architecture](../../specs/platform-architecture.md), [Identity and routing](../../specs/identity-and-routing.md), [Data and API](../../specs/data-and-api.md)
- **Depends on:** None

## Scope

Compare the proposed stack and route/API matrix with the actual repository baseline, backend OpenAPI/API documentation, and product/security decisions. Record decisions for React version, TypeScript migration, routing, query/UI state, forms, styling, transport, test/lint tooling, domain boundaries, roles, and API contracts. Do not implement feature behavior.

## Acceptance criteria

- Current baseline and authoritative backend contract sources are recorded.
- Contradictions and missing inputs in `CONTEXT.md` are listed with an owner or explicit unresolved status.
- No endpoint, role rule, or dependency choice is presented as verified without evidence.
