# TASK-011: Implement order and fulfillment

- **Status:** Active, read slice done (2026-11-21). Order list, detail and change history ship against backend E08-T06-A (approved 2026-11-20). Everything else is **blocked on the backend**: cancellation, returns and claims follow E08-T04 (not started), and the backend has no fulfillment HTTP routes at all. Those routes are marked `unavailable` in the app.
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
- **Next action:** recheck the backend's E08-T04 and fulfillment status at the start of the next TASK-011 session. Until then, the task stays active and blocked.
