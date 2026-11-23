# TASK-015: Verify end-to-end readiness

- **Status:** Backlog
- **Priority:** P3
- **Plan:** [Integration and readiness](../../plans/05-integration-and-readiness.md)
- **Specification:** All specifications under [`../../specs/`](../../specs/)
- **Depends on:** [TASK-004](../completed/TASK-004-implement-authentication-lifecycle.md), [TASK-005](../completed/TASK-005-add-route-access-and-navigation-rules.md), [TASK-006](../completed/TASK-006-build-responsive-application-shells.md), [TASK-007](../completed/TASK-007-implement-catalog-and-inventory.md), [TASK-008](./TASK-008-implement-pricing-and-promotions.md), [TASK-009](../completed/TASK-009-implement-store-configuration.md), [TASK-010](../completed/TASK-010-implement-customer-management.md), [TASK-011](../active/TASK-011-implement-order-and-fulfillment.md), [TASK-012](../completed/TASK-012-implement-payment-operations.md), [TASK-013](./TASK-013-implement-system-operations.md), [TASK-014](./TASK-014-integrate-cross-domain-recovery.md)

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
