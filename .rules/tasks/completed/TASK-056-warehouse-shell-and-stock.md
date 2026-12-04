# TASK-056: Warehouse area shell and stock screen (store Epic 12, phase 1)

- **Status:** Completed (autopilot run 29, 2026-12-04; brief approved under autopilot). Playwright run and live check are host-only.
- **Priority:** P1
- **Depends on:** user decision 2026-12-04 (E12) `.rules/input/ADMIN-DECISION-2026-12-04-e12-warehouse-activation.md`; store answer `.rules/input/STORE-ANSWER-2026-12-04-e12-warehouse-contracts.md` (ADR-102, store `9e651270`); TASK-007 (stock components).

## Brief (approved under autopilot)
A "Warehouse" navigation entry and `/warehouse/stock`: a location picker over `GET /warehouse/locations`, stock per location (`GET /inventory-levels?locationId=`) with stocked, reserved, incoming, available and over-reserved, and the TASK-007 adjustment form with an `Idempotency-Key`. Reuse TASK-007's `LevelsTable` and `AdjustStockDialog`; do not copy them. Out of scope: picking, packing, dispatch, staff scope editor (TASK-057, TASK-058), labels (parked, phase 2).

## Contract used (store answer §1 to §3)
`GET /stores/{s}/warehouse/locations` -> `[ { id, name, restricted } ]` (`inventory.read`, `fulfillment.warehouse` or `fulfillment.self_delivery`); `GET …/inventory-levels?locationId=` (levels with `overcommitted`); adjustment `POST …/inventory-items/{item}/levels/{location}/adjustments` with optional `Idempotency-Key`: replay answers `200` with the first adjustment; the same key for another item or location is `409 idempotencyKeyReused`; `expectedStockedQuantity` stale is `409`. A scoped caller without `locationId` gets `400 locationRequired`; another location is `404`. No missing route: no ADMIN-REQ.

## Built
- New feature folder `src/features/warehouse/` (RULES §8 list updated): `api/warehouse-api.js`, `hooks/useWarehouse.js` (`warehouseKeys`, `useWarehouseLocations`, `useWarehouseLocation`: the location lives in `?locationId=`, is valid only when the server listed it, and is auto-chosen when it is the only one), `components/LocationPicker.jsx` (`LocationGate`: loading, error with retry, forbidden, empty states shared by every Warehouse screen), `pages/WarehouseStockPage.jsx`, `utils/warehouse-copy.js` (`locationProblem`: 400 `locationRequired` and 404 get their own wording).
- Route `/warehouse/stock` ("Warehouse stock", section "Warehouse", icon `warehouse`), shown to holders of `inventory.read`, `fulfillment.warehouse` or `fulfillment.self_delivery` (`WAREHOUSE_ANY` in `route-table.js`). Without `inventory.read` the picker works and the page says what is missing, with no stock request.
- Stock polls every 30 s while the tab is visible (`pollEvery(POLL_STOCK_MS)`, `src/common/query/polling.js`; TanStack pauses the interval while the tab is hidden and refetches on return).
- Catalog reuse: `catalog/index.js` now exports `LevelsTable`, `useInventoryLevels` (new `query` option for polling) and `useCatalogAccess`. `AdjustStockDialog` sends one `Idempotency-Key` per deliberate adjustment (`createIntentKeys`, `src/common/utils/idempotency.js`): the key is reused only to retry the SAME body after an unknown outcome (no answer or 5xx), when the form locks and the button reads "Send again"; a definite refusal (400, 409) or any change starts a new key. A 409 says "Nothing was recorded", the level is reloaded (the dialog follows the new stock and sends the reloaded `expectedStockedQuantity`), and `idempotencyKeyReused` has its own text.
- Shared helpers: `errorReason(error)` (`api-error.js`), 304 support in the HTTP client (`notModified`, for the conditional reads of TASK-057).
- No style change (existing classes and icons only); `design:build` not needed.

## ASSUMPTIONS (need user confirmation)
- Stock polling pauses while the tab is hidden (your instruction) instead of the ADR's "30 s while hidden" for the pick list; the same helper serves stock at 30 s. `polling.js`.
- A restricted location is labelled "(assigned to you)" in the picker; an unrestricted caller sees plain names. `useWarehouse.js`.
- CONFIRMED (ADR-102 Q1 D1, user decision 2026-12-04): warehouse staff get `inventory.manage` only when the store grants it to its warehouse role. Adjusting stock shows the Adjust action only with `inventory.manage` (or the platform code) through `useCatalogAccess`; in a market stall a shared item's write may still be refused by the server (`WriteError` reach text, TASK-007). `WarehouseStockPage.jsx`.
- CONFIRMED (ADR-102 Q4): the items list and detail stay unfiltered by location. Known store limit (answer §2): `GET /inventory-items` and an item's detail still show every location's levels to a scoped identity; the Warehouse stock screen uses `/inventory-levels?locationId=` only. The Inventory screens of TASK-007 are unchanged.

## Verified (run 29)
`npm run lint` clean. vitest: `src/common` (new `idempotency.test.js` 4, `polling.test.jsx` 1, `http-client.test.js` +1), `src/features/catalog`, `src/app/App.warehouse-stock.test.jsx` (new, 8: scope picker, single location, `locationRequired` and 404 wording, empty/error-retry/no-permission states, fresh key per adjustment, same key on retry only, 409 stale reload then new key, reused key text, read-only without `inventory.manage`), `App.routes`, `routes/`, `App.catalog`, `tests/architecture`: 36 files, 258 tests pass. `npm run build` passes. `e2e/warehouse-stock.spec.js --list`: 2 tests (desktop, mobile); Playwright run: SKIPPED: host-only (no browsers). Live: SKIPPED: host-only (live suite). Full suite: not run (scoped per testing plan).

## Host gate (run 29, orchestrator)
Merged: `main` = `sandbox/main` = `17dcdee`. The host gate failed once on a SPEC locator (`getByText('Over-reserved')` matched the badge and the summary line: strict mode); orchestrator fix `17dcdee` uses `{ exact: true }`. Then GREEN: lint, vitest 768/768, build, Playwright 8/8 (`logs/host-gate-admin-scoped-17dcdee.log`).
