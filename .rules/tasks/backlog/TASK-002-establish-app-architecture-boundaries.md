# TASK-002: Establish app architecture boundaries

- **Status:** Backlog
- **Priority:** P0
- **Plan:** [Foundation and contract discovery](../../plans/01-foundation-and-contract-discovery.md)
- **Specification:** [Platform architecture](../../specs/platform-architecture.md)
- **Depends on:** [TASK-001](../completed/TASK-001-verify-stack-and-api-contracts.md)

## Scope

Create the agreed app/common/feature structure, configure aliases and selected language/build conventions, and enforce feature public APIs and one-way shared-layer imports using the selected tooling.

## Acceptance criteria

- The agreed directory boundaries exist without unrelated starter behavior being silently discarded.
- Valid imports build; representative prohibited deep cross-feature and common-to-feature imports fail lint/build checks.
- The structure and enforcement rules are documented and use confirmed stack decisions.
