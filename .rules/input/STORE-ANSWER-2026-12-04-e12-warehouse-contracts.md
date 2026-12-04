# STORE-ANSWER 2026-12-04: Epic 12 warehouse contracts (E12-T01 .. T05-A, phase-1 slice)

For the mnd-admin-webapp "Warehouse" area (user decision 2026-12-04 (E12)). Built and tested on `sandbox/main`; ADR-102 is the
authority (`.rules/adr/102-warehouse-operations-contracts.md`). Migrations V112 and V113 are additive. All routes are human
sessions only (a secret or publishable key gets `403`, no token `401`) and use the usual envelope `{data, meta, errors}`;
`errors[]` entries are `{code, message, field?, reason?}`. Branch on `reason`, never on the message.
`{s}` is the active store id. Built vs planned is at the end. The Postgres-only tests run on the host, not here.

## 1. Roles and permissions (no new IAM code)
| Screen action | Permission in the store |
|---|---|
| see stock levels, history, locations | `inventory.read` (or `fulfillment.warehouse` / `fulfillment.self_delivery` for `GET /warehouse/locations`) |
| adjust stock | `inventory.manage` (default: owner only; a store grants it to its warehouse role. ASSUMPTION needs user confirmation) |
| pick, pack, cancel | `fulfillment.warehouse` |
| ship / deliver / handoff of SELF_DELIVERY and pickup | `fulfillment.self_delivery` (a `fulfillment.warehouse` holder can pack but not ship or hand over a SELF_DELIVERY fulfillment: existing E09-T04 rule) |
| manage who is limited to which location | `store.roles.manage` |
A `fulfillment.self_delivery`-only holder sees only SELF_DELIVERY fulfillments (existing rule).

## 2. Location scope (server-side, ADR-102 D2; ASSUMPTION needs user confirmation)
- An identity with NO scope row in the store is unrestricted (today's behaviour). With rows it may work only at those locations.
- `GET /stores/{s}/warehouse/locations` -> the eligible locations the caller may use (all of them when unrestricted):
```json
{ "data": [ { "id": "loc-1", "name": "Stall pantry", "restricted": true } ], "errors": [] }
```
  Call this first; use its ids as `locationId` everywhere.
- `GET|PUT /stores/{s}/warehouse/staff/{identityId}/locations` (`store.roles.manage`). `identityId` is the IAM identity id (the same id `holderUserIds` shows; ASSUMPTION). PUT replaces the set; `[]` clears the restriction:
```json
PUT { "locationIds": ["loc-1", "loc-2"] }
-> { "data": { "storeId": "s1", "identityId": "u1", "restricted": true, "locationIds": ["loc-1", "loc-2"] }, "errors": [] }
```
- Enforcement: another location is `404` (existence is not leaked), never `403`. A scoped identity that lists stock levels, the pick list or the fulfillment list WITHOUT `locationId` gets `400` reason `locationRequired`.
- Known limit: `GET /stores/{s}/inventory-items` (no location) and `/inventory-items/{id}` still show item-level data and the levels of every location to a scoped identity; use `/inventory-levels?locationId=` for the Warehouse stock screen.

## 3. Stock screens (E12-T02-A): existing routes, plus scope and an idempotency key
Unchanged shapes (E04-T09): `GET /stores/{s}/inventory-levels?locationId=&inventoryItemId=&page=&limit=` (paged `meta.total/page/limit`) returns per level:
```json
{ "id": "lvl-1", "inventoryItemId": "it-1", "sku": "SKU-1", "title": "Cup", "locationId": "loc-1",
  "stockedQuantity": 10, "reservedQuantity": 2, "incomingQuantity": 0, "availableQuantity": 8,
  "overcommitted": false, "createdAt": "...", "updatedAt": "..." }
```
`GET /stores/{s}/inventory-items?q=&locationId=`, `GET /stores/{s}/stock-locations`, `GET .../levels/{locationId}/adjustments` (history, newest first), `POST/PATCH` items and levels are as in TASK-007.
Adjustment: `POST /stores/{s}/inventory-items/{itemId}/levels/{locationId}/adjustments`
```json
Headers: Idempotency-Key: <uuid>   (new, optional, 1..255 chars)
{ "quantity": -3, "reason": "damaged", "note": null, "expectedStockedQuantity": 10 }
-> { "data": { "adjustment": { "id": "adj-1", "quantity": -3, "stockedBefore": 10, "stockedAfter": 7, "reason": "damaged", "...": "..." },
               "level": { "...": "same shape as above, overcommitted true when stocked < reserved" } }, "errors": [] }
```
- Replay with the same key: `200`, the FIRST adjustment and the current level, nothing written. Same key on another item/location: `409` reason `idempotencyKeyReused`. Blank key: `400`.
- `expectedStockedQuantity` differing from the stored value: `409` (a count from a stale screen); reload and retry. Negative result: `400`. `reason` must be `received|count_correction|damaged|lost|returned|other` (`other` needs `note`).
- Send a NEW Idempotency-Key for each deliberate adjustment and reuse it only when retrying the same request.

## 4. Pick workflow (E12-T03-A)
Picking records progress only; it moves no stock (stock is consumed once, by `ship`).
- `GET /stores/{s}/warehouse/pick-list?locationId=&page=0&limit=20` -> fulfillments in status `PLANNED` (not canceled, not on risk hold), newest first:
```json
{ "data": { "data": [ { "fulfillment": { "id": "ful-1", "orderId": "o-1", "storeId": "s1", "locationId": "loc-1",
      "providerId": "SELF_DELIVERY", "shippingOptionId": null, "status": "PLANNED", "packedAt": null, "shippedAt": null,
      "deliveredAt": null, "canceledAt": null,
      "items": [ { "id": "fi-1", "lineItemId": "li-1", "title": "Cup", "sku": "SKU-1", "barcode": "", "quantity": 2 } ] },
    "picks": [ { "itemId": "fi-1", "lineItemId": "li-1", "quantity": 2, "pickedQuantity": 1, "revision": 1 } ],
    "pickComplete": false, "version": "PLANNED:0:1" } ],
  "total": 1, "page": 0, "limit": 20, "version": "9f2c41aa07d3b5e1" }, "errors": [] }
```
  (the page object sits in `data`, like `GET /fulfillments`.) `GET /stores/{s}/warehouse/fulfillments/{fulfillmentId}` returns one view (the inner object above).
- `PUT /stores/{s}/warehouse/fulfillments/{fulfillmentId}/items/{itemId}/pick`, body `{ "pickedQuantity": 1, "expectedPickedQuantity": 0 }` (`itemId` = the fulfillment item `id`). The quantity is ABSOLUTE: sending the same body twice is harmless (no new revision); a partial pick is a value below `quantity`; resuming is a read of `picks`. Returns the updated view.
- Refusals: `400` reason `pickedExceedsQuantity` (field `pickedQuantity`); `409` `stalePickedQuantity` (another station changed it: reload); `409` `fulfillmentNotPickable` (already packed, canceled or on risk hold); `404` unknown item / other store / outside your location scope; `403` without `fulfillment.warehouse`; `409` `staleFulfillmentVersion` when `If-Match` is stale (section 6).
- Insufficient stock is not a pick error: the stock was reserved at checkout; a level that cannot cover shows `overcommitted: true` on the stock read.
- Packing: `POST /stores/{s}/fulfillments/{id}/pack` (existing). Switch `store.warehouse.pick-required` (env `STORE_WAREHOUSE_PICK_REQUIRED`, default `false`): when ON, `pack` is `409` reason `pickIncomplete` until every item is fully picked. Ask the operator which setting the store wants (ASSUMPTION: default OFF).

## 5. Ship, deliver, status (E12-T05-A): the existing OMS transitions
`PLANNED -> PACKED -> SHIPPED -> DELIVERED` (or `CANCELED`; `AWAITING_RISK_CLEARANCE` while a risk hold exists).
- `POST /stores/{s}/fulfillments/{id}/pack|ship|deliver|cancel` and `POST .../handoff` (pickup: ships, delivers and captures COD once). No body; the response is the existing `FulfillmentResponse`.
- Replay-safe: repeating a transition returns the current state and never consumes stock twice. Wrong order is `409` `DOMAIN_CONFLICT` (e.g. "Fulfillment must be packed before it can ship"). `handoff` is only for a pickup fulfillment (no delivery address); a delivery uses `ship` then `deliver`.
- List/status views: `GET /stores/{s}/fulfillments?status=&locationId=&providerId=&orderId=&page=&limit=` (existing; a scoped identity must pass `locationId`).
- Carrier fulfillments (GHN, GHTK, DHL) keep their existing carrier flow; the Warehouse area should not offer them in phase 1.

## 6. Refresh, versions and conflicts ("near-real-time", ADR-102 D7; ASSUMPTION needs user confirmation)
- There is no push channel. Poll: pick list and the open fulfillment every 10 s (30 s while the tab is hidden), stock levels every 30 s. Target: another station's change is visible within 10 s.
- Every warehouse read carries a weak `ETag` (`W/"PLANNED:0:1"`). Send it back as `If-None-Match`; an unchanged resource answers `304` with no body. The pick list has its own ETag (`data.version`).
- `version` = `status:lastChangeEpochMillis:pickRevisionSum`; treat it as an opaque string.
- Mutations (`pick`, `pack`, `ship`, `deliver`, `handoff`, `cancel`) accept `If-Match: <ETag from the last read>`. A stale value is `409` `DOMAIN_CONFLICT` reason `staleFulfillmentVersion`: re-read the fulfillment, show the new state, let the user decide. The error has no state body. Without `If-Match` the transition rules alone decide (a replay is a no-op). The server never silently overwrites: pick conflicts use `expectedPickedQuantity`, stock uses `expectedStockedQuantity`.
- After a reconnect or reload, re-read the pick list and the open fulfillment; picks and transitions survive (they are persisted).

## 7. Built vs planned vs parked
- BUILT (this run): ADR-102; V112 scope table and adjustment idempotency; scope routes and enforcement; pick list, pick progress (V113), optional pack gate; ETag/If-Match/304; the `/stores/*/warehouse/**` security rule; route matrix rows; tests (service, WebMvc, architecture, route drift).
- NOT built: filtering `inventory-items` detail by location; IAM-native location grants (would need an IAM-REQ); a push channel; barcode scan contracts.
- PARKED: E12-T04 label generation/reprint and carrier tracking until E09-T05 (phase 2); no carrier is called or purchased by any warehouse route.
- Host only (not run here): `FlywayMigrationPostgresTest` (list ends at 113), Postgres concurrency tests; E12-T06 browser/latency validation needs the host stack and the client.
