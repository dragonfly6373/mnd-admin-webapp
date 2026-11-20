# TASK-010: Implement customer management

- **Status:** Blocked (2026-11-20). Backend accepted the request: E06-T12 is planned (Wave 3) but not started.
- **Priority:** P2
- **Plan:** [Commerce workflows](../../plans/03-commerce-workflows.md)
- **Specification:** [Commerce domains](../../specs/commerce-domains.md)
- **Depends on:** [TASK-003](../completed/TASK-003-build-shared-api-and-test-foundations.md), [TASK-006](../completed/TASK-006-build-responsive-application-shells.md), [TASK-020](../completed/TASK-020-adopt-current-identity-and-store-context.md)

## Scope

Implement customer list/detail/address and customer-group workflows using confirmed contracts and data-access permissions.

## Acceptance criteria

- PII is shown only to approved roles and follows the product's masking/access requirements.
- Search, pagination, detail loading, empty/error states, and approved mutations are tested.
- Customer changes invalidate affected customer and group views.

## Backend update (2026-11-20)

The backend processed our six requests on 2026-11-18 ([processing summary](../../backend-api/docs/ADMIN_WEBAPP_REQUESTS_PROCESSING_SUMMARY.md), [ADR-038](../../backend-api/adr/038-admin-client-staff-api-access.md)–041, [admin staff API plan](../../backend-api/plans/admin-staff-api-plan.md)).

- **Planned:** E06-T12: staff customer list, search, detail and group membership with `customer.read`.
- **Field rules** ([ADR-038](../../backend-api/adr/038-admin-client-staff-api-access.md) D7, user decision Q2): `customer.read` shows id, `has_account`, `created_at`, names, company and group memberships in the store. A platform administrator sets further fields per store. Contact details need `customer.contact.read`, and each view is audited. `metadata` is never returned.
- **Next:** wait for E06-T12 to be activated and approved.
