# TASK-015: Verify end-to-end readiness

- **Status:** Backlog
- **Priority:** P3
- **Plan:** [Integration and readiness](../../plans/05-integration-and-readiness.md)
- **Specification:** All specifications under [`../../specs/`](../../specs/)
- **Depends on:** [TASK-004](../completed/TASK-004-implement-authentication-lifecycle.md), [TASK-005](../completed/TASK-005-add-route-access-and-navigation-rules.md), [TASK-006](../completed/TASK-006-build-responsive-application-shells.md), [TASK-007](./TASK-007-implement-catalog-and-inventory.md), [TASK-008](./TASK-008-implement-pricing-and-promotions.md), [TASK-009](./TASK-009-implement-store-configuration.md), [TASK-010](./TASK-010-implement-customer-management.md), [TASK-011](./TASK-011-implement-order-and-fulfillment.md), [TASK-012](./TASK-012-implement-payment-operations.md), [TASK-013](./TASK-013-implement-system-operations.md), [TASK-014](./TASK-014-integrate-cross-domain-recovery.md)

## Scope

Run the agreed focused/unit, route/access, contract, accessibility, responsive, and end-to-end checks against the delivered scope; capture remaining gaps and release blockers.

## Acceptance criteria

- Critical user journeys and denied/expired/error paths pass automated checks.
- Build, lint, and test commands pass for the agreed supported configuration.
- Accessibility and responsive checks have recorded evidence.
- Any unmet requirement or unavailable backend contract remains documented as a blocker, not marked complete.

## Carried over from TASK-004

- **Live authentication check.** Run sign-in end to end against the real OIDC provider and a backend with IAM configured: MFA, device verification, the 15-minute expiry, the invite flow and step-up. In TASK-004 these were exercised only against stubs. Two things blocked a live run: the IdP is unnamed, and the local backend returned 500 `INTERNAL_ERROR` for `/auth/login` and `/auth/mfa`.
- ~~**Pending backend requests:** `ADMIN-REQ-2026-11-17-admin-origin-cors.md` and `ADMIN-REQ-2026-11-17-invitee-identity-provisioning.md` (invitees without an identity cannot sign in).~~ Delivered 2026-11-19: CORS allow-list (backend E10-T04-A, `STORE_CORS_ALLOWED_ORIGINS`) and invitee provisioning at acceptance (E02-T18; first login is `AUTHENTICATED` with `phoneVerificationRequired=true`, no MFA for store roles). Include both in the live check.

## Carried over from TASK-005

- **Permission source.** When `GET /iam/me` is accepted (`ADMIN-REQ-2026-11-17-current-identity-permissions.md`), replace the provisional `loadGrants` in `src/features/iam/api/permissions-source.js`. Then check navigation and access-denied behaviour against real store and platform permissions.
- **Unavailable areas.** When `ADMIN-REQ-2026-11-17-human-session-admin-endpoints.md` is answered, make those routes available or remove them as decided.

## Carried over from TASK-019

- **Live moderation check.** Verify review moderation against a backend with IAM and feedback working: list, hide/restore, reply versioning, reports. It was built against the source contract (`ab920a5`) and stub backends only.
- **Replace the store picker.** Once `GET /iam/me` exists, replace the provisional manual store ID (`features/storeconfig`) with the caller's store list. `GET /iam/me` is approved (backend E02-T17); this is now [TASK-020](../active/TASK-020-adopt-current-identity-and-store-context.md).
