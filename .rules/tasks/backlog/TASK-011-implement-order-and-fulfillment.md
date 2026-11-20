# TASK-011: Implement order and fulfillment

- **Status:** Partly unblocked (2026-11-20). Order reads (backend E08-T06-A) are ready for review but not approved. Cancellation and returns follow backend E08-T04. Staff fulfillment routes are not confirmed yet. Inventory screens and hooks exist since TASK-007 (completed 2026-11-21; `@features/catalog` exports `inventoryKeys`).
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
