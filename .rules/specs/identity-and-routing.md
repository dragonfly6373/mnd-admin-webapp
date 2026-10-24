# Identity and Routing

## Authentication behaviors proposed by the source

- Public routes include login, MFA challenge, invite acceptance, and unauthorized access.
- Login may return either a completed session or a partial session requiring MFA.
- Access tokens are held in application memory; refresh is proposed through secure, HttpOnly cookies.
- An unauthenticated protected-route visit redirects to login and preserves the requested location.
- Pending invite completion restricts the user to the invite-acceptance flow.

## Authorization

The source proposes `ADMIN`, `EDITOR`, `VIEWER`, `CUSTOMER_SUPPORT`, and `WAREHOUSE_MANAGER` roles with route-specific access. The route map and persona matrix contain differences and must be reconciled with backend policy. Enforce permissions on the server; client guards only control rendering and navigation.

Do not send a secret API key from browser code by default. The source describes `X-Secret-Key` as server-to-server/high-privilege; confirm the intended boundary with the backend/security owner. A publishable key may be scoped to the selected sales channel only after its contract is confirmed.

## Route families proposed

- Public: `/login`, `/login/mfa`, `/accept-invite`, `/unauthorized`.
- Operational: dashboard, system monitoring, catalog/inventory, pricing, customer, order/fulfillment, and payment routes.
- Settings: store, regions, sales channels, and API keys under an administrator-only settings shell.

Use nested layouts, route-level loading/error handling, and lazy-loaded feature pages if supported by the chosen router and build baseline. The concrete route table remains in `CONTEXT.md` section 4 pending API/product confirmation.

## Needs confirmation

- Exact role names, role-to-route/action matrix, and whether permissions are claims or fetched capabilities.
- Login/MFA/invite endpoints, request/response shapes, expiry semantics, refresh behavior, logout/revocation, and failure states.
- Whether users can have multiple roles and how role changes affect an active session.
- Exact router package/version; the repository currently has no router dependency.

## Acceptance criteria

- Authentication states and transitions are specified for anonymous, MFA-pending, authenticated, expired, and invite-pending users.
- Route access is derived from an agreed authorization matrix, with backend enforcement identified.
- Redirect, refresh, logout, and unauthorized behaviors have focused tests.

## Source mapping

`CONTEXT.md` sections 3–4 and the security caveats above.
