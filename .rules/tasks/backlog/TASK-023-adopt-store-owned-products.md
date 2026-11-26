# TASK-023: Adopt store-owned products in the catalog screens

- **Status:** Backlog (created 2026-11-26, split from TASK-008 by the user's choice). Unblocked: backend E04-T12 is approved (2026-11-25, checked at mnd-store-api `d03e7fa`). Read the contract from the [E04-T12 completed brief](../../backend-api/tasks/completed/E04-T12-store-owned-products.md) and the backend source at activation, not from this summary.
- **Priority:** P2
- **Plan:** [Commerce workflows](../../plans/03-commerce-workflows.md)
- **Depends on:** [TASK-007](../completed/TASK-007-implement-catalog-and-inventory.md)
- **Related:** [TASK-008](../active/TASK-008-implement-pricing-and-promotions.md) slice 1 already explains the `404`/`403` on the variant price routes (`VariantPricesDrawer.jsx`).

## Scope

Bring the catalog and inventory screens (TASK-007) in line with backend E04-T12 (ADR-047 D4):
- `ownerStoreId` on staff product create (only the acting store itself, or any store for platform staff; another store ID is `403`) and on the product detail (`null` = shared). It is immutable after create.
- Show whether a product is owned by the current store or shared.
- A write to another store's owned product (product, variants, inventory-item links, stock levels) answers `404`. Explain it as "owned by another store or deleted", and refresh as for any stale `404`.
- Every shared catalog and inventory write (product, variant, category, collection, inventory item, stock level, requirements) answers `403` with a `WARNING` when the acting store is a `market_stall`, even with the store code. The app cannot tell a stall from `/iam/me` (no `kind`; see RULES §8 local market), so the screens must explain the `403` rather than predict it.

## Acceptance criteria

- Create offers "owned by this store" versus shared, as the contract allows, and the body is checked against the backend DTO.
- The product detail shows ownership. Write failures from the owner and stall rules show a specific explanation, not a generic error.
- Stubbed Vitest and Playwright coverage. A live case only if the seed or the API can create the data without spending phone codes.

## Open questions (for activation)

- Can the store list or the store summary tell a market stall apart, so the screens can say up front that shared writes are refused? If not, decide whether to file an `ADMIN-REQ`.
