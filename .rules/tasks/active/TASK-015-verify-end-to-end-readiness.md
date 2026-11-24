# TASK-015: Verify end-to-end readiness

- **Status:** Active (partial slice, started 2026-11-23). Non-live slice done 2026-11-24 (see "Stubbed verification"). Live checks still blocked: no live backend or OIDC IdP is available (see "Live-run readiness"). Waiting on `ADMIN-REQ-2026-11-23-local-oidc-idp-and-dev-stack.md` (filed 2026-11-23, user decision; still unanswered on 2026-11-24 at backend `709b58d`). Stubbed browser evidence now covers every delivered journey (2026-11-24). Next action: when the backend answers, add the live-backend Playwright project and run the live checks below.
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
- ~~**`.rules/local.env` is not gitignored**~~ Fixed 2026-11-24: `.gitignore` now has a `.rules/local.env` rule (`git check-ignore -v` matches it).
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

### Stubbed verification (2026-11-24, admin `e3c813c` + `.gitignore` change; extended at `559a11c`)

**Backend request check.** `ADMIN-REQ-2026-11-23-local-oidc-idp-and-dev-stack.md` has no answer. It is still in `input/`, and the only new backend commits since 543adcf (`336f93d`, `4c0343b`, E19-T03 local market) do not touch IAM or the dev stack.
Rechecked later on 2026-11-24 at backend `709b58d`: still unanswered. None of the 22 commits since `4c0343b` touch the compose files, `run.sh`, application config or an IdP. The IAM ones (E02-T23 local market permissions, E02-T24 buyer self-registration at first OIDC login) add no local issuer.

**Commands** (Node 22.22.2, Playwright 1.65.1 Chromium). All pass:

| Command | Result |
| --- | --- |
| `npm run build` | Pass: 251 modules, no warnings |
| `npm run lint` | Pass: no findings |
| `npm test` (Vitest, jsdom) | Pass: 58 files, 440 tests. The jsdom "HTMLCanvasElement getContext() not implemented" notice is expected (axe-core probes canvas) and is not a failure |
| `npm run test:e2e` (stubbed `/api`) | Pass: 68 tests (34 specs × `desktop` Desktop Chrome and `mobile` Pixel 7), 53 s. Was 32 tests before the auth, access and moderation specs were added |

**Evidence per journey.** "Browser" means Playwright with a stubbed `/api`: `axeViolations(page)` is real-browser axe (colour contrast included) and must return `[]`, and "fits" means no sideways page scroll (`scrollWidth - clientWidth <= 0`) at both desktop and Pixel 7 widths, with a full-page screenshot saved to `test-results/` (gitignored). "jsdom" means Vitest with `@common/testing/a11y.js` axe, which cannot check contrast or layout.

| Journey | Accessibility (axe) | Responsive (desktop/phone) | Where |
| --- | --- | --- | --- |
| Store switcher, `GET /iam/me` store list (TASK-020) | Browser: open switcher, contrast included | Browser: one / none / several stores, stale stored store dropped, focus return | `e2e/store-switcher.spec.js` |
| Store settings, step-up save, sales channels drawer, regions (TASK-009) | Browser: settings (contrast included), channel edit drawer | Browser: settings form and drawer fit | `e2e/store-settings.spec.js`; jsdom `App.storeconfig.test.jsx` |
| Catalog: product list and editor, inventory item and adjust dialog (TASK-007) | Browser: list, editor, inventory, dialog | Browser: all fit | `e2e/catalog.spec.js`; jsdom `App.catalog.test.jsx` |
| Customers: list, detail, groups and add dialog, field policy with step-up (TASK-010) | Browser: all screens | Browser: all fit | `e2e/customers.spec.js`; jsdom `App.customers*.test.jsx`, `App.customer-*.test.jsx` |
| Orders, read-only: list, detail, change history (TASK-011 delivered part) | Browser: all three screens | Browser: all fit | `e2e/orders.spec.js`; jsdom `App.orders.test.jsx` |
| Payments: payments tab, capture dialog (TASK-012) | Browser: tab and dialog | Browser: both fit | `e2e/payments.spec.js`; jsdom `App.payments.test.jsx` |
| Review moderation: list, status filter, hide dialog, reply drawer, delete-reply confirmation, reports queue and its empty state, 403 with `/iam/me` refetch (TASK-019) | Browser: all eight screens, contrast included | Browser: all fit; focus checked on the delete confirmation | `e2e/moderation.spec.js` (4 specs); jsdom `App.feedback.test.jsx` (15 tests) |
| Sign-in, rejected ID token, MFA (code, wrong code, recovery code), device verification (send, enter code), invite accept, step-up dialog (method choice, phone code sent, wrong code) (TASK-004) | Browser: all eleven screens, contrast included | Browser: all fit; initial focus on each code field checked | `e2e/auth.spec.js` (5 specs); jsdom `App.auth.test.jsx` (8 tests) |
| Route access and session states: deep link returns after sign-in, denied in place (no nav entry, dashboard link), standalone `/unauthorized`, backend 403 keeps the session, 401 expiry with return to the page, the 15-minute timer expiry (`page.clock`), signed-out notice, 5xx error state with retry, not found in the shell (TASK-004/TASK-005) | Browser: denied, `/unauthorized`, 403, expired, signed out, server error, not found | Browser: all fit | `e2e/access.spec.js` (9 specs); jsdom `App.routes.test.jsx` (13 tests) |
| Application shell: nav disclosure, Escape/focus, breadcrumbs, focus on navigation (TASK-006) | No shell-only axe check. The shell is part of every browser axe scan above (axe runs on the whole page) | Browser: the phone "Menu" toggle is used by every spec on `mobile` | `App.shell.test.jsx` (9 tests) |
| Shared widgets (TASK-016..018) | jsdom: 9 widget test files and the `/__ui` review page | Exercised through the journeys above | `src/common/components/ui/*.test.jsx`, `App.ui.test.jsx` |

**Gaps (not release-ready):**
- ~~No real-browser axe or phone-width evidence for sign-in and MFA screens, access-denied and session-expired states, or review moderation.~~ Closed 2026-11-24: `e2e/auth.spec.js`, `e2e/access.spec.js`, `e2e/moderation.spec.js`.
- ~~The denied, expired and error paths pass only in jsdom.~~ Closed 2026-11-24: they now pass in Chromium too. The one path still jsdom-only is a page that throws during render (route error boundary); a browser test would need a deliberately broken page in the app.
- The browser specs sign in through the dev "paste an ID token" form, never through a real OIDC redirect (`/auth/callback`). That path stays unverified until there is an IdP.
- Nothing has run against a live backend (see "Live-run readiness").
- On phone width, wide tables (e.g. reviews) scroll inside their keyboard-focusable `table-scroll` region and the page itself does not scroll sideways. This is the agreed pattern, not a defect, but row actions sit off-screen until the table is scrolled.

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
