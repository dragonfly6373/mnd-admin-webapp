# Identity and Routing

## Authentication behaviors proposed by the source

- Public routes include login, MFA challenge, invite acceptance, and unauthorized access.
- Login may return either a completed session or a partial session requiring MFA.
- Access tokens are held in application memory. The proposed HttpOnly-cookie refresh does not exist: the backend has no refresh or logout endpoint (see "Implemented contract" below).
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

**Status:** discovered conflicts and remaining decisions are recorded. Product/security approval is still required before implementing route guards and roles. The authentication items above are superseded by the implemented contract below.

### Implemented contract and decisions (TASK-004, 2026-11-17)

Backend source moved on after TASK-001: `/auth/mfa`, device verification, an IAM session token and step-up all exist now. The full contract table is in [TASK-004](../tasks/completed/TASK-004-implement-authentication-lifecycle.md#contract-discovery-2026-11-17). In short:

- The app obtains an OIDC ID token itself (Authorization Code + PKCE, `oidc-client-ts`, `VITE_OIDC_ISSUER`/`VITE_OIDC_CLIENT_ID`) and exchanges it at `POST /auth/login`. Login then ends in `AUTHENTICATED`, `MFA_PENDING` (`/auth/mfa`) or `DEVICE_VERIFICATION_PENDING` (`/auth/device-verification`).
- IAM sessions last 15 minutes by default, with no refresh and no logout endpoint. Expiry means signing in through the IdP again; logout is client-side.
- Only the trusted-device token is persisted (`localStorage`, approved decision D2). Session, challenge, ID and step-up tokens stay in memory, so a reload signs the user out.
- Invites: `/accept-invite?token=…` is carried through the IdP redirect, then `POST /invites/accept`. Invites only work for identities the backend already knows; login rejects unknown identities with 401. *Update 2026-11-20:* backend E02-T18 (ADR-039) now provisions a new invitee at `POST /invites/accept` with the raw OIDC token, before any login. The app still signs in first, so a brand-new invitee is rejected; see the TASK-020 follow-ups.
- `GET /invites` and `X-Secret-Key` (above) remain unused by the admin app.

### Implemented route table (TASK-005, 2026-11-17)

The route table lives in `src/app/routes/route-table.js`, and `src/app/routes/router.jsx` builds the router from it. Each entry has a layout (`public`, `operational` or `settings`), an access rule (`public`, `session`, `store(codes)` or `platform(codes)`), an optional `unavailable` reason, and a navigation section. It differs from `CONTEXT.md` §4 as follows:
- **No role names.** Two routes have permission rules: `/customers/groups` (`customer.groups.manage`) and `/fulfillments` (`fulfillment.*`). Every other protected route is `session`, because the backend defines no permission code for it.
- **Unavailable routes.** The secret-key-only areas are marked unavailable and left out of navigation: `/settings/store`, `/settings/sales-channels`, `/settings/api-keys`, `/inventory/stock-levels` and `/inventory/locations`. `ADMIN-REQ-2026-11-17-human-session-admin-endpoints` tracks them.
- **New routes.** `/login/device` (ADR-029) and `/auth/callback` (OIDC) were added. *TASK-019:* `/feedback/reviews` and `/feedback/reports`, gated by `feedback.moderate`. `/accept-invite` uses `POST /invites/accept`, not `GET /invites`.

Guards: `RequireSession` sends each session status to its step and remembers a safe return path. `AuthStepRoute` keeps the auth steps in order. `RequireAccess` shows access-denied in place. Guards control rendering only; the backend authorizes every request.

### Current identity and store context (TASK-020, 2026-11-20)

Backend [E02-T17](../backend-api/tasks/completed/E02-T17-current-identity-endpoint.md) and [ADR-038](../backend-api/adr/038-admin-client-staff-api-access.md) D2/D10.
- **Permissions.** `useCurrentIdentity()` (`@features/iam`) reads `GET /iam/me` once per session (the key includes `authIdentityId`; the cache is cleared when a session ends). `RequireAccess` and the navigation evaluate route rules against it. Store rules pass when *some* store grants the code. Platform permissions are empty without MFA (ADR-036 D6). While it loads, permission routes show "Checking your access…"; if it fails, grants are unknown and the backend's 403 decides (TASK-005 D1).
- **Refresh.** The result is a hint. Every 403 refetches it (`onForbidden` in the HTTP client → `invalidateIdentityOnForbidden`), except a step-up challenge and a 403 from `/iam/me` itself.
- **Store context.** `useCurrentStore()` (`@features/storeconfig`): stores come from `stores[]`, names from `GET /stores/{storeId}`. One store is chosen automatically; with several, the person chooses (no server default), and the choice is remembered per browser only while it is still listed. A listed store whose summary returns 404/403 (deleted stores keep their grants, backend finding F1) is shown as unavailable. No store grants: "No store access".

## Route families proposed

- Public: `/login`, `/login/mfa`, `/accept-invite`, `/unauthorized`.
- Operational: dashboard, system monitoring, catalog/inventory, pricing, customer, order/fulfillment, and payment routes.
- Settings: store, regions, sales channels, and API keys under an administrator-only settings shell.

Use nested layouts, route-level loading/error handling, and lazy-loaded feature pages if supported by the chosen router and build baseline. The concrete route table remains in `CONTEXT.md` section 4 pending API/product confirmation.

## Needs confirmation

- ~~Exact role names, role-to-route/action matrix, and whether permissions are claims or fetched capabilities.~~ TASK-005: there are no role names. Route rules use backend permission codes (ADR-028 store, ADR-036 platform), fetched from `GET /iam/me` (TASK-020, see below).
- ~~Login/MFA/invite endpoints, request/response shapes, expiry semantics, refresh behavior, logout/revocation, and failure states.~~ Resolved by TASK-004 (see above). Still open: which IdP the backend is configured with.
- Whether users can have multiple roles and how role changes affect an active session.
- ~~Exact router package/version.~~ `react-router` 7.18.5 (TASK-005).

## Acceptance criteria

- Authentication states and transitions are specified for anonymous, MFA-pending, authenticated, expired, and invite-pending users.
- Route access is derived from an agreed authorization matrix, with backend enforcement identified.
- Redirect, refresh, logout, and unauthorized behaviors have focused tests.

## Source mapping

`CONTEXT.md` sections 3–4 and the security caveats above.
