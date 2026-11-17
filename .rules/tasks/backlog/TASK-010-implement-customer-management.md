# TASK-010: Implement customer management

- **Status:** Backlog
- **Priority:** P2
- **Plan:** [Commerce workflows](../../plans/03-commerce-workflows.md)
- **Specification:** [Commerce domains](../../specs/commerce-domains.md)
- **Depends on:** [TASK-003](../completed/TASK-003-build-shared-api-and-test-foundations.md), [TASK-006](../completed/TASK-006-build-responsive-application-shells.md)

## Scope

Implement customer list/detail/address and customer-group workflows using confirmed contracts and data-access permissions.

## Acceptance criteria

- PII is shown only to approved roles and follows the product's masking/access requirements.
- Search, pagination, detail loading, empty/error states, and approved mutations are tested.
- Customer changes invalidate affected customer and group views.
