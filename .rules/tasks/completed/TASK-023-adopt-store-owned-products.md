# TASK-023: Adopt store-owned products in the catalog screens

- **Status:** Completed 2026-11-26 (created 2026-11-26, split from TASK-008 by the user's choice; activated the same day). Contract read from the [E04-T12 completed brief](../../backend-api/tasks/completed/E04-T12-store-owned-products.md), ADR-047 D4, Catalog SAD §11 and the backend source at mnd-store-api `45d035f`.
- **Priority:** P2
- **Plan:** [Commerce workflows](../../plans/03-commerce-workflows.md)
- **Depends on:** [TASK-007](../completed/TASK-007-implement-catalog-and-inventory.md)
- **Related:** [TASK-008](../completed/TASK-008-implement-pricing-and-promotions.md) slice 1 already explains the `404`/`403` on the variant price routes (`VariantPricesDrawer.jsx`).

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

## Open questions (answered 2026-11-26)

- **Can the store list or the store summary tell a market stall apart?** No, at mnd-store-api `45d035f`. `GET /iam/me` stores are `{storeId, permissions}` (`CurrentIdentityView.StoreAccess`), and `GET /stores/{storeId}` is `StoreSummary(storeId, name, defaultCurrencyCode)`. `Store.kind` (V059) is read only inside the backend (`StoreDirectoryContract.isMarketStall`). Probing `GET /stores/{id}/local-market/stall` is not a signal: it needs `localmarket.read` and answers `404` both for ordinary stores and while the module switch is off. **Decision:** explain the `403` after the fact (done here), and filed [`ADMIN-REQ-2026-11-26-store-kind-in-store-summary`](../../backend-api/input/ADMIN-REQ-2026-11-26-store-kind-in-store-summary.md) (Normal) asking for `kind` on the store summary, so a later task can offer only "Owned by this store" and show shared data read-only in a stall.

## Contract (mnd-store-api `45d035f`)

- `StaffProductCreateRequest.ownerStoreId` (optional, 1–255): the path store, or any active store for a caller admitted by `platform.catalog.manage` (`400` if not active). Another store with only the store code is `403` (`CatalogOwnerGuard.createOwner`). Without it the product is shared, which a `market_stall` cannot create (`403`).
- `StaffProductDetail.ownerStoreId`: the owner, or `null` for shared. Immutable (`Product.ownerStoreId` `updatable = false`); `StaffProductUpdateRequest` has no owner. `StaffProductSummary` (the list) has no owner.
- **Reads are not owner-guarded** (shared reads, ADR-038 D6), so another store's owned product opens normally. Writes to it (product, variants, variant prices, requirements, its items and their levels) answer `404` unless the caller holds the platform code (`CatalogOwnerGuard.owned`/`item`).
- Shared writes from a `market_stall` path store answer `403` with the store code, and succeed with the platform code (`CatalogOwnerGuard.shared`).
- `StaffInventoryItemCreateRequest.variant {productId, variantId, requiredQuantity}` creates an item already linked to an owned variant: the only way a stall creates an item. Not used yet (see follow-ups).

## Built (2026-11-26)

- **Create form** (`ProductForm.jsx`, `utils/product-form.js`): an "Ownership" radio group, "Shared with every store" (default, as before) or "Owned by this store", which sends `ownerStoreId` = the current store. Only the current store is offered; platform staff who need another owner switch store first. The group is not shown when editing.
- **Detail** (`ProductPage.jsx`): a badge in the page actions, "Shared", "Owned by this store" or "Owned by <store>". Another store is named only when the caller belongs to it (its summary is otherwise not readable, so no request is sent and the ID is shown); `useStoreSummaries` is now exported from `@features/storeconfig` for this.
- **Owner rule predicted** (`useCatalogAccess(product)`, `utils/ownership.js`): for another store's owned product the write flags (`canManageCatalog`, `canManageInventory`, `canManagePrices`) count only platform codes. The form is read-only with "This product belongs to another store…", the delete, variant edit/add and inventory actions are not offered, and the prices drawer explains the owner instead of reading prices (`VariantPricesDrawer` `ownedElsewhere`).
- **Reach errors** (`utils/catalog-copy.js` `WRITE_REACH`, `CREATE_PRODUCT_REACH`, `reachOf`; `components/WriteError.jsx`): the wording generalizes the prices drawer's (TASK-008). A `403` names the permission and the stall rule; a `404` names deletion and the owner rule. `WriteError` replaces the generic `ErrorState` in every E04-T12-guarded write form (product, variant, category, collection, inventory item, requirements, the three stock dialogs) and in the prices drawer; `describeFailure` toasts use the same bodies. A shared create refused with `403` says to choose "Owned by this store". Stock locations are not changed (OMS, E09-T08). Stale `404`s keep refreshing the keys (`useCatalogMutation`).

## Verification (2026-11-26)

- `npm run lint` clean; `npm test` 67 files, 504/504 (new: `App.product-owner.test.jsx` 7, `ownership.test.js` 1, `product-form.test.js` +1); `npm run build` clean.
- `npm run test:e2e` 76/76. New case in `e2e/catalog.spec.js` at desktop and phone width: the create form's ownership choice and its body, another store's product read-only with its owner, and a stall `403` on save; no sideways scroll, axe clean. Screenshots reviewed.
- Live (`playwright.live.config.js`, only `e2e/live/product-owner.live.spec.js` with the setup project): 1/1. The owner creates a product owned by `dev_store_main`, the backend echoes `ownerStoreId`, the badge shows, and the product is deleted again. **No phone code spent**: setup reused the stored device state, and product writes need no step-up. The rest of the live suite was not rerun.
- **Not verified live:** the stall `403` and the foreign-owner `404` (the seed has no stall and no second store), and platform staff editing another store's product. Stubbed only.

## Follow-ups (not in this task's scope)

- When the backend answers the `ADMIN-REQ` with a store `kind`: in a stall, offer only "Owned by this store" and render shared categories, collections, products and inventory read-only with the reason.
- **Owned inventory items:** a stall can create inventory items only with the `variant` link on item create (backend E04-T12 decision Q1). The app has no such entry point yet (e.g. "New item for this variant" in the requirements drawer), so a stall cannot stock its own products from the admin app.
- The product list cannot show ownership (`StaffProductSummary` has no owner). Ask the backend only if a list column or filter becomes a need.
