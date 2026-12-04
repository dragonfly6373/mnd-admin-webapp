# TASK-011: Implement order and fulfillment

- **Status:** Active. Read slice done (2026-11-21). Fulfillment slice done (2026-11-27) against backend E09-T06 (approved, `e76fe86`), with E08-T17 on the order summary. **Provider and pickup slice done (2026-12-01)** against E09-T11 (approved, `acd3cb8`) and E09-T08 (approved, `5ff7e2c`): see "Session 2026-12-01". **Cancel-uncollected slice done (2026-12-01)** against E08-T15 (approved, `cde715e`): see "Session 2026-12-01 (2)". Still **blocked on the backend**: returns and claims wait for E08-T04 (no brief, rechecked 2026-12-01 at mnd-store-api `598a4ac`); labels and tracking wait for E09-T05; shipping-option writes wait for E09-T09 (not yet added).
- **Run 23 status (2026-12-04, store `main` `d638b9e4`, IAM `d03b0a2`, system `df1df11`):** built: order list and detail, change history, fulfillments, providers, pickup handoff, cancel-uncollected, returns ([TASK-038](../completed/TASK-038-order-returns-inspection.md)) and return shipments ([TASK-041](../completed/TASK-041-return-shipments.md)); host PASSED through `113aa2f`. Remaining: none buildable; **blocked on the store** for labels and tracking (E09-T05 still unchecked, carrier adapters exist but no staff route) and shipping-option writes (E09-T09 not added; only the read-only `ShippingOptionStaffController`). **Claims and exchanges are CLOSED for phase 1** by user decision 2026-12-04 (S1, store E08-T04): no exchanges and no automated claims, they are phase 2; `/orders/:id/claims` stays `unavailable`. The "returns and claims wait for E08-T04" sentence in the status above is superseded.
- **Priority:** P2
- **Plan:** [Operations and finance](../../plans/04-operations-and-finance.md)
- **Specification:** [Operations and integration](../../specs/operations-and-integration.md)
- **Depends on:** [TASK-003](../completed/TASK-003-build-shared-api-and-test-foundations.md), [TASK-006](../completed/TASK-006-build-responsive-application-shells.md), [TASK-007](../completed/TASK-007-implement-catalog-and-inventory.md), [TASK-020](../completed/TASK-020-adopt-current-identity-and-store-context.md)

## Scope

Implement order list/detail, versioned order changes, returns, claims, fulfillment queue, labels, and shipping/provider assignment only for verified supported operations.

## Acceptance criteria

- Historical order state is not mutated by client-side shortcuts; change history and mutation results remain auditable.
- High-impact actions have validated inputs, explicit confirmation where required, and role checks.
- Fulfillment interactions respect stock/location and backend lifecycle rules.

## Backend update (2026-11-20)

The backend processed our six requests on 2026-11-18 ([processing summary](../../backend-api/docs/ADMIN_WEBAPP_REQUESTS_PROCESSING_SUMMARY.md), [ADR-038](../../backend-api/adr/038-admin-client-staff-api-access.md)–041, [admin staff API plan](../../backend-api/plans/admin-staff-api-plan.md)).

- **Order reads: ready for review.** [E08-T06-A](../../backend-api/tasks/active/E08-T06-A-staff-order-reads.md) (V048), with `order.read`:
  - `GET /stores/{storeId}/orders?status=&fulfillmentStatus=&createdFrom=&createdTo=&salesChannelId=&customerId=&q=&page=&limit=`
  - `GET /stores/{storeId}/orders/{orderId}`, `…/changes`, `…/versions`
  - Customer contact details are masked unless the caller holds `customer.contact.read`; full views are audited.
- **Order writes:** cancellation and returns follow the existing E08-T04, with no date yet.
- **Fulfillment:** the plan says fulfillment permissions already exist, but no staff fulfillment routes are listed. Confirm them before building fulfillment screens.
- **Next:** start the read-only order list and detail once E08-T06-A is approved.

## Session 2026-11-21: read-only order screens

**Backend check (source at mnd-store-api `d2e6085`):**
- E08-T06-A is approved and archived (`tasks/completed/E08-T06-A-staff-order-reads.md`). Routes: `GET /stores/{storeId}/orders`, `…/orders/{orderId}` and `…/orders/{orderId}/changes`, all with `order.read`. **There is no `…/versions` route** (OD5 c); the 2026-11-20 note above was wrong about that.
- The list returns `{ data, total, page, limit }` inside `data`, like feedback, not envelope `meta`. `status`/`fulfillmentStatus` may repeat. `createdFrom` is inclusive, `createdTo` exclusive (ISO date-times). `q` is an exact match on ID, display ID or custom display ID, and on email only with `customer.contact.read`. Draft orders are never listed.
- `paymentStatus` is derived from OMS reconciliation (`paymentStatusSource: oms_reconciled`). It stays `unreconciled` until backend E08-T05 and is not filterable.
- Contact data (OD3-C): masked for `order.read` alone; full with `customer.contact.read`, where each view is audited (`NOTICE audit.oms.order.access`). The detail carries `contactMasked`.
- No staff or API-key fulfillment, shipping-profile or provider routes exist in any controller. Returns, claims and cancellation wait for E08-T04. Both are already requested in `ADMIN-REQ-2026-11-17-admin-api-inventory.md` §4, so no new request was filed.

**Done:**
- `src/features/oms/`: `api/order-api.js` (list, detail, changes), `hooks/useOrders.js` (`orderKeys`, `useOrderAccess`), `utils/order-copy.js` (status maps, `orderLabel`, `createdRange`), `components/OrderShell.jsx` (Summary / Change history tabs, shared load/403/404 states), and pages `OrdersPage`, `OrderPage`, `OrderChangesPage`.
- Routes: `/orders`, `/orders/:id`, `/orders/:id/changes` → `Access.store('order.read')`. `/orders/:id/returns`, `/orders/:id/claims` → `unavailable` (E08-T04). `/fulfillments`, `/fulfillments/shipping-profiles`, `/fulfillments/providers` → `unavailable` (no backend routes), so they left the navigation. The `/orders/:id/changes` title is now "Change history".
- List: search (exact), status, fulfillment, sales channel, and a "Placed" date range. Local days are sent as `[start of from-day, start of the day after to-day)`, and an out-of-order range is not sent. A `customerId` URL filter serves TASK-010 links ("View orders" on a customer). With `customer.read`, the detail links the customer ID to `/customers/:id` (TASK-010). All filters live in the URL.
- Detail: Order card (statuses, with payment labelled "reconciled" and a lag note), Customer card (a masked or audited notice), Items (current-version quantities; product links only with catalog read), Totals (a missing summary shows "Totals unavailable"; captured/refunded only once reconciled), Shipping methods, Promotions, Fulfillments. It has no write controls.
- Change history: newest first, one card per version with status, actors (auth identity IDs), decline reason, notes and actions. Records are shown as returned and never edited client-side.

**Acceptance criteria:**
- Historical order state is not mutated: met for this slice. The screens are read-only and show change history as the backend records it.
- High-impact actions validated and confirmed: not applicable yet, because no order write exists (E08-T04).
- Fulfillment interactions respect stock and location rules: not applicable yet, because there are no fulfillment routes.

**Verified:** `npm run lint` clean; `npm test` 47 files / 376 tests passed (new: `src/app/App.orders.test.jsx` with 12 tests, `order-copy.test.js`, `order-api.test.js`); `npm run build` clean; `npx playwright test` 24/24 passed (new `e2e/orders.spec.js` at desktop and phone width: no sideways scroll, axe clean). The screenshots led to the detail layout: Order and Customer first, Items and Fulfillments at full width. The e2e axe run caught a duplicate region name (card vs table caption), which is now fixed.

**Not in this slice (deliberately):** the per-order payments panel (`GET /stores/{s}/orders/{o}/payments`, `payment.read`, E07-T12) belongs to TASK-012, which plans it as an order panel.

**Remaining (blocked):**
- Returns, claims and cancellation: wait for backend E08-T04, then add `order.manage` writes with confirmation and step-up where the backend requires it.
- Fulfillment queue, labels, shipping profiles and providers: wait for backend staff fulfillment routes (`ADMIN-REQ-2026-11-17-admin-api-inventory.md` §4).
- **Next action:** superseded by the 2026-11-23 recheck below.

## Backend recheck (2026-11-23)

**Checked:** mnd-store-api source and `.rules/tasks` at `543adcf` (2026-11-23). Since 2026-11-21 the backend has shipped buyer order reads (E08-T06-B, `GET /me/orders`), checkout completion (E07-T20), and local market work (E19, E02-T23/T24, E03-T12). None of it adds a staff order write or a fulfillment route.
- **E08-T04 (returns, exchanges, claims): not started.** It is still unchecked in `tasks/08-orders.md`. Its last ledger entry (2026-10-29) still says to define lifecycle transitions and compensation contracts first, and it has no brief in `tasks/active/`. `OrderStaffController` still has only the three `GET` routes. `StorePermission` has `order.read` but no `order.manage`.
- **Fulfillment HTTP routes: none.** E09-T01–T04 (locations, providers and sets, shipping profiles and options, fulfillment planning) are done as internal services only. The protected `/fulfillments`, location and shipping-option management, and pick/pack/ship operations belong to **E09-T06**, which is unchecked and not activated. E09-T05 (labels and tracking) is partly done and unchecked. The only new fulfillment item is E09-T08 (pickup handoff and stall guard, approved 2026-11-22), which comes after E09-T06. No controller maps `/fulfillments`, shipping profiles or providers. `fulfillment.warehouse`, `fulfillment.self_delivery` and `fulfillment.risk_clearance` exist as permission codes, but no route enforces them for staff.
- **Watch item, not in scope:** ADR-047 D4 (approved 2026-11-22) adds store-owned products (`owner_store_id`, backend E04-T12, not started) and partly supersedes ADR-038 D6. That affects catalog writes (TASK-007), not orders. Recheck it when E04-T12 is activated. E04-T12 was approved 2026-11-25 (backend `df3b672`): the catalog follow-up is tracked in TASK-008's recheck note, not here.

**Remaining (blocked):** unchanged. The returns, claims and cancellation writes wait for E08-T04, and the fulfillment queue, labels, shipping profiles and providers wait for E09-T06. Both are still covered by `ADMIN-REQ-2026-11-17-admin-api-inventory.md` §4 (processed into the admin staff API plan), so no new request was filed.

- **Next action:** recheck when the backend activates E08-T04 or E09-T06, which means a brief appears in `tasks/active/` or the item is checked in `08-orders.md` or `09-fulfillment-logistics.md`. Until then the task stays active and blocked, with no admin work to do. Rechecked 2026-11-24 at mnd-store-api `c9797dd`: E08-T04 and E09-T06 are still unchecked, with no brief in `tasks/active/`. Rechecked 2026-11-25 at `8970ce5`: unchanged. Rechecked 2026-11-25 at `05e1327`: unchanged. Rechecked 2026-11-27 at `da8ca38`: unchanged (E08-T04 and E09-T06 unchecked, no brief). Rechecked 2026-11-27 at `8a5ec23` (TASK-026): E08-T04 still unchecked with no brief. **E09-T06 now has a brief in `tasks/active/`** (status "active (approved 2026-11-27: OP1–OP5 = A)", untracked in the backend working tree, not implemented): fulfillment reads, planning with `Idempotency-Key`, pack/ship/deliver/cancel/risk-clearance transitions and shipping-option/profile reads under `/stores/{storeId}/…`; shipping writes, labels and carrier booking excluded. Do not build against it until it is implemented and approved. Separately, E08-T17 (`5739dd2`, approved) adds `fulfillmentMode` and `buyerNote` (only with `customer.contact.read`) to `StaffOrderDetail`, which the order summary could show.

## Session 2026-11-27: fulfillment screens (backend E09-T06) and E08-T17

**Checked:** mnd-store-api at `d2fd19f`. E09-T06 is implemented (`e76fe86`) and approved (`d2fd19f`); OMS SAD §16 is the contract. E08-T04 and E05-T11 still have no brief. Scope agreed with the user: the full fulfillment slice; the plan's provider comes from the order's shipping method; E08-T17 folded in.

**Contract facts used:**
- Reads (`GET /fulfillments`, `/fulfillments/{id}`) need any of `fulfillment.warehouse`, `.risk_clearance` or `.self_delivery`. A holder of only `self_delivery` sees `SELF_DELIVERY` fulfillments only, and another one is `404`. The list pages inside `data`.
- Plan: `POST /orders/{orderId}/fulfillments` with `Idempotency-Key` and `warehouse`. Pack and cancel need `warehouse`. Ship and deliver need `self_delivery` for provider `SELF_DELIVERY` and `warehouse` otherwise. Risk clearance `{reason}` needs `risk_clearance`.
- Each action from a status (FulfillmentExecutionService):
  - Planned: pack or cancel.
  - Packed: ship or cancel. Ship needs packing first.
  - Shipped: deliver only (no cancel).
  - Held: clear or cancel.
  - Delivered and canceled: none.
  - Replays are harmless and take no key.
- Plan bounds: a quantity at most `quantity − fulfilledQuantity`; the location must match the reservation's (`409`); the provider must be enabled at the location (`400`); a given option must be the order's and match the provider (`409`).
- Shipping options and profiles are read only, with `warehouse`.
- No route lists providers or which locations they serve. The admin takes the provider from the order's shipping method (`shippingOptionId`, then the option's `providerId`, looked up over at most 5 pages of 100). When none can be found (stall orders with a method without an option, or an option without a provider), the drawer explains this and names **`ADMIN-REQ-2026-11-27-fulfillment-provider-reads`** (new, in `backend-api/input/`).

**Built:**
- Routes:
  - `/fulfillments` (list: status, location and order filters in the URL);
  - `/fulfillments/:id` (detail with header actions);
  - `/orders/:id/fulfillments` (an order tab, shown only with a fulfillment code, with "Plan fulfillment" for `warehouse`);
  - `/fulfillments/shipping-profiles` (read only, `warehouse`).
  - `/fulfillments/providers` stays `unavailable` behind the new request.
- A step the person cannot take is listed with the code it needs.
- The actions:
  - pack, ship, deliver and cancel each have a `ConfirmDialog`; clearing a hold takes a reason.
  - A `404` or `409` closes the dialog, gives the backend's reason and refreshes the data.
  - No answer, or a `5xx`, keeps the dialog open and offers only "Send again".
- The planner:
  - takes one key per opening, and an unknown outcome locks it to the same body;
  - checks quantities as exact decimals;
  - defaults the location to the store's default;
  - needs `inventory.read` (or `platform.inventory.read`) for the locations, and names the code otherwise.
- E08-T17 on the summary: "Delivery or pickup" from `fulfillmentMode`, and the buyer's note only when contact data is not masked. `useOrder` now sets `refetchOnWindowFocus: false`, because the full view is audited.
- The summary's fulfillment IDs link to their pages for holders of a fulfillment code.
- `storeconfig` now exports `useStockLocationList` and `useStockLocationNames`.

**Verified:**
- `npm run lint` passes.
- `npm test`: 569 passed. One run had a timeout in `App.variant-prices.test.jsx` under full parallel load; that file passed alone and in the next full run.
- `npm run build` passes.
- `npm run test:e2e`: 92 passed, with `e2e/fulfillments.spec.js` at desktop and phone width (list, detail, ship confirmation, order tab with the plan drawer, shipping profiles; axe `[]`, no sideways scroll). The screenshots were checked.
- The new app tests are in `src/app/App.fulfillments.test.jsx`, with unit tests for the api, copy and plan helpers. The order focus test fails without the `refetchOnWindowFocus` flag.
- **No live case:** the dev seed (`docker/dev-seed/seed.sql`) has no orders, shipping options or providers, so a live plan would first need a full checkout. No phone code was spent.

**Remaining (blocked):**
- Returns, claims and cancellation: backend E08-T04.
- Providers, and planning orders whose method names no provider: `ADMIN-REQ-2026-11-27-fulfillment-provider-reads`.
- Labels and tracking: backend E09-T05.
- Shipping-option writes: the proposed backend E09-T09, not yet added.
- **Next action:** superseded by the 2026-11-27 recheck below.
- **Recheck 2026-11-27 (mnd-store-api `754b300`, during the TASK-015 channel-writes slice):** E08-T04 still has no brief, E09-T05 is still open, E09-T09 has not been added, and `ADMIN-REQ-2026-11-27-fulfillment-provider-reads.md` is still unanswered in `input/`. **New:** E09-T08 is approved and archived (`5ff7e2c`, `754b300`; [brief](../../backend-api/tasks/completed/E09-T08-pickup-handoff-cod-stall-guard.md), OP1–OP6 = A). It adds stall pickup plans with no delivery address, `POST /stores/{storeId}/fulfillments/{id}/handoff` (`fulfillment.self_delivery`, packed `SELF_DELIVERY` with no address, ships and delivers in one idempotent step), COD capture on `/deliver` and `/handoff`, and the `market_stall` `403` on shared stock-location writes (OP6: `platform.inventory.manage` still admitted). Not built here yet. It is the next TASK-011 slice, to be scoped with the user from the brief and source.
- **Next action:** scope the E09-T08 slice (handoff action, pickup display, stall guard on stock-location writes). Keep rechecking E08-T04, E09-T05/T09 and the provider request.

## Session 2026-12-01: provider reads (E09-T11) and pickup handoff (E09-T08)

**Checked:** mnd-store-api at `598a4ac`. E09-T11 (staff fulfillment planning reads) answers `ADMIN-REQ-2026-11-27-fulfillment-provider-reads` and is approved (`acd3cb8`). E09-T08 (pickup handoff, COD on self-delivery, stall guard) is approved (`5ff7e2c`). The user chose to build both together (2026-12-01). E08-T15 (cancel-uncollected) is also approved, but it is not part of this slice.

**Contract facts used:**
- E09-T11 D2: `StaffOrderShippingMethod.providerId`. It is `SELF_DELIVERY` for a stall method; otherwise it is the shipping option's current provider (kept even after the option is soft-deleted), or `null`.
- E09-T11 D4: `GET /stores/{storeId}/stock-locations?providerId=` returns only the live locations with a live link to that provider while it is enabled, which are exactly the locations the plan check accepts. Access is unchanged (`inventory.read`). An unknown or disabled provider gives an empty page.
- E09-T11 D1: `GET /stores/{storeId}/stock-locations/{locationId}/fulfillment-providers` (`fulfillment.warehouse`) returns `[{ id, isSelfDelivery }]`, not paged. Disabled providers are never listed, and there is no name.
- E09-T11 D3 (the `id` filter on shipping options) is not used: D2 made the lookup unnecessary.
- E09-T08:
  - A stall pickup plans with no address (OP1).
  - `POST /stores/{storeId}/fulfillments/{id}/handoff` (`fulfillment.self_delivery`) applies only to a **packed** `SELF_DELIVERY` fulfillment with no address; anything else is a `409`. It ships and delivers in one idempotent step (OP2, OP5). `/ship` and `/deliver` still work on a pickup.
  - `/deliver` and `/handoff` on `SELF_DELIVERY` capture a COD payment once the order has nothing undelivered. When Payment refuses, the delivery is rolled back with a `409` (OP3, OP4).
  - In a `market_stall`, stock-location create and update are `403` unless the caller has `platform.inventory.manage` (OP6).
- `FulfillmentResponse` does not say whether a fulfillment has an address. Pickup versus delivery is the order's `fulfillmentMode`.

**Built:**
- **Planner:**
  - The provider comes from `method.providerId`. `findShippingOptions` (the 5-page lookup), `useShippingOptionsById` and `PROVIDER_REQUEST` are removed.
  - The method is now the first field. The location list is `useStockLocationList(storeId, { providerId })`, preselecting the store's default when it is listed, else the only location.
  - When no location serves the provider, the planner says so.
  - A stall method sends no `shippingOptionId`.
  - The "no provider" state no longer names the request.
- **`/fulfillments/providers`:** now available (`fulfillment.warehouse`). It shows one card per stock location with its providers, self-delivery marked, from one D1 read per location on the first page of 100. It names `inventory.read` when that code is missing. A table was tried first; on a phone it scrolled sideways and cut off provider codes, so the page uses cards.
- **Handoff:**
  - "Hand over to buyer" on a packed `SELF_DELIVERY` fulfillment (`fulfillment.self_delivery`), shown first, with "Mark shipped" still offered.
  - It is hidden when the order is known to be `DELIVERY`. The mode comes only from the order query already in the cache (`useCachedOrder`, which never sends a request), because a fresh order read with `customer.contact.read` is an audited full view. Without a cached order the handoff is offered, and a delivery gets the backend's `409` reason.
  - The detail page shows "Delivery or pickup" and "Ready for pickup" when the mode is known.
  - Deliver and handoff on self-delivery show the COD note.
  - The order's Fulfillments tab explains that a pickup is handed over.
- **Stall guard:** `useCatalogAccess().canManageLocations` (the shared-write rule). `/inventory/locations` hides create and edit in a stall without `platform.inventory.manage`, and explains why.
- New icon: `hand-extended-outline`.
- The `storeconfig` stock-location key and hook take an optional `providerId`. The key extends the plain one, so the catalog's invalidation still covers it.

**Verified (2026-12-01):**
- `eslint` on every changed file passes.
- `npm test`: 584 passed, 75 files, 2 workers. In the first full run, `App.orders.test.jsx` had one timeout under parallel load (other sessions were running backend tests at the same time). It passed alone and in the next full run.
- `vite build` passes.
- Stubbed Playwright, desktop and phone: `fulfillments` (now 5 cases, adding the pickup handoff and the providers page), `store-kind`, `catalog`, `store-settings` and `orders` give 48 passed, with axe `[]` and no sideways scroll. The pickup, handoff and providers screenshots were reviewed.
- New app tests:
  - `App.fulfillments.test.jsx`, now 22 tests: provider-filtered locations, the stall pickup plan without an option, no serving location, the handoff from a pickup order, delivery mode hiding the handoff, an uncached order not being read, the handoff `409`, warehouse missing `self_delivery`, and the providers page with and without `inventory.read`.
  - `App.store-kind.test.jsx`: the stock-location stall guard with and without the platform code, and a standard store.
- Unit tests cover the plan helpers, the handoff steps and COD rules, and the location-providers API.
- `.rules/design/output/scss/icons.scss` is synced (design-sync test).

**Not covered live:** the dev seed has no orders, so a live plan or handoff needs a checkout first (same as 2026-11-27). No phone code was spent.

**Next action:** build E08-T15 cancel-uncollected (`POST /stores/{storeId}/orders/{orderId}/cancel-uncollected`, `order.manage`, optional `{reason}` of at most 500 characters, returns the staff order detail). Scope it with the user from the [brief](../../backend-api/tasks/completed/E08-T15-payment-instructions-cancel-uncollected.md). Keep rechecking E08-T04, E09-T05 and E09-T09.

## Session 2026-12-01 (2): cancel uncollected (E08-T15)

**Recheck (mnd-store-api `598a4ac`):**
- E08-T04 is still unchecked in `08-orders.md`; its last ledger entry is 2026-10-29, and it has no brief.
- E09-T05 is still unchecked, with no brief.
- E09-T09 is only "reserved" in the E09-T10 line, and has not been added.
- `tasks/active/` holds only E02-T19 (publishable API keys, another session). Its `store.api_keys.manage` change in `StorePermission` is uncommitted, so it was not added to the admin's permission lists.

**Contract facts used** (`OrderCancellationStaffController` → `OrderUncollectedCancellationService`; the route is not in `OrderStaffController`):
- **Route:** `POST /stores/{storeId}/orders/{orderId}/cancel-uncollected`. Human sessions only, and it needs `order.manage` (owner and manager by default, V067). It has no step-up, so it spends no phone code.
- **Body and response:** the body is optional, `{reason}` of at most 500 characters, stored as the change's internal note. The response is the staff order detail.
- **Replays:** a replay on a canceled order returns `200` with no second effect. There is no `Idempotency-Key`.
- **409 cases:**
  - The status is not `pending` or `requires_action`.
  - The provider is not `cod` or `vietqr_direct`.
  - The collection is not `pending_collection`.
  - A fulfillment has shipped, been delivered or been handed over.
  - The order has no collection or inconsistent data.
  - It lost a race with a confirm-received or a handoff.
- **Other errors:** `404` for another store's order or an unknown one; `403` without `order.manage`; `400` for a reason over 500 characters.
- **Not in the staff detail:** the payment provider and the collection state. So the admin cannot pre-check those, and the backend's `409` explains them.

**Scope agreed with the user (2026-12-01):**
- **Placement:** a danger "Cancel uncollected order" button in the header of the Summary tab.
- **Gating (strict):** offered with `order.manage` on a `pending` or `requires_action` order with no live fulfillment that has shipped or been delivered.
- **Dialog:** a confirmation with an optional reason.
- **Outcome handling:** an unknown outcome locks the reason and offers "Send again".

**Built:**
- `order-api.js` `cancelUncollected`. The body is left out when there is no reason.
- `order-copy.js`: `Codes.ORDER_MANAGE`, `mayCancelUncollected`, `checkCancelReason` (trimmed, empty → `null`, at most 500).
- `useOrders.js`: `useOrderAccess().canManage` and `useCancelUncollected`.
  - **On success:** the returned detail is written into the order's cache with `setQueryData`. It is never read again, because with `customer.contact.read` a second read would be another audited full view.
  - **On success, a 404 or a 409:** the oms lists, the change history, the fulfillment details and the order's payments are refreshed.
  - **On a 404 or a 409:** the order is also read again, because the page is out of date.
  - **Inventory keys are not refreshed.** Importing `@features/catalog` into `oms` made Rollup merge the features' code: the order pages would load a shared 74 kB chunk. Fulfillment transitions already leave inventory to its 30-second `staleTime`.
- `CancelUncollectedDialog.jsx`. On a definite answer it closes:
  - success: a toast;
  - `404` or `409`: a warning toast with the backend's reason.

  On anything else it stays open:
  - no answer or a `5xx`: the reason is read-only and only "Send again" sends the same body;
  - `403`: names `order.manage`;
  - `400`: shown at the reason field.
- `OrderPage.jsx`: the button sits in `PageActions` and is hidden once the order is canceled.
- `OrderShell` and the `order-api` header comments are updated.
- `order.manage` is added to `ALL_STORE_PERMISSIONS` in `render-app.jsx` and `e2e/support/backend.js`.

**Acceptance criteria (this slice):**
- **Historical state:** the client never edits the order. It shows the backend's answer, and the backend records the confirmed `UNCOLLECTED_CANCELED` change in the change history.
- **High-impact actions:** there is an explicit confirmation, the reason is checked (at most 500), the action is offered only with `order.manage`, and the backend decides eligibility.

**Verified (2026-12-01):**
- `npm run lint` passes. `npm run build` passes; chunks are unchanged apart from oms going from 66.0 to 69.8 kB.
- `npm test`: 594 passed.
- New app tests (`App.orders.test.jsx`, 6):
  - the offer rules (permission, a shipped fulfillment, the status);
  - a success that sends the trimmed reason and makes no second detail read;
  - no body without a reason, and a reason over 500 refused before sending;
  - a `409` that closes, gives the backend's reason and reads the order again;
  - an unknown outcome that locks the reason and sends the same body again;
  - a `403` that names `order.manage`, and a `400` shown at the field.
- New unit tests: `order-copy.test.js` (eligibility, reason) and `order-api.test.js` (path, body).
- Playwright (`orders`, `fulfillments`, `payments`, `access`): 34 passed at desktop and phone width.
  - The new `orders.spec.js` case covers the header action, the dialog (focus on the reason, axe `[]`, no sideways scroll) and the cancel.
  - The dialog screenshots were reviewed. The order label moved onto its own line after the first look.
- **Not covered live:** the dev seed has no orders, so a live cancel would first need a COD or VietQR checkout. No phone code was spent.

**Next action:** TASK-011 is blocked again: E08-T04 (returns and claims), E09-T05 (labels) and E09-T09 (shipping-option writes). Recheck them when the backend activates any of them.

- **Recheck 2026-12-01 (mnd-store-api `31fd436`, during the TASK-008 E05-T11 check):** unchanged, still blocked. E08-T04 is still unchecked in `08-orders.md` (last ledger entry 2026-10-29, no brief). E09-T05 is still unchecked with no brief. E09-T09 has still not been added (only the E09-T10 line mentions it). No backend `input/` file is ours.
- **Recheck 2026-12-01, second pass (mnd-store-api `31fd436`):** unchanged, still blocked. E08-T04 and E09-T05 are unchecked with no brief; E09-T09 is still only reserved in the E09-T10 line. No backend `input/` file is ours.
- **Recheck 2026-12-01, third pass (mnd-store-api `31fd436`):** unchanged, still blocked. No brief exists for E08-T04, E09-T05 or E09-T09 in `tasks/active/` or `tasks/completed/`; E09-T09 is still only reserved in the E09-T10 line. Backend `input/` holds only three `MARKET-REQ` files, none ours.

- **Recheck 2026-12-02 (autopilot run 1; mnd-store-api `main` `7aba1b2`, read at `/mnd-store-api`):** unchanged, still blocked. E08-T04 (`08-orders.md`) and E09-T05 are unchecked with no brief in `tasks/active/` or `completed/` (`active/` holds only E18-T08). E09-T09 is still not added. No new staff order or fulfillment route is described in the backend ledgers since E08-T15. Nothing to build.

## Recheck 2026-12-03 (autopilot run 8, backend `main` 6524080c)
The staff OMS controllers are `OrderStaffController`, `FulfillmentStaffController`, `OrderCancellationStaffController` (cancel-uncollected, already built), `ShippingOptionStaffController` (reads, already used), `StockLocationStaffController`, `OrderPaymentController`: no returns or claims route (E08-T04) and no label or tracking route (E09-T05) exist yet. The task stays active and blocked on those; no admin work was possible.

## Host recheck evidence for run 8 (2026-12-03, orchestrator)
At `b50f495` (`main` = `sandbox/main`): `npm run lint` clean, `npx vitest run --maxWorkers=1` 813/813, `npm run build` clean, stubbed `npx playwright test --workers=1` 106/106. Live: SKIPPED: host-only (live suite). The ASSUMPTIONs of runs 6-8 stay open (not yet confirmed by the user). The run 8 rechecks stand: nothing new is buildable.

- **Recheck 2026-12-03 (autopilot run 13, `/mnd-store-api` working tree):** unchanged, still blocked. No returns/claims or label/tracking controller exists under `oms/api`; the only shipping-option controller is the read-only `ShippingOptionStaffController` (already used by `fulfillment-api.js`); no shipping-option write route.

## Run 17: returns
Staff return routes exist now (store-api `44361314`); the admin screens are built in [TASK-038](../completed/TASK-038-order-returns-inspection.md). Claims (E08-T04), labels (E09-T05) and shipping-option writes (E09-T09) stay blocked.

## Input intake (run 23, 2026-12-04)
`.rules/input/ORCH-NOTE-2026-12-04-return-shipments-contact-phones.md` (copied from `/contracts/admin-notes/`) announces staff-recorded return shipments (store E08-T06-C, user decision S2) and masked customer contact phones (store E06-T09, S7). Built as TASK-041 and TASK-042.
- Return shipments: [TASK-041](../completed/TASK-041-return-shipments.md) (run 23).
