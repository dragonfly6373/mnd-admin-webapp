# TASK-009: Implement store configuration

- **Status:** Ready (2026-11-20). Store settings, the store summary and sales channels are approved on the backend. Publishable-key management is still planned. Do TASK-020 first: it supplies the store IDs.
- **Priority:** P2
- **Plan:** [Commerce workflows](../../plans/03-commerce-workflows.md)
- **Specification:** [Commerce domains](../../specs/commerce-domains.md)
- **Depends on:** [TASK-003](../completed/TASK-003-build-shared-api-and-test-foundations.md), [TASK-006](../completed/TASK-006-build-responsive-application-shells.md), [TASK-020](../completed/TASK-020-adopt-current-identity-and-store-context.md)

## Scope

Implement approved store defaults, currencies/locales, regions/tax configuration, and sales-channel management. Keep security-sensitive API-key operations aligned with IAM ownership and approved secret handling.

## Acceptance criteria

- Settings forms read and update only verified backend-supported fields.
- Save/cancel, validation, and unsaved-change behavior are tested.
- Channel, currency, and locale context updates affect dependent views predictably.

## Note from TASK-019 (2026-11-17)

`features/storeconfig` now provides the current-store context: `StoreProvider`, `useCurrentStore`, `StorePicker` in the header, and `RequireStore`. The store ID is **provisional**: typed in by hand until `GET /iam/me`. Build store selection on this context instead of a second one.

## Backend update (2026-11-20)

The backend processed our six requests on 2026-11-18 ([processing summary](../../backend-api/docs/ADMIN_WEBAPP_REQUESTS_PROCESSING_SUMMARY.md), [ADR-038](../../backend-api/adr/038-admin-client-staff-api-access.md)–041, [admin staff API plan](../../backend-api/plans/admin-staff-api-plan.md)).

- **Store summary and settings: available.** [E03-T10](../../backend-api/tasks/completed/E03-T10-staff-store-settings.md) with [E03-T08](../../backend-api/tasks/completed/E03-T08-store-settings-step-up-guard.md) (approved 2026-11-19, V047):
  - `GET /stores/{storeId}`: `storeId`, `name`, `defaultCurrencyCode`, for any store member;
  - `GET /stores/{storeId}/settings`: supported currencies with precision, locales, default region/channel/location, reservation expiry, an `incomplete` flag;
  - `PATCH /stores/{storeId}/settings`: one atomic write with `store.settings.manage` (owner and manager by default), consuming one `STORE_SETTINGS_CHANGE` step-up proof per write; otherwise `403 STEP_UP_REQUIRED`. Reuse the existing `StepUpProvider`/`StepUpDialog` (TASK-004).
- **Sales channels: available.** [E03-T11](../../backend-api/tasks/completed/E03-T11-staff-sales-channels.md) (approved 2026-11-19, V049): list, detail, create, update and set default (`/stores/{storeId}/sales-channels`, `PUT …/sales-channels/default`) with `store.sales_channels.manage` or `platform.sales_channels.manage`. Writes also need a `STORE_SETTINGS_CHANGE` proof. Channels are shared across stores; writes default to `owner` only.
- **API keys:** secret keys are never available from the browser ([ADR-038](../../backend-api/adr/038-admin-client-staff-api-access.md) D8). Publishable keys with `store.api_keys.manage` and step-up are planned as E02-T19 (not started), so leave them out of this task.
- **Regions/tax:** only the default region is in settings; region and tax administration has no staff route. Show it read-only.
- **Scope change:** drop API keys and region/tax writes from this task; record them as follow-ups.
