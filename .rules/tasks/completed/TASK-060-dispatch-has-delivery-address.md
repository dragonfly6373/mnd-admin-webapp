# TASK-060: Ship or Hand over by `hasDeliveryAddress`

- **Status:** Completed (autopilot run 30, 2026-12-04; brief approved under autopilot). Playwright run is host-only.
- **Priority:** P1
- **Depends on:** TASK-058, TASK-011; `.rules/input/STORE-ANSWER-2026-12-04-fulfillment-has-delivery-address.md` (store run 56, merged `e5a1aefc`).

## Brief (approved under autopilot)
The staff fulfillment view carries `hasDeliveryAddress` (boolean, always present). Offer Ship only when it is true and Hand over only when it is false; remove the both-offered ASSUMPTION of `canHandOver`.

## Built
- `fulfillment-copy.js`: `canHandOver(fulfillment)` is true for SELF_DELIVERY with `hasDeliveryAddress === false`; ship is skipped for a SELF_DELIVERY fulfillment with `false`. Carrier fulfillments are unchanged (ship, never handoff). A missing field (not expected) offers Ship, not Hand over. `nextSteps` lost its `mode` option: the order's `fulfillmentMode` no longer decides; `FulfillmentPage.jsx` and the Warehouse area (`WarehouseFulfillmentPage.jsx`, which reads the same object) both follow. A button the person lacks the code for is still named, never hidden. The server still decides: a wrong action keeps its `409`, which the TASK-011 handler explains.
- The "Ready for pickup." hint on the order's fulfillment page still comes from the order's mode (display only).
- Tests: `fulfillment-copy.test.js` (both values, missing field, named missing code), `App.warehouse-dispatch.test.jsx` (delivery offers Ship only; pickup offers Hand over only), `App.fulfillments.test.jsx` (the three handoff tests moved to the flag), `e2e/warehouse-dispatch.spec.js` (pickup fixture, no Mark shipped).

## ASSUMPTIONS
- None new. (The earlier both-offered ASSUMPTION in TASK-058 is resolved.)

## Verified (run 30)
`npm run lint` clean. vitest: `src/features/oms`, `src/features/warehouse`, `App.fulfillments`, `App.warehouse-dispatch`, `App.warehouse-pick`: 15 files pass. `e2e/warehouse-dispatch.spec.js --list` 4 tests; Playwright run: SKIPPED: host-only. Live: SKIPPED: host-only (live suite). Full suite: not run (scoped per testing plan).
