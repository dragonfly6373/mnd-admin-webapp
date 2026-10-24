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

### TASK-001 verification gaps (2026-10-24)

- The sibling backend documents IAM request/response contracts and has partial IAM controller implementations, but it does not define a role catalog or route-level authorization matrix. The role names and permissions below remain proposals; product/security owners are unresolved.
- `CONTEXT.md` uses title-case role labels in the route table (`Admin`, `Editor`, `Viewer`, `Customer Support`, `Warehouse`) and uppercase identifiers in the persona matrix. In particular, `Warehouse` does not exactly match `WAREHOUSE_MANAGER`.
- The backend SAD gives only a broad method rule (Viewer/Customer for GET; Editor/Admin for POST, PUT, DELETE), while the IAM SAD leaves role IDs opaque and delegates authorization to a separately implemented component. This does not establish a concrete role-to-route/action policy or server enforcement for the proposed frontend routes.
- Backend IAM documents `POST /auth/login` with an OIDC ID token and a response state of `AUTHENTICATED` or `MFA_PENDING`; it explicitly does not mint a new JWT. The frontend proposal's in-memory JWT and cookie refresh flow is not supported by that contract. No refresh endpoint or cookie/CSRF contract is documented.
- The frontend maps `/accept-invite` to `GET /invites`; backend IAM documentation and `InviteController` instead define `POST /invites` and `POST /invites/accept`. The architecture endpoint table's `GET /invites` entry conflicts with both.
- Backend IAM documents API-key operations as `POST /keys`, `GET /keys`, and `DELETE /keys/{keyId}`. The current controllers authenticate the API key through an `Authorization: Bearer` header and require secret capability; no `X-Secret-Key` header contract is implemented by these controllers.
- The architecture SAD lists `POST /auth/mfa`, but no current controller implements that route. The IAM SAD places local MFA evaluation in a future task; only `MFA_PENDING` in the login response is currently specified.

**Available sources:** backend [IAM SAD](../../../mnd-store-api/.rules/docs/02-1_SAD_IAM_Management.md), [architecture/API SAD](../../../mnd-store-api/.rules/docs/02_System%20Architecture%20Design%20Document%20%28Final%29.md), and the current `AuthController`, `InviteController`, and `ApiKeyController` in `../../../mnd-store-api/src/main/java/com/mnd/store/modules/iam/api/`. These establish documented and implemented behavior only for the listed IAM operations; do not extrapolate them to other routes.

**Status:** discovered conflicts and remaining decisions are recorded. Product/security approval is still required before implementing route guards, roles, refresh behavior, or frontend credential handling.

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
