# TASK-009: Implement store configuration

- **Status:** Backlog
- **Priority:** P2
- **Plan:** [Commerce workflows](../../plans/03-commerce-workflows.md)
- **Specification:** [Commerce domains](../../specs/commerce-domains.md)
- **Depends on:** [TASK-003](../completed/TASK-003-build-shared-api-and-test-foundations.md), [TASK-006](../completed/TASK-006-build-responsive-application-shells.md)

## Scope

Implement approved store defaults, currencies/locales, regions/tax configuration, and sales-channel management. Keep security-sensitive API-key operations aligned with IAM ownership and approved secret handling.

## Acceptance criteria

- Settings forms read and update only verified backend-supported fields.
- Save/cancel, validation, and unsaved-change behavior are tested.
- Channel, currency, and locale context updates affect dependent views predictably.
