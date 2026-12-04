# TASK-043: Publishable API keys for a store

- **Status:** Proposed (autopilot, run 23, 2026-12-04). Backlog; unblocked, no product decision needed (the backend's OD1 to OD7 were approved with all A on 2026-12-01).
- **Priority:** P2 (storefront operators need a key per storefront, and today nobody can make one from the app)
- **Depends on:** TASK-009 (sales channels, completed). Replaces the `unavailable` route `/settings/api-keys` (`API_KEYS_PLANNED` in `route-table.js`, whose reason is stale: E02-T19 is built).
- **Source:** store E02-T19 (`/mnd-store-api/.rules/tasks/completed/E02-T19-staff-publishable-keys.md`), `PublishableKeyStaffController`, `StaffPublishableKey*` DTOs; store SR-08 (`GET /system/stores`).

## Contract
- `GET /stores/{storeId}/publishable-keys` (every non-deleted publishable key, revoked included, newest first: `id`, `redacted`, `title`, `createdBy`, `createdAt`, `lastUsedAt`, `revokedAt`, `salesChannelIds`), `GET …/{keyId}`, `POST` `{ title<=255, salesChannelIds? (<=20, enabled channels) }` answering the full `token` ONCE, `PATCH …/{keyId}` `{ addSalesChannelIds?, removeSalesChannelIds? }` (not both with the same ID, a revoked key cannot gain links), `DELETE …/{keyId}` revokes (a repeat keeps the first revocation; `409` while the key still opens an enabled channel, with the count).
- Access: `store.api_keys.manage` (owner by default) or `platform.api_keys.manage` (MFA); reads need the same codes; the store code does not count in a `market_stall`. Every write consumes one step-up proof (`STORE_SETTINGS_CHANGE`, target the store). A key stops working when its creator identity is deleted (show `createdBy`).
- `GET /system/stores?q&kind&status&page&limit` (`platform.api_keys.manage`): `{ id, name, kind, status }`, so a platform operator can pick the acting store.

## Scope
1. `/settings/api-keys` list (title, redacted token, linked channels, last used, status), create dialog (title, channel multi-pick from the store's enabled channels), link and unlink, revoke after a confirmation that names the channels still linked (the backend refuses while linked, so unlink first).
2. The new token shows once in `TokenDialog` (as survey result links, TASK-029): never kept in a query cache or list, never logged.
3. Writes go through `useStepUp().withStepUp` (`STORE_SETTINGS_CHANGE`); a create is not replay-safe (unknown outcome: lock, say to check the list).
4. Access: `Access.any(Access.store('store.api_keys.manage'), Access.platform('platform.api_keys.manage'))`; add `store.api_keys.manage` to `ALL_STORE_PERMISSIONS` in `e2e/support/backend.js` and `render-app.jsx` if the store list has it.
5. Market stall: explain that the store code does not reach a stall.
6. Update `API_KEYS_PLANNED` (remove) and RULES section 8.

## Out of scope
Secret keys are never managed from the browser (ADR-038 D8). The platform store picker is used only here.

## Verification
Unit tests for the API and form checks, app tests (access, list, create with step-up, token shown once, link, revoke 409 and success), a stubbed Playwright spec (desktop and phone). Live: host-only.
