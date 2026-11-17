# TASK-008: Implement pricing and promotions

- **Status:** Backlog
- **Priority:** P2
- **Plan:** [Commerce workflows](../../plans/03-commerce-workflows.md)
- **Specification:** [Commerce domains](../../specs/commerce-domains.md)
- **Depends on:** [TASK-003](../completed/TASK-003-build-shared-api-and-test-foundations.md), [TASK-006](../completed/TASK-006-build-responsive-application-shells.md)

## Scope

Implement verified price-list/set, promotion, and campaign workflows, including channel/currency context where supported.

## Acceptance criteria

- Forms and tables use verified schemas, validation rules, and allowed actions.
- Successful mutations refresh affected views and validation errors map to fields or domain messages.
- Monetary values and campaign budget limits are represented using backend-approved precision and semantics.
