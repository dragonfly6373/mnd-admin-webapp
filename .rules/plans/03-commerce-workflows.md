# Plan 3: Commerce Workflows

## Outcome

Deliver the primary merchant management features after shared APIs and authenticated layouts are stable.

## Sequence

1. [TASK-007: Implement catalog and inventory workflows](../tasks/backlog/TASK-007-implement-catalog-and-inventory.md)
2. [TASK-008: Implement pricing and promotion workflows](../tasks/backlog/TASK-008-implement-pricing-and-promotions.md)
3. [TASK-009: Implement store configuration workflows](../tasks/backlog/TASK-009-implement-store-configuration.md)
4. [TASK-010: Implement customer management workflows](../tasks/backlog/TASK-010-implement-customer-management.md)

## Dependencies and risks

Each task depends on TASK-003 and TASK-006. TASK-007 also establishes inventory capabilities used by fulfillment. Confirm route/action permissions, endpoint contracts, and the ownership boundary between catalog and inventory before coding.

## Exit criteria

- Each included page has API-backed loading, success, empty, validation, and error states.
- Mutations use verified contracts and invalidate affected query families.
- High-risk operations and role restrictions match backend policy.
