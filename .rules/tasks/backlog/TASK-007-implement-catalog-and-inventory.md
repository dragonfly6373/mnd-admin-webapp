# TASK-007: Implement catalog and inventory

- **Status:** Partly unblocked (2026-11-20). Catalog: backend E04-T08 is approved. Inventory: backend E04-T09 is active, and its first slice (reads) is ready for review but not approved. Start with catalog; add inventory once E04-T09 is approved.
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
