# TASK-008: Implement pricing and promotions

- **Status:** Blocked (2026-11-20). Backend accepted the request: E05-T09 is planned (Wave 3) but has no brief and is not started.
- **Priority:** P2
- **Plan:** [Commerce workflows](../../plans/03-commerce-workflows.md)
- **Specification:** [Commerce domains](../../specs/commerce-domains.md)
- **Depends on:** [TASK-003](../completed/TASK-003-build-shared-api-and-test-foundations.md), [TASK-006](../completed/TASK-006-build-responsive-application-shells.md)

## Scope

Implement verified price-list/set, promotion, and campaign workflows, including channel/currency context where supported.

## Acceptance criteria

- Forms and tables use verified schemas, validation rules, and allowed actions.
- Successful mutations refresh affected views and validation errors map to fields or domain messages.
- Monetary values and campaign budget limits are represented using backend-approved precision and semantics.

## Backend update (2026-11-20)

The backend processed our six requests on 2026-11-18 ([processing summary](../../backend-api/docs/ADMIN_WEBAPP_REQUESTS_PROCESSING_SUMMARY.md), [ADR-038](../../backend-api/adr/038-admin-client-staff-api-access.md)–041, [admin staff API plan](../../backend-api/plans/admin-staff-api-plan.md)).

- **Planned:** E05-T09: staff price lists, promotions (list, detail, update), campaigns and budgets with `pricing.manage`/`promotion.manage` or the platform equivalents, under `/stores/{storeId}/…`. Shared across stores ([ADR-038](../../backend-api/adr/038-admin-client-staff-api-access.md) D6); writes default to `owner` only.
- The key-only `POST /promotions` is **not** widened for humans ([ADR-038](../../backend-api/adr/038-admin-client-staff-api-access.md) D3).
- **Next:** wait for the E05-T09 brief to be activated; resume when it is approved.
