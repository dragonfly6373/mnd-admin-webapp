# Operations and Integration

## Order management and fulfillment

- Order list/detail and immutable history views.
- Versioned order-change actions, returns, claims, and credit lines.
- Fulfillment queue, packing/label workflow, shipping options/profiles, and provider/location assignment.
- Proposed route families: `/orders`, `/orders/:id`, `/orders/:id/changes`, `/orders/:id/returns`, `/orders/:id/claims`, `/fulfillments`, and fulfillment settings routes.
- Confirm mutation semantics and audit guarantees with the backend before exposing actions.

## Payments

- Payment collections/sessions, captures, refunds, and blockchain transaction monitoring.
- Proposed blockchain states include pending, unconfirmed, confirmed, failed, and partial; confirmation thresholds, expiry, and any top-up/downscale operation are backend-owned contracts to verify.
- Financial actions need explicit authorization, amount/currency validation, confirmation UX, and auditable outcomes.

## System operations

- Workflow execution monitoring/recovery, search-index status, notifications, and dashboard summaries.
- Retry actions must follow backend idempotency/checkpoint rules; the browser must not infer that retrying is safe.

## Cross-domain failure handling

- Reservation expiry should present a safe re-reserve or alternate-location path only if supported by backend operations.
- Payment/fulfillment saga failures should show verified diagnostic state and only offer server-supported, authorized recovery actions.
- Cross-feature cache updates use explicit query invalidation/event contracts.

## Needs confirmation

- Route gaps (including cart/checkout administration), endpoint and payload contracts, retry/idempotency policy, and exact role/action permissions.
- Whether blockchain deposit workflows are in scope for the first release and what operational/security controls they require.

## Acceptance criteria

- Financial, order-change, and recovery actions are auditable and protected by server authorization.
- Each exceptional flow has tested success, validation failure, authorization failure, retry, and stale-data behavior as applicable.
- Cross-domain workflows refresh all affected views without direct feature-state mutation.

## Source mapping

`CONTEXT.md` sections 1, 3–4, 6–7.
