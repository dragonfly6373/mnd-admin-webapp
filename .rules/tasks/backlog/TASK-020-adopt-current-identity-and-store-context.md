# TASK-020: Adopt current identity and store context (`GET /iam/me`)

- **Status:** Ready (2026-11-20). The backend contract is approved and implemented.
- **Priority:** P1. Every store-scoped screen (TASK-007 to TASK-012, feedback) needs it.
- **Plan:** [Commerce workflows](../../plans/03-commerce-workflows.md) (a prerequisite for the whole plan)
- **Depends on:** [TASK-004](../completed/TASK-004-implement-authentication-lifecycle.md), [TASK-005](../completed/TASK-005-add-route-access-and-navigation-rules.md), [TASK-019](../completed/TASK-019-implement-review-moderation.md)
- **Backend contract:** [E02-T17](../../backend-api/tasks/completed/E02-T17-current-identity-endpoint.md) (approved 2026-11-19), [ADR-038](../../backend-api/adr/038-admin-client-staff-api-access.md) D2 and D10; store names come from [E03-T10](../../backend-api/tasks/completed/E03-T10-staff-store-settings.md) `GET /stores/{storeId}`.
- **Closes:** our request `ADMIN-REQ-2026-11-17-current-identity-permissions.md`, the TASK-005 D1 "permissions unknown" adapter, and the TASK-019 D2 provisional store picker.

## Contract (from the backend brief)

`GET /iam/me` (full IAM session only; an API key gets `403`; MFA/device challenge tokens get `401`) returns:
- `authIdentityId`, `userId` (null without a user row), `email` (null without a profile), `phoneVerified`, `mfaEnabled`;
- `platformPermissions`: empty unless MFA is enabled (ADR-036 D6);
- `stores[{ storeId, permissions }]`, sorted by store ID and code. Every store with active grants is listed, without checking that the store still exists (OD1). A deleted store can still appear (backend finding F1).

There is **no `storeName`**. Use `GET /stores/{storeId}` (`storeId`, `name`, `defaultCurrencyCode`) for display.

Caching (ADR-038 D2, D10): the result is a **hint**. Refetch it on any `403` and on session renewal. There is no server-side default store, and every store-scoped route names `{storeId}` in its path.

## Scope

- An iam query for `GET /iam/me` after sign-in, refetched on session renewal and on `403 forbidden` from store-scoped calls.
- Replace the TASK-005 provisional permission adapter: `Access.store(code)` and `Access.platform(code)` guards and navigation use the real permission sets.
- Replace the manual `StorePicker` with a store switcher fed by `stores[]`, with names from `GET /stores/{storeId}`. A store whose summary returns `404`/`403` is shown by ID as unavailable, not hidden silently. Keep the `useCurrentStore()` API (`storeId`, `setStoreId`); `provisional` becomes `false`. Remember the last chosen store per browser only if it is still in `stores[]`.
- States: zero stores (signed in, but no store access); one store (auto-select); several stores (switcher).
- Remove the "Provisional" badge and the manual ID form.

## Acceptance criteria

- Guards, navigation and actions follow `/iam/me` permissions; a backend `403` still shows the access-denied state and triggers a refetch.
- The store switcher lists only stores from `/iam/me`; a remembered store missing from the list is dropped.
- Platform-permission screens behave correctly when `mfaEnabled` is false (empty `platformPermissions`).
- Unit and route tests cover zero, one and many stores, a stale remembered store, a `403` refetch, and session renewal.
- Feedback moderation (TASK-019) keeps working with the new store source.

## Notes

- Also from the backend round (no task needed): `ApiError.field` (E01-T15) is already read by `src/common/api/api-error.js`, so check that forms map it. The CORS allow-list (E10-T04-A) is configured with `STORE_CORS_ALLOWED_ORIGINS` for local and preview only. Production is same-origin behind a gateway path, and `allowCredentials` is `false`.
