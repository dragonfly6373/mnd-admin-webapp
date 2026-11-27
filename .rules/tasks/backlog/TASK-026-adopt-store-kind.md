# TASK-026: Adopt the store kind (standard or market stall) in the admin app

- **Status:** Backlog, ready (created 2026-11-27 from the TASK-025 recheck, at the user's choice to keep it separate). Not started.
- **Priority:** P2
- **Plan:** [Commerce workflows](../../plans/03-commerce-workflows.md)
- **Depends on:** [TASK-023](../completed/TASK-023-adopt-store-owned-products.md), [TASK-024](../completed/TASK-024-create-owned-inventory-items.md), [TASK-009](../completed/TASK-009-implement-store-configuration.md), [TASK-022](../completed/TASK-022-implement-local-market-administration.md)

## Why

Backend [E03-T15](../../backend-api/tasks/completed/E03-T15-store-kind-in-store-summary.md) (approved 2026-11-27, mnd-store-api `338ce6e`/`8875d93`) answers `ADMIN-REQ-2026-11-26-store-kind-in-store-summary`: `GET /stores/{storeId}` returns `kind: "standard" | "market_stall"` for any member (never null). `/iam/me` is unchanged. The stall guard binds only the store code, so a stall member who also holds a platform code may still write shared resources: decide from `kind` **and** platform grants. Treat an unknown `kind` as `standard` for rendering; the server still decides.

## Candidate scope (to confirm at activation)

- Read `kind` from the store summary the shell already loads (`fetchStoreSummary`, `storeconfig`) and export it for other features.
- Catalog and inventory in a stall without platform codes: offer only "Owned by this store" on product create, show shared products and items read-only, lead with "New item for this variant" and hide the standalone "New inventory item" and the shared items in the link picker (TASK-023/TASK-024 follow-ups). Keep `WriteError` for the `403` the server still sends.
- Store settings in a stall: the default region, sales channel and stock location are read-only (backend E03-T12 OD6 `403`, checked before the step-up).
- `/settings/stall`: use `kind` instead of treating a `404` as "not a market stall" (TASK-022).

## Acceptance criteria (draft)

- Stall-only controls follow `kind` plus platform grants; an unknown `kind` renders as `standard`.
- Stubbed Vitest and Playwright coverage for a stall and a standard store. A live case only if it needs no phone code.
