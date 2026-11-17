# TASK-005: Add route access and navigation rules

- **Status:** Completed 2026-11-17. All acceptance criteria are met and tested. Pending backend requests (D1, D2) are tracked below and in [TASK-015](../backlog/TASK-015-verify-end-to-end-readiness.md).
- **Priority:** P1
- **Plan:** [Identity and application shell](../../plans/02-identity-and-application-shell.md)
- **Specification:** [Identity and routing](../../specs/identity-and-routing.md)
- **Depends on:** [TASK-004](../completed/TASK-004-implement-authentication-lifecycle.md)

## Scope

Implement public/protected nested routes, role-aware route guards, safe return navigation, lazy loading, and route-level error/loading behavior using the agreed router and verified permission matrix.

## Acceptance criteria

- Every approved route has an explicit access rule and correct layout assignment.
- Direct navigation, expired sessions, insufficient roles, and invite-pending access are tested.
- Unauthorized UI behavior does not imply backend authorization has been replaced.

## Discovery (2026-11-17)

Sources: `CONTEXT.md` §3–4 (proposed route table and roles) and backend source at `mnd-store-api` `8b3ece5`: `IamSecurityConfiguration`, `IamSecurityPrincipal`, `StorePermission`, `PlatformPermission`, and the `StoreRoleController`/`PlatformRoleController` endpoints.

**Roles do not exist as proposed.** `CONTEXT.md` gates routes by `Admin`, `Editor`, `Viewer`, `Customer Support` and `Warehouse`. The backend has no such roles. It uses:
- **Store-scoped permissions** (ADR-028), resolved per store: `store.roles.manage`, `store.roles.grant`, `customer.groups.manage`, `fulfillment.warehouse`, `fulfillment.self_delivery`, `fulfillment.risk_clearance`, `feedback.moderate`, `feedback.surveys.manage`, `feedback.ideas.manage`. Default store roles are `owner`, `manager`, `warehouse`, `driver`, and a risk role.
- **Platform permissions** (ADR-036): `platform.roles.manage`, `platform.roles.grant`, `platform.feedback.surveys.manage`, `platform.feedback.ideas.manage`.

Catalog, pricing, orders and payments have no permission codes; for those, any human session passes the route filter.

**The client cannot see its own permissions.** The backend resolves the principal's stores and permissions on each request, but no endpoint returns them to the caller. There is no `/me` endpoint for IAM; `/me/feedback` only lists surveys. `LoginResponse` and the MFA/device responses carry no permissions either.

**Several proposed routes are unreachable for a human session.** `IamSecurityConfiguration` limits these to API keys, which the browser must never send:

| Backend path | Required authority | Affected proposed routes |
| --- | --- | --- |
| `/stores`, `/stores/**` (except reviews, surveys and rating summary) | `SECRET_API_KEY` | `/settings/store` |
| `/sales-channels/**` | `SECRET_API_KEY` | `/settings/sales-channels` |
| `/keys/**` | `API_KEY` | `/settings/api-keys` |
| `GET /inventory/**` | `SECRET_API_KEY` | `/inventory/stock-levels`, `/inventory/locations` |
| `POST /promotions` | `SECRET_API_KEY` | `/pricing/promotions` (create) |

Human sessions (`IAM_AUTHENTICATED`) can reach `GET /products/**`, `GET /categories/**`, `GET /prices`, `GET /regions/**`, store reviews and surveys, and everything under `anyRequest()`. That covers orders, customers, fulfillments, payments and workflows at the filter level; services may still check store permissions.

**Router.** No router is installed. `CONTEXT.md` proposes React Router v6 Data APIs. The current line, `react-router` 7.18.5 (released 2026-10-27), keeps that API in one package and works with React 19. Proposed choice: `createBrowserRouter`, lazy routes, `errorElement`.

## Decisions (2026-11-17, user-approved)

- **D1: Permission source.** Guards are keyed on backend permission codes, not the proposed role names. The source is `GET /iam/me`, requested in `.rules/backend-api/input/ADMIN-REQ-2026-11-17-current-identity-permissions.md` (**blocker, pending**). Until the backend accepts it, a clearly provisional adapter reports permissions as *unknown*. Guards then check only that the user is signed in, and a backend 403 shows the access-denied state.
- **D2: Secret-key-only areas.** Store settings, sales channels, API keys, inventory and promotion creation stay in the route table, marked `unavailable` and left out of navigation. Direct navigation explains why. Access is requested in `.rules/backend-api/input/ADMIN-REQ-2026-11-17-human-session-admin-endpoints.md` (**blocker, pending**).
- **Router.** `react-router` 7.18.5 with `createBrowserRouter`.

## Implementation (2026-11-17)

- **`src/app/routes/route-table.js`:** every route from `CONTEXT.md` §4, plus `/login/device` and `/auth/callback`, each with layout, access rule, `unavailable` reason and navigation section. `navigationFor(evaluate, layout?)` drops unavailable and denied routes and lists unverified ones.
- **`src/app/routes/router.jsx`:**
  - `buildRoutes()` builds the tree:
    - public auth steps;
    - `RequireSession` → `OperationalLayout` → feature routes;
    - `settings` → `SettingsLayout` (an index route redirects to the first available settings page);
    - `*` → not found.
  - Route-level `errorElement`s.
  - Pages are loaded lazily (`PlannedPage` stands in until TASK-007…013), with `Suspense` in the shell.
- **`src/app/bootstrap.js`:** creates the services and router and starts the session before the first render, so an IdP callback or invite link is handled before any guard runs. The session navigates through the router. `main.jsx` uses it.
- **`features/iam`:**
  - `utils/access.js`: `Access` rules, `evaluateAccess` (allowed / unverified / denied; unknown rule kinds are denied), `pathForStatus`.
  - `utils/return-path.js`: `safeReturnPath` rejects absolute and protocol-relative URLs, backslashes, control characters and auth pages.
  - `api/permissions-source.js`: the **provisional** adapter (makes no request, reports grants as unknown) and `toGrants` for the requested `/iam/me` shape.
  - `hooks/useAccess.js`.
  - `components/RouteGuards.jsx`: `RequireSession`, `AuthStepRoute`, `CallbackRoute`, `RequireAccess`.
  - `pages/AccessDeniedPage.jsx`. `SessionMenu` moved to its own file, and `AuthGate` was removed.
  - The session store sanitizes every return location, and `signIn({ returnTo })` carries it through the IdP redirect.
- **Dependency:** `react-router` 7.18.5, pinned exactly.

## Verification (2026-11-17)

- **`npm run lint`:** 0 problems.
- **`npm test`:** 14 files, 148 tests passed.
  - `access.test.js` (17): rule evaluation; `safeReturnPath` against open-redirect, malformed and loop inputs; status → path.
  - `route-table.test.js` (7): every route has an explicit access rule and layout, and is registered behind `RequireSession` in its own layout (checked with `matchRoutes`). Public routes sit outside it. Unavailable routes carry the tracking request. Navigation filtering.
  - `App.routes.test.jsx` (12):
    - a deep link while signed out returns to the same path and query, also across MFA;
    - auth steps cannot be opened out of order;
    - `/login` sends a signed-in user home;
    - an expired session returns to the same page; after sign-out the next sign-in starts at home;
    - invite-pending restricts every route;
    - navigation hides unavailable routes and marks the current page;
    - an unavailable route explains why;
    - `/settings` redirects to the first available page;
    - a 403 does not touch the session;
    - not found, and a page that throws, show the route error state.
  - `RouteGuards.test.jsx` (3): with *known* grants (adapter stubbed), a store or platform permission is enforced and access-denied renders in place, keeping the URL.
  - The TASK-004 app tests were ported to the router.
- **Mutation checks:** I broke five guards one at a time (deep link loses its return path, auth steps out of order, permission guard ignored, unavailable routes listed in navigation, sign-out keeps the previous page). Each was caught; every file was restored.
- **`npm run build`:** passes, with no Sass warnings. `PlannedPage` is split into its own chunk.
- **Browser (headless Chrome, dev server, stub backend):**
  - `/orders?status=open` while signed out → `/login` → sign in → back at `/orders?status=open`.
  - Navigation leaves out Stock levels; clicking Regions goes to `/settings/regions`; direct `/inventory/stock-levels` explains it is unavailable.
  - The first Tab stop is the skip link, and there is no horizontal overflow at 390 px.
  - Console: only `favicon.ico` 404s.

## Limitations and follow-ups

- **Permission-aware UI is dormant.** Until `GET /iam/me` lands (ADMIN-REQ D1), grants are unknown, so every signed-in person sees all available routes and the backend's 403 decides. When it lands, implement `loadGrants` in `features/iam/api/permissions-source.js` with `toGrants`, and remove the provisional marker.
- **Store choice.** Store-scoped rules pass if *any* store grants the code. Choosing a store context belongs to TASK-009.
- **Unavailable areas.** They stay unavailable until `ADMIN-REQ-2026-11-17-human-session-admin-endpoints` is answered. Promotions listing is available, but TASK-008 must not offer "create" (`POST /promotions` is key-only).
- **Unchecked endpoints.** The route table does not check that every proposed list endpoint exists; for example, collections, campaigns and blockchain transactions are unverified. Each domain task checks its own endpoints.
- **Narrow-screen navigation** is TASK-006 (carried over there).

