# TASK-026: Adopt the store kind (standard or market stall) in the admin app

- **Status:** Completed 2026-11-27 (scope confirmed by the user; the live spec was written but not run, see Verification). Created 2026-11-27 from the TASK-025 recheck, at the user's choice to keep it separate.
- **Priority:** P2
- **Plan:** [Commerce workflows](../../plans/03-commerce-workflows.md)
- **Depends on:** [TASK-023](../completed/TASK-023-adopt-store-owned-products.md), [TASK-024](../completed/TASK-024-create-owned-inventory-items.md), [TASK-009](../completed/TASK-009-implement-store-configuration.md), [TASK-022](../completed/TASK-022-implement-local-market-administration.md)

## Why

Backend [E03-T15](../../backend-api/tasks/completed/E03-T15-store-kind-in-store-summary.md) (approved 2026-11-27, mnd-store-api `338ce6e`/`8875d93`) answers `ADMIN-REQ-2026-11-26-store-kind-in-store-summary`: `GET /stores/{storeId}` returns `kind: "standard" | "market_stall"` for any member (never null). `/iam/me` is unchanged. The stall guard binds only the store code, so a stall member who also holds a platform code may still write shared resources: decide from `kind` **and** platform grants. Treat an unknown `kind` as `standard` for rendering; the server still decides.

## Candidate scope (as drafted)

- Read `kind` from the store summary the shell already loads (`fetchStoreSummary`, `storeconfig`) and export it for other features.
- Catalog and inventory in a stall without platform codes: offer only "Owned by this store" on product create, show shared products and items read-only, lead with "New item for this variant" and hide the standalone "New inventory item" and the shared items in the link picker (TASK-023/TASK-024 follow-ups). Keep `WriteError` for the `403` the server still sends.
- Store settings in a stall: the default region, sales channel and stock location are read-only (backend E03-T12 OD6 `403`, checked before the step-up).
- `/settings/stall`: use `kind` instead of treating a `404` as "not a market stall" (TASK-022).

## Decisions (2026-11-27, the user's answers)

- **Scope:** all four drafted areas (catalog and inventory, settings defaults, `/settings/stall` detection), **plus sales channels**: the backend ignores `store.sales_channels.manage` in a stall (E03-T12 OD5, `SalesChannelStaffService.requireManage`), so channel writes are read-only there without `platform.sales_channels.manage`.
- **Stall profile nav:** hidden in a standard store. The route still answers when opened directly and says "not a market stall" without a request.
- **Item link picker:** item summaries have no owner, so shared items cannot be left out. In a stall the drawer leads with "New item for this variant" and says only items made for this store's products can be linked; a mismatch still shows the backend's `400`. No `ADMIN-REQ`.

## Contract (mnd-store-api `e277056`)

- `GET /stores/{storeId}` → `StoreSummary { storeId, name, defaultCurrencyCode, kind }`, `kind` = `standard` | `market_stall`, never null (E03-T15, OD3-A), any member.
- Stall guard (`CatalogOwnerGuard.shared`): a shared write through the store code from a `market_stall` path store is `403`, unless the principal holds the service's platform code (MFA-effective). Codes: products, variants, categories, collections `platform.catalog.manage` (`CatalogStaffProductWriteService`, `CatalogStaffWriteService.requireSharedManage`); items, stock levels, variant links `platform.inventory.manage` (`InventoryStaffWriteService`); variant prices `platform.pricing.manage` (`CatalogStaffVariantPriceService`).
- Owned resources: the owning store's code passes in a stall too. An item's owner comes from its live links and is in no DTO (`StaffInventoryItemSummary`/`Detail`), so item edits and stock levels in a stall cannot be predicted; only a standalone item create is always shared.
- Sales channels (`SalesChannelStaffService.requireManage`): in a stall the store code does not count; `platform.sales_channels.manage` still does. Reads unchanged.
- Settings (`StoreSettingsService.requireStallDefaultsUnchanged`): a `PATCH` that names `defaultRegionId`, `defaultSalesChannelId` or `defaultLocationId` in a stall is `403` before the step-up, whoever calls. No platform bypass (the settings write has no platform path).

## Acceptance criteria

- Stall-only controls follow `kind` plus platform grants; an unknown `kind` renders as `standard`.
- Stubbed Vitest and Playwright coverage for a stall and a standard store. A live case only if it needs no phone code.

## Built (2026-11-27)

- **Store kind in the store context** (`storeconfig`): `useStoreSummary(storeId)` (`useStoreSummaries.js`, same key and stale time as the header's names) feeds `StoreProvider`, so `useCurrentStore()` now has `kind` (`StoreKind`, `null` while loading or when the summary cannot be read), `kindPending` and `isMarketStall`. `storeKindOf` (`utils/store-kind.js`) renders any value other than `market_stall` as `standard`. `StoreKind` is exported for routes and tests.
- **Navigation:** a route entry may carry `storeKind`; `navigationFor(evaluate, layout, { storeKind })` lists it only in a store of that kind (an unknown kind lists none). `/settings/stall` has `storeKind: market_stall`, so a standard store no longer lists "Stall profile". The route still answers when opened directly.
- **Stall profile** (`StallProfilePage.jsx`): waits for the kind; a standard store gets "This store is not a market stall" without a request (`useStallProfile(storeId, { enabled })`). In a stall a `404` is "The stall profile is not available" plus `MODULE_OFF`. Without a kind (the summary failed) the old behaviour stays: read, and a `404` names both causes.
- **Catalog and inventory** (`useCatalogAccess`): in a stall, a shared product's `canManageCatalog`/`canManageInventory`/`canManagePrices` need the platform code (`stallShared`). New flags: `canManageSharedCatalog` (categories, collections, a shared create) and `canCreateSharedItem` (an unlinked item), each "not a stall, with the store code; or the platform code". Effects:
  - Product create in a stall without `platform.catalog.manage`: "Shared with every store" is disabled and "Owned by this store" is chosen (`ProductForm ownedOnly`, `toProductDraft(product, { ownedOnly })`); the page waits for the kind so the choice is not reset under the user.
  - A shared product in a stall: read-only with `STALL_READ_ONLY.product`, no delete, no variant edits. The prices drawer says why and sends no read (`stallShared`, the price read is stall-guarded too). The "Inventory items" row action is not offered (as without `inventory.manage`).
  - The stall's own product: the links drawer shows `STALL_READ_ONLY.links` and puts "New item for this variant" before the picker.
  - Categories and collections: read-only; the "View only" alert names the stall rule when the store code is held.
  - Inventory items: no "New inventory item"; an info alert points to the linked create (`STALL_READ_ONLY.items`).
  - Unchanged: item edits and stock levels (the item's owner is in no DTO), stock locations (stall guard is backend E09-T08). `WriteError` still explains every `403` the server sends.
- **Store settings** (`StoreSettingsPage.jsx`): in a stall the three checkout defaults are disabled with `STALL_DEFAULTS`, and the default-location check is skipped, because a stale saved location would otherwise block a currency or locale change the stall can make.
- **Sales channels** (`SalesChannelsPage.jsx`): in a stall the store code does not count; `platform.sales_channels.manage` still does. The "View only" alert names the stall rule.
- **Test helpers:** `storeSummary(storeId, { name, kind })` in `render-app.jsx` and `e2e/support/backend.js` (default `standard`); `renderApp({ storeKinds })`, `backend.signedInWith(ids, { storeKinds })`.

## Verification (2026-11-27)

- `npm run lint` clean; `npm run build` OK.
- `npm test`: 71 files, 543 tests passed. New: `store-kind.test.js` (3), `App.store-kind.test.jsx` (13: owned-only create, platform create still shared, shared product read-only with no price read, platform edits, the owned links drawer order, a standard store unchanged, categories and collections, inventory pointer, unknown kind, settings defaults with a locale-only save body `{ addLocales }` through the step-up, standard settings, sales channels with and without the platform code), `route-table.test.js` (store-kind nav), `App.localmarket.test.jsx` (standard store sends no request, unknown kind, stall `404`, summary failure). axe on each new screen.

- `npm run test:e2e` 86/86. New `e2e/store-kind.spec.js` at desktop and phone width: the stall's owned-only create, a shared product read-only, the owned links drawer leading with "New item for this variant", the inventory pointer, read-only checkout defaults and sales channels with the stall profile listed, and a standard store that lists no stall profile and sends no profile request. `e2e/localmarket.spec.js` now signs in to a stall for the profile. No sideways scroll, axe clean; screenshots reviewed (drawer viewport-only).
- **Live: written, not run.** `e2e/live/store-kind.live.spec.js` reads only (the seeded store's summary is `kind: "standard"`, no stall profile entry, defaults editable, the shared choice open); it spends **no phone code** and writes no rows. It was not run in this session: reading `DEV_IDP_TEST_USER_PASSWORD` from the Keycloak container was not permitted here. Run it with `DEV_IDP_TEST_USER_PASSWORD="$(docker exec java-store-keycloak printenv DEV_IDP_TEST_USER_PASSWORD)" npx playwright test -c playwright.live.config.js e2e/live/store-kind.live.spec.js`. The seed has no stall, so the stall side is stubbed only.

## Follow-ups (not in this task's scope)

- A shared product's "Inventory items" drawer is not offered to a stall without `platform.inventory.manage` (as without `inventory.manage`); a read-only links view would need the drawer to support it.
- Inventory item owners: no DTO carries them, so the picker, item edits and stock levels still explain the stall `403` after the fact. Ask the backend only if this becomes a real problem.
- Stock locations: the stall guard is backend E09-T08 (not built); revisit then.
- Backend E08-T17 (`5739dd2`) adds `fulfillmentMode` and `buyerNote` (with `customer.contact.read`) to the staff order detail: a TASK-011 candidate.
