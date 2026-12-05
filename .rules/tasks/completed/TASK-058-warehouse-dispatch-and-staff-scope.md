# TASK-058: Warehouse dispatch (ship, deliver, handoff) and the staff location scope editor (store Epic 12, phase 1)

- **Status:** Completed (autopilot run 29, 2026-12-04; brief approved under autopilot). Playwright run and live check are host-only.
- **Priority:** P1
- **Depends on:** TASK-057; store ADR-102 / `.rules/input/STORE-ANSWER-2026-12-04-e12-warehouse-contracts.md` §1, §2, §5, §6; TASK-011 (actions); TASK-047 (members list).

## Brief (approved under autopilot)
Ship, deliver and handoff for SELF_DELIVERY and stall pickup through the TASK-011 actions with `If-Match`, conflict handling and location scope; a dispatch list; and the staff location-scope editor (`GET|PUT /warehouse/staff/{identityId}/locations`, `store.roles.manage`), the person picked from the Team members list. Carrier fulfillments stay out (phase 2).

## Contract used
`POST …/fulfillments/{id}/ship|deliver|handoff` (existing, no body, `If-Match` accepted, replay-safe; wrong order `409 DOMAIN_CONFLICT`; `handoff` only for a pickup), `GET …/fulfillments?status=&locationId=&providerId=` (a scoped identity must pass `locationId`), `GET|PUT …/warehouse/staff/{identityId}/locations` (`{ locationIds }`, `[]` clears; response `{ storeId, identityId, restricted, locationIds }`). No missing route: no ADMIN-REQ.

## Built
- Dispatch: `/warehouse/dispatch` ("Dispatch", Warehouse section): the location's own-handling fulfillments (`providerId=SELF_DELIVERY`, which covers stall pickup) by stage (Packed, Shipped, Delivered; one backend `status` per read), polled every 10 s (`useFulfillments` now takes `query` options and is exported from `@features/oms`), `locationRequired`/404 wording, empty/error/retry. Rows open `/warehouse/fulfillments/:id`.
- Actions: `AREA_ACTIONS` on the fulfillment page now holds pack, ship, deliver, handoff and cancel; each goes through the reused `FulfillmentActionDialog` with the version on screen as `If-Match` (`nextSteps` decides what is offered by status and code; ship and deliver on SELF_DELIVERY need `fulfillment.self_delivery`, and a missing code is named, never hidden). A `staleFulfillmentVersion` closes the dialog, says nothing was changed and the page shows the newer server state (it re-reads on close). An unknown outcome offers "Send again" (the server applies a transition once). The existing COD note stays on deliver and handoff.
- Staff scope: `/warehouse/staff` ("Warehouse staff", `store.roles.manage`; no request without it): members from the Team roles read (`useStoreRoles`, `groupMembers`, now exported from `@features/storeconfig`), a row action "Warehouse locations" opens a drawer (`StaffScopeDrawer.jsx`) that reads the person's scope and offers "All locations (no limit)" or "Only the locations I choose" with a checkbox per location. Save stays disabled until the effective scope changes, and "limited to nobody" is refused with a message (an empty list would remove the limit). The replace-all `PUT` locks the form after an unknown outcome and offers "Send again" with the same body. Locations the person already has that the manager's own list does not offer are kept and shown by id.
- No style change.

## ASSUMPTIONS (need user confirmation)
- Hand-over and delivery are per location: the dispatch list always sends `locationId` and `providerId=SELF_DELIVERY`, so a store with a carrier fulfillment never sees it here. `WarehouseDispatchPage.jsx`.
- The location choices of the scope editor come from the manager's own `GET /warehouse/locations` (all of them for an unrestricted manager), so a manager limited to some locations can assign only those. `WarehouseStaffPage.jsx`.
- ~~The scope `identityId` is the member's user id from the Team list.~~ CONFIRMED (ADR-102 D7, user decision 2026-12-04): `identityId` = the IAM user id shown in `holderUserIds`. Also CONFIRMED: the scope table stays store-side (Q3), the polling targets 10 s / 30 s with ETag / If-Match (D7).
- ~~Ship and Hand over are both offered.~~ RESOLVED in run 30 (TASK-060): the store's `hasDeliveryAddress` decides (true: Ship, false: Hand over).
- ~~No step-up on the scope change.~~ REPLACED by user decision 2026-12-05 (batch, item 12): step-up YES (built in run 31).

## Verified (run 29)
`npm run lint` clean. vitest: `src/features/warehouse` (`scope-form.test.js` 4, `pick.test.js`, `useWarehouse.test.jsx`), `src/features/oms`, `storeconfig`, `catalog`, `App.warehouse-dispatch.test.jsx` (new, 9: dispatch list params by stage, empty/error/`locationRequired`, ship, handoff and deliver with `If-Match`, stale version shows the newer state without a resend, code named for a warehouse-only holder, scope editor access/limit/lift/unknown outcome, axe), `App.warehouse-pick`, `App.warehouse-stock`, `App.routes`, `App.team`, `App.fulfillments`, `routes/`, `tests/architecture`: 36 files, 222 tests pass. `npm run build` passes. `e2e/warehouse-dispatch.spec.js --list`: 4 tests (2 per project); Playwright run: SKIPPED: host-only. Live: SKIPPED: host-only (live suite). Full suite: not run (scoped per testing plan): the E12 slice is not closed (labels parked, E12-T06 host validation pending).

## Host gate (run 29, orchestrator)
Merged: `main` = `sandbox/main` = `17dcdee`. The host gate failed once on a SPEC locator (`getByText('Over-reserved')` matched the badge and the summary line: strict mode); orchestrator fix `17dcdee` uses `{ exact: true }`. Then GREEN: lint, vitest 768/768, build, Playwright 8/8 (`logs/host-gate-admin-scoped-17dcdee.log`).

## Run 31: step-up on the scope write (user decision 2026-12-05 batch item 12; store run 57)
`PUT …/warehouse/staff/{identityId}/locations` is guarded: `useReplaceStaffScope` wraps the write in `withStepUp` with `STORE_SETTINGS_CHANGE` and `targetRef` = the STORE id (not the identity id); the proof goes in `X-Step-Up-Token` (`putStaffScope(…, { headers })`). A second `STEP_UP_REQUIRED` (proof refused) shows "The verification was not accepted, so nothing was saved. Save again to verify once more." (never the generic `store.roles.manage` message; Save runs the prompt again). Cancel: toast "Not saved", draft kept, nothing sent twice. A 400 leaves the proof unused on the store (it can be resent); a no-change PUT still consumes it, which Save-disabled-until-changed already avoids.
Verified: `src/app/App.warehouse-dispatch.test.jsx` 13/13 (3 new: proof requested and sent, refused-then-retried, cancelled saves nothing), `src/features/warehouse` + `tests/architecture` 33/33, eslint clean. `e2e/warehouse-dispatch.spec.js` updated (stub refuses the first PUT, expects `x-step-up-token: proof-1` on the second); `--list` 4 tests; Playwright run: SKIPPED: host-only. Full suite: not run (scoped per testing plan).
