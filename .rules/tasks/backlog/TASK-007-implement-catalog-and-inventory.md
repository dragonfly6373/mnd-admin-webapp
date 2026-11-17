# TASK-007: Implement catalog and inventory

- **Status:** Backlog
- **Priority:** P2
- **Plan:** [Commerce workflows](../../plans/03-commerce-workflows.md)
- **Specification:** [Commerce domains](../../specs/commerce-domains.md)
- **Depends on:** [TASK-003](../completed/TASK-003-build-shared-api-and-test-foundations.md), [TASK-006](../completed/TASK-006-build-responsive-application-shells.md)

## Scope

Implement the approved product, category, collection, variant, image, stock-level, stock-location, and inventory-adjustment workflows. Include reservation visibility/recovery only where confirmed by the backend.

## Acceptance criteria

- Approved routes and role/action rules match backend policy.
- Lists/details/forms have loading, empty, validation, success, and failure states.
- Stock mutations invalidate affected catalog/inventory queries; reservation expiry offers only supported recovery actions.
