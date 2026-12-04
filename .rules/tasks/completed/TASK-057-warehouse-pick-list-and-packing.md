# TASK-057: Warehouse pick list, pick progress and packing (store Epic 12, phase 1)

- **Status:** Completed (autopilot run 29, 2026-12-04; brief approved under autopilot). Playwright run and live check are host-only.
- **Priority:** P1
- **Depends on:** TASK-056; store ADR-102 / `.rules/input/STORE-ANSWER-2026-12-04-e12-warehouse-contracts.md` §4, §6; TASK-011 (pack action).

## Brief (approved under autopilot)
`/warehouse/picking` lists the PLANNED fulfillments of one location with their pick progress; `/warehouse/fulfillments/:id` shows the items, records pick progress and packs. Polling per ADR-102 D7, `If-Match` on every change, a stale version shows the newer server state and never overwrites. Packing without labels, for self-delivery and stall pickup. No label or carrier UI (parked, phase 2).

## Contract used
`GET …/warehouse/pick-list?locationId=&page=0&limit=20` (page object inside `data`, with its own `version`), `GET …/warehouse/fulfillments/{id}` (view `{ fulfillment, picks, pickComplete, version }`), `PUT …/warehouse/fulfillments/{id}/items/{itemId}/pick` `{ pickedQuantity, expectedPickedQuantity }` (absolute, decimal strings), `If-Match: W/"<version>"` / `If-None-Match` with `304`; reasons `pickedExceedsQuantity` (400), `stalePickedQuantity`, `fulfillmentNotPickable`, `staleFulfillmentVersion`, `pickIncomplete` (409). Pack is the existing `POST …/fulfillments/{id}/pack`. No missing route: no ADMIN-REQ.

## Built
- `src/features/warehouse`: `api/warehouse-api.js` (`listPickList`, `getWarehouseFulfillment`, `putPick`), `hooks/useWarehouse.js` (`usePickList`, `useWarehouseFulfillment`, `usePick`, `useRefreshWarehouse`), `utils/pick.js` (exact-decimal checks, `describePickFailure` by `errors[].reason`), `components/PickPanel.jsx`, `components/FulfillmentSummary.jsx`, `pages/WarehousePickPage.jsx`, `pages/WarehouseFulfillmentPage.jsx`. Routes `/warehouse/picking` ("Pick list", Warehouse section) and `/warehouse/fulfillments/:id`, gated by `fulfillment.warehouse` or `fulfillment.self_delivery`.
- Polling: both reads every 10 s while the tab is visible (`pollEvery(POLL_LIST_MS)`); the copy's `version` goes back as `If-None-Match`, a `304` keeps the cached copy (`notModified` in the HTTP client). Hidden tab: the interval pauses (TanStack, `refetchIntervalInBackground: false`) and the data is re-read when the tab is visible again.
- Picking: per item a field, "Save" and "Pick all"; the form refuses a quantity above the planned one (exact decimals) before any request; the body carries the quantity on screen as `expectedPickedQuantity` and the view `version` as `If-Match`. The answer replaces the cached view. A 409 or 404 drops the drafts and re-reads: the server's state stays on screen, the old numbers are never re-sent. An unknown outcome says saving again is safe (the quantity is absolute).
- Packing and cancel: the TASK-011 `FulfillmentActionDialog` is reused (exported from `@features/oms`) with a new `version` prop sent as `If-Match` (`transitionFulfillment` `{ ifMatch }`, `useFulfillmentAction`). `describeStale` now branches on `staleFulfillmentVersion` and `pickIncomplete` (by `reason`) with their own wording; other 409s keep the backend message.
- A carrier fulfillment (provider other than SELF_DELIVERY) is listed with a "Carrier: X" badge, shows a note and offers no pick or action (phase 1; no labels or tracking). An action the person lacks the code for is listed with the code (`nextSteps`).
- States everywhere: loading, empty ("Nothing to pick"), error with retry, `locationRequired`/404 wording, 404 "Fulfillment not available", read-only without `fulfillment.warehouse`.

## ASSUMPTIONS (need user confirmation)
- `/warehouse/picking` is listed for `fulfillment.warehouse` OR `fulfillment.self_delivery` holders (the store's pick-list permission is not stated; picking itself needs `fulfillment.warehouse`, so a self-delivery-only caller sees progress read-only). `route-table.js`.
- Pack and cancel are offered in this area for self-delivery and pickup fulfillments only; carrier ones point to Orders, Fulfillments. `WarehouseFulfillmentPage.jsx` (`AREA_ACTIONS`).
- The store switch `store.warehouse.pick-required` is not read by the client (no route exposes it): Pack is always offered, and a `409 pickIncomplete` is explained. ANSWERED (ADR-102 Q2 D5, user decision 2026-12-04): the gate defaults to OFF, so the always-offered Pack matches the default; the `409 pickIncomplete` explanation covers an operator who turns it ON.

## Verified (run 29)
`npm run lint` clean. vitest: `src/features/warehouse` (`pick.test.js` 6, `useWarehouse.test.jsx` 4: If-None-Match/304, version replace, If-Match, stale-version re-read), `src/features/oms` (incl. `fulfillment-api.test.js` +If-Match), `App.warehouse-pick.test.jsx` (new, 10), `App.warehouse-stock`, `App.fulfillments`, `App.routes`, `routes/`, `tests/architecture`: 135 tests pass. `npm run build` passes (no chunk merge: main chunk +0.5 kB). `e2e/warehouse-pick.spec.js --list`: 2 tests (desktop, mobile); Playwright run: SKIPPED: host-only. Live: SKIPPED: host-only (live suite). Full suite: not run (scoped per testing plan).

## Host gate (run 29, orchestrator)
Merged: `main` = `sandbox/main` = `17dcdee`. The host gate failed once on a SPEC locator (`getByText('Over-reserved')` matched the badge and the summary line: strict mode); orchestrator fix `17dcdee` uses `{ exact: true }`. Then GREEN: lint, vitest 768/768, build, Playwright 8/8 (`logs/host-gate-admin-scoped-17dcdee.log`).
