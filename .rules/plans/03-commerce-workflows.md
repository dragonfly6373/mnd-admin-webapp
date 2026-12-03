# Plan 3: Commerce Workflows

## Outcome

Deliver the primary merchant management features after shared APIs and authenticated layouts are stable.

## Sequence

**Status (2026-11-20):** The backend accepted our requests (see [Plan README](./README.md)). Re-sequenced by readiness:

1. [TASK-020: Adopt current identity and store context](../tasks/completed/TASK-020-adopt-current-identity-and-store-context.md). **Completed** 2026-11-20, prerequisite for all store-scoped screens.
2. [TASK-009: Implement store configuration workflows](../tasks/completed/TASK-009-implement-store-configuration.md). **Completed** 2026-11-20 (settings, summary, sales channels; API keys deferred).
3. [TASK-007: Implement catalog and inventory workflows](../tasks/completed/TASK-007-implement-catalog-and-inventory.md). **Completed** 2026-11-21 (products, variants, categories, collections, inventory items, levels and adjustments, stock locations, reservations; follow-up: `ADMIN-REQ-2026-11-20-variant-inventory-links-read`).
4. [TASK-008: Implement pricing and promotion workflows](../tasks/completed/TASK-008-implement-pricing-and-promotions.md). Slice 1 (variant prices) delivered 2026-11-26 against backend E04-T13; slice 2 (price lists, promotions, campaigns, budgets) built 2026-12-02 against E05-T11 (approved 2026-12-01); the task closes after the host e2e run. The E04-T12 store-owned-products follow-up is [TASK-023](../tasks/completed/TASK-023-adopt-store-owned-products.md) (completed 2026-11-26). Backend ADR-052 (2026-11-24) maps the task to E04-T13 (variant prices) and E05-T11 (price lists, promotions, campaigns, budgets), both after E02-T22 adds `pricing.manage` (see the task).
- [TASK-025: Check currency inputs against canonical upper-case codes](../tasks/completed/TASK-025-check-currency-codes-against-adr-065.md). **Completed** 2026-11-27 (backend ADR-065, E03-T14).
- [TASK-026: Adopt the store kind](../tasks/completed/TASK-026-adopt-store-kind.md). **Completed** 2026-11-27 against backend E03-T15: stall-only controls follow `kind` plus platform grants.
5. [TASK-010: Implement customer management workflows](../tasks/completed/TASK-010-implement-customer-management.md). **Completed** 2026-11-23 (customer list and detail, customer groups and membership, field-policy editor) against backend E06-T12 and E06-T07; live-backend check carried to TASK-015.

- [TASK-038: Order returns inspection](../tasks/completed/TASK-038-order-returns-inspection.md). Built 2026-12-03 (run 17) against the store-api returns routes (decision 26d); host e2e pending.

## Dependencies and risks

Each task depends on TASK-003 and TASK-006, and the store-scoped ones on TASK-020. Staff routes are under `/stores/{storeId}/…`, not the flat paths in `CONTEXT.md`. Products, price lists, promotions, stock locations and sales channels are shared across stores, and their writes default to `owner` only (backend ADR-038 D6). TASK-007 also establishes inventory capabilities used by fulfillment. Confirm route/action permissions, endpoint contracts, and the ownership boundary between catalog and inventory before coding.

## Exit criteria

- Each included page has API-backed loading, success, empty, validation, and error states.
- Mutations use verified contracts and invalidate affected query families.
- High-risk operations and role restrictions match backend policy.
