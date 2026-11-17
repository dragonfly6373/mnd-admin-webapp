# TASK-015: Verify end-to-end readiness

- **Status:** Backlog
- **Priority:** P3
- **Plan:** [Integration and readiness](../../plans/05-integration-and-readiness.md)
- **Specification:** All specifications under [`../../specs/`](../../specs/)
- **Depends on:** [TASK-004](../active/TASK-004-implement-authentication-lifecycle.md), [TASK-005](./TASK-005-add-route-access-and-navigation-rules.md), [TASK-006](./TASK-006-build-responsive-application-shells.md), [TASK-007](./TASK-007-implement-catalog-and-inventory.md), [TASK-008](./TASK-008-implement-pricing-and-promotions.md), [TASK-009](./TASK-009-implement-store-configuration.md), [TASK-010](./TASK-010-implement-customer-management.md), [TASK-011](./TASK-011-implement-order-and-fulfillment.md), [TASK-012](./TASK-012-implement-payment-operations.md), [TASK-013](./TASK-013-implement-system-operations.md), [TASK-014](./TASK-014-integrate-cross-domain-recovery.md)

## Scope

Run the agreed focused/unit, route/access, contract, accessibility, responsive, and end-to-end checks against the delivered scope; capture remaining gaps and release blockers.

## Acceptance criteria

- Critical user journeys and denied/expired/error paths pass automated checks.
- Build, lint, and test commands pass for the agreed supported configuration.
- Accessibility and responsive checks have recorded evidence.
- Any unmet requirement or unavailable backend contract remains documented as a blocker, not marked complete.
