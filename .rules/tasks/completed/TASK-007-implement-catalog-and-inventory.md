# TASK-007: Implement catalog and inventory

- **Status:** Completed (2026-11-21). Follow-up: prefill the variant inventory-links editor once `ADMIN-REQ-2026-11-20-variant-inventory-links-read` is accepted (D4).
- **Priority:** P2
- **Plan:** [Commerce workflows](../../plans/03-commerce-workflows.md)
- **Specification:** [Commerce domains](../../specs/commerce-domains.md)
- **Depends on:** [TASK-003](../completed/TASK-003-build-shared-api-and-test-foundations.md), [TASK-006](../completed/TASK-006-build-responsive-application-shells.md), [TASK-020](../completed/TASK-020-adopt-current-identity-and-store-context.md)

## Scope

Implement the approved product, category, collection, variant, image, stock-level, stock-location, and inventory-adjustment workflows. Include reservation visibility/recovery only where confirmed by the backend.

## Acceptance criteria

- Approved routes and role/action rules match backend policy.
- Lists/details/forms have loading, empty, validation, success, and failure states.
- Stock mutations invalidate affected catalog/inventory queries; reservation expiry offers only supported recovery actions.

## Discovery (2026-11-17)

Backend source at `mnd-store-api` `8b3ece5`, `modules/catalog/api`, plus the backend roadmap (`.rules/backend-api/tasks/completed/04-catalog-inventory.md`).

**What exists.**
- `GET /products?channelId=&categoryId=&collectionId=&page=&limit=` and `GET /categories?channelId=&page=&limit=` (`CatalogReadController`). Both are open to any human session, but they are a **storefront read model**: only `status = published`, non-deleted products in one sales channel, sorted by title. Each item carries categories, images, options and variants (`ProductCatalogItem`).
- `GET /inventory?locationId=` is `SECRET_API_KEY` only (already marked unavailable in TASK-005).

**What does not exist.** Product detail by ID, drafts or unpublished products, create/update/delete for products, variants, options, images or categories, collections, stock locations, inventory adjustments, and reservation inspection or recovery. Catalog epic E04 shipped read models and reservations only.

**Extra blocker.** Both reads require a `channelId`, but the admin app cannot list channels: `/sales-channels` is secret-key-only (`ADMIN-REQ-2026-11-17-human-session-admin-endpoints`), and `/store-context/channels` accepts publishable keys only.

**Other domains** (checked to choose what comes next):
- **No admin APIs.** Orders and fulfillment have no list or detail endpoints (OMS has only a carrier webhook). Customer endpoints are self-service (`requireCustomerOwner`), with no list. Workflows, notifications and search are absent (backend epic E11 is unstarted). Payments has commands only.
- **Real store-scoped admin APIs** (ADR-028 permissions) exist only for **feedback**: review moderation and reports, replies, and the store-survey lifecycle and results. They are not in the admin route table, and they need a `storeId` the app cannot discover without `GET /iam/me`.

## Decision (2026-11-17, user-approved)

Request the APIs and work on the design track meanwhile. TASK-007 to TASK-013 are parked as blocked on `.rules/backend-api/input/ADMIN-REQ-2026-11-17-admin-api-inventory.md`, which also serves as the admin client's input to backend E11-T01. No mock-driven domain screens. Resume each task when its section of the request is accepted (check `adr/INDEX.md` if the input file disappears).

## Backend update (2026-11-20)

The backend processed our six requests on 2026-11-18 ([processing summary](../../backend-api/docs/ADMIN_WEBAPP_REQUESTS_PROCESSING_SUMMARY.md), [ADR-038](../../backend-api/adr/038-admin-client-staff-api-access.md)–041, [admin staff API plan](../../backend-api/plans/admin-staff-api-plan.md)).

- **Catalog: available.** [E04-T08](../../backend-api/tasks/completed/E04-T08-staff-catalog.md) (approved 2026-11-20, V050): staff product list (all statuses), detail, product and variant writes, categories, collections, under `/stores/{storeId}/…`, with `catalog.read`/`catalog.manage` or the platform equivalents. Products are **shared across stores** ([ADR-038](../../backend-api/adr/038-admin-client-staff-api-access.md) D6, user decision Q1); write codes default to `owner` only. Image upload is not included (no object storage yet).
- **Inventory: in progress.** [E04-T09](../../backend-api/tasks/active/E04-T09-staff-inventory.md) (active, S1 ready for review): stock locations, levels (`GET /stores/{s}/inventory-levels`), adjustments with reasons, reservations (read), with `inventory.read`/`inventory.manage`. The key-only `GET /inventory` is not widened.
- **Channel blocker resolved:** staff can list channels through `GET /stores/{storeId}/sales-channels` (E03-T11).
- **Next:** at activation, read the E04-T08 brief for the exact routes and payloads and replace the 2026-11-17 discovery. Needs TASK-020 for store IDs and permissions.

## Activation and contract check (2026-11-20)

Backend `mnd-store-api` at `d2e6085`: `CatalogStaffController`, `InventoryStaffController` (catalog module), `StockLocationStaffController` (oms) and their DTOs; briefs [E04-T08](../../backend-api/tasks/completed/E04-T08-staff-catalog.md) and [E04-T09](../../backend-api/tasks/completed/E04-T09-staff-inventory.md); [catalog SAD](../../backend-api/docs/02-3_SAD_Product_Management.md) §3.4–§3.5. This replaces the 2026-11-17 discovery above.

**Permissions.** Catalog reads `catalog.read` (store: owner, manager) or `platform.catalog.read`; writes `catalog.manage` (owner) or `platform.catalog.manage`. Inventory and stock locations: `inventory.read` (owner, manager, warehouse) or `platform.inventory.read`; writes `inventory.manage` (owner) or `platform.inventory.manage`. `.manage` does not imply `.read`. No step-up on any of these writes (E04-T08 OD3-A, E04-T09 OD4-A). Platform codes need MFA (backend).

**Routes used** (all `/stores/{storeId}/…`, page zero-based, `limit` ≤ 100, `meta` = `{ total, page, limit }`):
- Products: `GET|POST /products` (filters `status`, `q`, `categoryId`, `collectionId`, `salesChannelId`), `GET|PATCH|DELETE /products/{id}`; variants `POST /products/{id}/variants`, `PATCH|DELETE …/variants/{variantId}`.
- Categories: `GET|POST /categories` (`parentCategoryId`, `q`), `GET|PATCH|DELETE /categories/{id}`; `parentCategoryId: ""` moves to the root. Collections: `GET|POST /collections` (`q`), `GET|PATCH|DELETE /collections/{id}`.
- Inventory items: `GET|POST /inventory-items` (`q`, `locationId`), `GET|PATCH|DELETE /inventory-items/{id}`; levels `POST /inventory-items/{id}/levels`, `PATCH …/levels/{locationId}` (incoming only); adjustments `GET|POST …/levels/{locationId}/adjustments`; `GET /inventory-levels` (`locationId` and/or `inventoryItemId`); `GET /reservations` (path store's only; `status`, `locationId`, `inventoryItemId`, `lineItemId`); `PUT /products/{p}/variants/{v}/inventory-items`.
- Stock locations: `GET|POST /stock-locations` (`q`), `GET|PATCH /stock-locations/{id}`. No delete.

**Not offered by the backend** (so not in the UI): image upload (https URLs only), tag/type vocabularies (no list route: tag and type IDs are shown, not edited), price sets (TASK-008), reservation writes, stock-location deletion, bulk edits/CSV.

## Plan (2026-11-20)

- **S1 catalog:** `Access.any` (store code or platform equivalent) in iam; products list/detail/create/edit/delete with images, options, categories, collection, sales channels; variants drawer; categories tree; collections.
- **S2 inventory:** inventory items list/detail/create/edit/delete; levels per item and per location; initialize level, incoming, adjustments with reason and history; reservations (read-only); stock locations list/create/edit; variant inventory requirements.

## Implementation (2026-11-20/21)

**Routes** (`src/app/routes/route-table.js`; access = store code in some store **or** the platform code, via the new `Access.any` rule in iam):
- Catalog (`catalog.read` | `platform.catalog.read`): `/catalog/products`, `/catalog/products/:id`, `/catalog/categories`, `/catalog/collections`; `/catalog/products/new` needs `catalog.manage` | `platform.catalog.manage`.
- Inventory (`inventory.read` | `platform.inventory.read`): `/inventory/items`, `/inventory/items/:id`, `/inventory/stock-levels`, `/inventory/locations` (no longer `unavailable`), `/inventory/reservations` (new).
- Pages check the write codes in the **current** store (`useCatalogAccess`); without them they render read-only (no write buttons, form fieldset disabled, "View only." note).

**Built** (`src/features/catalog/`, which includes inventory per RULES §8):
- Products: list (status, search, category, collection, channel filters in the URL); one-form create/edit (details, image URLs with thumbnail and "show first", collection, categories and sales channels as multi-pickers, options, shipping/customs); delete with the backend's reservation `409` explained. Variants: add/edit drawer (codes, option values, inventory flags, dimensions), delete.
- Categories: tree (`TreeView`) with a detail card; create, add subcategory, edit/move (parents that would make a cycle or exceed 10 levels are not offered), delete (disabled while it has children). Collections: list, search, create/edit/delete, link to their products.
- Inventory items: list (search, "stocked at"), create/edit drawer, delete; detail with levels per location (adjust stock, set incoming, stock history), "stock at a new location", and the variants that use the item.
- Stock levels per location; stock locations (create/edit with optional address; no delete exists); reservations of the current store (read-only, default `active`, "past expiry" flag).
- Variant inventory items: `PUT …/variants/{id}/inventory-items` editor from the product page (`inventory.manage`).
- Shared: `ChipList` widget (`common/components/ui`, with axe test); `useSalesChannels` exported from storeconfig; a `fieldset--plain` style modifier; 6 icons.

**Decisions**
- D1: Quantities are exact decimals, validated client-side and sent as strings (Jackson reads them as `BigDecimal`); never through floating point.
- D2: Adjustments are entered as add/remove + a positive amount; the stocked quantity on screen is always sent as `expectedStockedQuantity`, so a change from a stale screen gets `409` and the item reloads (backend OD6-A). An over-reserving result is warned before saving and flagged after.
- D3: Stock writes invalidate `inventoryKeys.all`; catalog category/collection writes invalidate `catalogKeys.all`; product and variant writes invalidate the product detail and lists (and inventory details on delete). Stock-location writes also invalidate storeconfig's location keys (exported `storeconfigKeys`).
- D4: The variant-links editor cannot show the current links: the backend has no read for them, and `PUT` replaces them all. The drawer starts from the links last saved in this browser session (or empty) and warns. Requested: `.rules/backend-api/input/ADMIN-REQ-2026-11-20-variant-inventory-links-read.md` (High). **Follow-up:** when accepted, prefill the drawer from it.
- D5: Product types and tags are shown as IDs and not edited (no vocabulary list route, backend E04-T08 OD7-A). Images are https URLs only (no upload, OD4-A). Price sets belong to TASK-008.
- D6: A created product opens its page only after the render that releases the unsaved-changes guard (found by the integration test: a fast response navigated while the guard still held).
- D7: Categories load page by page up to 1,000 for the tree and pickers; beyond that a warning says how many are shown.

**Verification (2026-11-21)**
- `npm run lint`: clean. `npm test`: 44 files, 357 tests passed (new: `App.catalog.test.jsx` 15 integration tests through the real router and guards; `product-form`, `category-tree`, `inventory-form` unit tests; `Access.any`; `ChipList` with axe; route-table and route tests updated). `npm run build`: no Sass errors or warnings. `npm run design:build` run; design-sync test passes.
- `npx playwright test e2e/catalog.spec.js`: 4 passed (desktop and phone): product editor and inventory item page have no sideways scroll, the adjust dialog fits the viewport, axe (contrast included) clean. Screenshots reviewed; fixed an extra box from wrapper fieldsets and secondary lines in table cells running together.
- Not verified against a live backend (contracts read from `mnd-store-api` source at `d2e6085`).
