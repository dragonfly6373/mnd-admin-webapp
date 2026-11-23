# TASK-015: Verify end-to-end readiness

- **Status:** Active (partial slice, started 2026-11-23). Blocked: no live backend or OIDC IdP is available (see "Live-run readiness"). Waiting on `ADMIN-REQ-2026-11-23-local-oidc-idp-and-dev-stack.md` (filed 2026-11-23, user decision). Next action: when the backend answers, add the live-backend Playwright project and run the checks below.
- **Priority:** P3
- **Plan:** [Integration and readiness](../../plans/05-integration-and-readiness.md)
- **Specification:** All specifications under [`../../specs/`](../../specs/)
- **Depends on:** [TASK-004](../completed/TASK-004-implement-authentication-lifecycle.md), [TASK-005](../completed/TASK-005-add-route-access-and-navigation-rules.md), [TASK-006](../completed/TASK-006-build-responsive-application-shells.md), [TASK-007](../completed/TASK-007-implement-catalog-and-inventory.md), [TASK-008](../backlog/TASK-008-implement-pricing-and-promotions.md), [TASK-009](../completed/TASK-009-implement-store-configuration.md), [TASK-010](../completed/TASK-010-implement-customer-management.md), [TASK-011](./TASK-011-implement-order-and-fulfillment.md), [TASK-012](../completed/TASK-012-implement-payment-operations.md), [TASK-013](../backlog/TASK-013-implement-system-operations.md), [TASK-014](../backlog/TASK-014-integrate-cross-domain-recovery.md)

## Partial slice (2026-11-23)

Started early as a partial slice, at the user's request. **Dependencies are incomplete:** TASK-008 (staff pricing routes; task-ID clarification in `.rules/backend-api/input/ADMIN-REQ-2026-11-23-e05-t09-task-id-collision.md`), TASK-011 (writes and fulfillment wait for backend E08-T04 and E09-T06), TASK-013 (waits for E13) and TASK-014 are not done. Rechecked against `mnd-store-api` 543adcf (commit 2483da5). This slice covers only completed work: live-backend checks of the delivered scope (authentication and `GET /iam/me`, store configuration, catalog, customers, read-only orders, payments, moderation). The full task stays open until the dependencies are done.

### Live-run readiness (checked 2026-11-23, backend 543adcf)

**Result: no live run is possible yet.** Blocked on the backend and the IdP. No checks below have been run live.

- **How the backend starts.** `./run.sh dev` runs `mvn spring-boot:run` with the `dev` profile on port 8081 (the admin dev server proxies `/api` there, so CORS is not needed in dev). `STORE_CORS_ALLOWED_ORIGINS` (`store.http.cors.allowed-origins`) is empty by default, which means no cross-origin access; it is needed only when the app is served from another origin. Nothing was listening on 8081.
- **Docker stack is stale.** The running Compose stack (`java-store-postgres` on 5433, `java-store-redis`, `java-store-tomcat`, `java-store-httpd` on 443/8088) uses a Tomcat image built 2026-10-20, before the IAM work. It has no `IAM_*` or `STORE_CORS_*` variables. `https://localhost/health/readiness` and `POST https://localhost/auth/login` both return 500 `INTERNAL_ERROR`; the Tomcat log shows `NoResourceFoundException: No static resource auth/login`, so the route does not exist in that build.
- **No IdP is configured.** `IAM_OIDC_ISSUER_URI` and `IAM_OIDC_AUDIENCE` are empty by default, and no local IdP (for example Keycloak) exists in either Compose file. The backend spec allows "a single generic OIDC issuer configured per deployment", but none has been chosen. The only issuer used so far is `https://accounts.google.com` with a dummy audience, in the backend's E01-T12 Cloud Run logging check. With no issuer, current code answers `/auth/login` with 503 `INTERNAL_ERROR` "OIDC login is not configured" (`IamAuthenticationService.verifiedJwt`).
- **Also needed for a live run:** a staff identity granted `STORE_OWNER` through `IAM_RBAC_BOOTSTRAP_STORE_OWNERS` (and a second account for a manager) once it has signed in, a migrated database (the Tomcat stack runs with `SPRING_FLYWAY_ENABLED=false`), and phone/TOTP delivery for step-up (`IAM_ZALO_ZNS_DEVELOPMENT_MODE` or SMTP).
- **`.rules/local.env` is not gitignored** (`git check-ignore` finds no rule), although §4 of RULES.md says it is. Add an ignore rule before the file is created.
- **Decision (user, 2026-11-23):** do not set up an IdP on the admin side. Filed `.rules/backend-api/input/ADMIN-REQ-2026-11-23-local-oidc-idp-and-dev-stack.md`, which asks for a local OIDC issuer with test users, a non-browser way to get ID tokens, backend wiring, a current stack with migrations and seed data, and documented CORS values.
- **Not started:** the live-backend Playwright project. Its design depends on how the IdP is provided (real redirect, or a pasted ID token in a dev build).

| Check | Status |
| --- | --- |
| Authentication: login, MFA, device verification, 15-minute expiry, invite, step-up (TASK-004) | Blocked: no IdP, no current backend |
| `GET /iam/me`, real grants, store list, 403 refetch (TASK-005/TASK-020) | Blocked: needs authentication |
| Store configuration: settings, step-up, channels, 409, regions (TASK-009) | Blocked: needs authentication |
| Catalog and inventory (TASK-007) | Blocked: needs authentication |
| Customers (TASK-010) | Blocked: needs authentication |
| Orders, read-only (TASK-011 delivered part) | Blocked: needs authentication |
| Payments (TASK-012) | Blocked: needs authentication |
| Review moderation (TASK-019) | Blocked: needs authentication |

## Scope

Run the agreed focused/unit, route/access, contract, accessibility, responsive, and end-to-end checks against the delivered scope; capture remaining gaps and release blockers.

## Acceptance criteria

- Critical user journeys and denied/expired/error paths pass automated checks.
- Build, lint, and test commands pass for the agreed supported configuration.
- Accessibility and responsive checks have recorded evidence.
- Any unmet requirement or unavailable backend contract remains documented as a blocker, not marked complete.

## Tooling

- Browser tests run with Playwright (`npm run test:e2e`, added in TASK-020): `e2e/*.spec.js`, a stubbed `/api` in `e2e/support/backend.js`, and `axeViolations(page)` for real-browser axe checks. Extend it for the critical journeys here. A live-backend project (no `/api` stub, real IdP) is still to be added.

## Carried over from TASK-004

- **Live authentication check.** Run sign-in end to end against the real OIDC provider and a backend with IAM configured: MFA, device verification, the 15-minute expiry, the invite flow and step-up. In TASK-004 these were exercised only against stubs. Two things blocked a live run: the IdP is unnamed, and the local backend returned 500 `INTERNAL_ERROR` for `/auth/login` and `/auth/mfa`.
- ~~**Pending backend requests:** `ADMIN-REQ-2026-11-17-admin-origin-cors.md` and `ADMIN-REQ-2026-11-17-invitee-identity-provisioning.md` (invitees without an identity cannot sign in).~~ Delivered 2026-11-19: CORS allow-list (backend E10-T04-A, `STORE_CORS_ALLOWED_ORIGINS`) and invitee provisioning at acceptance (E02-T18; first login is `AUTHENTICATED` with `phoneVerificationRequired=true`, no MFA for store roles). Include both in the live check.

## Carried over from TASK-005

- **Permission source.** When `GET /iam/me` is accepted (`ADMIN-REQ-2026-11-17-current-identity-permissions.md`), replace the provisional `loadGrants` in `src/features/iam/api/permissions-source.js`. Then check navigation and access-denied behaviour against real store and platform permissions.
- **Unavailable areas.** When `ADMIN-REQ-2026-11-17-human-session-admin-endpoints.md` is answered, make those routes available or remove them as decided.

## Carried over from TASK-019

- **Live moderation check.** Verify review moderation against a backend with IAM and feedback working: list, hide/restore, reply versioning, reports. It was built against the source contract (`ab920a5`) and stub backends only.
- **Replace the store picker.** Once `GET /iam/me` exists, replace the provisional manual store ID (`features/storeconfig`) with the caller's store list. `GET /iam/me` is approved (backend E02-T17); this is now [TASK-020](../completed/TASK-020-adopt-current-identity-and-store-context.md).

## Carried over from TASK-020

- **Live identity check.** Against a running backend, check `GET /iam/me` with real grants: store list and names, a deleted store shown unavailable, a `403` refetch, and the empty `platformPermissions` when MFA is off. It was verified only against stubs (Vitest and Playwright).

## Carried over from TASK-009

- **Live store-configuration check.** Against a running backend, as an owner and as a manager: read and save store settings with a real step-up (phone code and authenticator), including the default channel/location pair and clearing the reservation expiry. Create and edit a sales channel, including the `409` when disabling a store's default channel. Check the regions list. Verified only against stubs (Vitest and Playwright).
