# TASK-001: Verify stack and API contracts

- **Status:** Completed — discovery and source comparison recorded; open decisions remain tracked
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

## Progress and blockers (2026-10-24)

- Verified frontend baseline and stack decision status are recorded in [Platform Architecture](../../specs/platform-architecture.md).
- Backend design docs and partial IAM controller/DTO implementations were compared; documented-versus-implemented routes and response shape are recorded in [Data and API](../../specs/data-and-api.md).
- Role, route, authentication, and security conflicts are recorded in [Identity and Routing](../../specs/identity-and-routing.md).
- `CONTEXT.md` is explicitly labeled as a proposal pending verification.
- No OpenAPI artifact or complete implementation of the proposed feature APIs exists in the backend source inspected. Product/security and frontend stack decisions remain unresolved and must be addressed before dependent implementation; they are recorded as open inputs rather than verified choices.
