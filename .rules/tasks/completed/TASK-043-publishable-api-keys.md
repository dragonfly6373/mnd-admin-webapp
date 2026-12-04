# TASK-043: Publishable API keys for a store

- **Status:** Completed (autopilot run 25, 2026-12-04; proposed run 23, approved under autopilot). Host e2e pending.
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

## Built (run 25)
- `storeconfig`: `api/api-keys-api.js` (list, create, patch, revoke), `hooks/useApiKeys.js` (`useApiKeys`, `useCreateApiKey` with `gcTime: 0`, `useUpdateApiKey`, `useRevokeApiKey`; writes go through the shared `useGuardedWrite` = `withStepUp` STORE_SETTINGS_CHANGE, target the store; every outcome refreshes the list), `utils/api-key-form.js`, `components/ApiKeyDialogs.jsx` (`NewKeyDialog`, `TokenDialog`, `KeyChannelsDialog`, `RevokeKeyDialog`), `pages/ApiKeysPage.jsx` at `/settings/api-keys` (lazy export in the feature index).
- Route: `Access.any(store('store.api_keys.manage'), platform('platform.api_keys.manage'))`, listed in the Settings navigation; `API_KEYS_PLANNED` and its unavailable entry are removed. A market stall with only the store code gets an explanation and no request; no request without a code; 403 is the access-denied state.
- List: title, redacted key, channel names (ID when the channel list is unreadable), status, last used, created, created by. Row menu: "Change channels" (all keys; a revoked key can only lose channels) and "Revoke" (active keys; the confirmation names the channels still linked, and a 409 is explained and the list refreshed).
- Create: title (1-255, trimmed) and enabled channels only (<= 20); a not-replay-safe call, so an unknown outcome locks the form and says to check the list. The token shows once in `TokenDialog` (copy button, "I have copied it"); it is never in the list, a cache entry outlives nothing (`gcTime: 0`) and it is never logged.
- `store.api_keys.manage` added to `ALL_STORE_PERMISSIONS` in `render-app.jsx` and `e2e/support/backend.js` (it is in the backend `StorePermission`).
- Navigation tests updated (`route-table.test.js`, `App.routes`: Settings nav now ends with API keys; the "unavailable route" test now uses `/payments/refunds`).
- **Not built:** the platform store picker (`GET /system/stores`): a platform operator acts in the current store here, and platform screens belong to mnd-system-webapp (ADR-002 B). See the question in the run 25 report.

## ASSUMPTION (needs user confirmation)
- The API keys entry is listed for every holder of either code, in any store kind; a stall holder sees the explanation. `route-table.js`, `ApiKeysPage.jsx`.
- Revoke is offered even while channels are linked (the store refuses with 409, which is explained) instead of being disabled, because a disabled channel does not block it. `RevokeKeyDialog`.

## Verified (run 25)
- vitest: `App.api-keys` (new, 10), `src/features/storeconfig` (+2 files), `App.routes`, `src/app/routes`, `App.shell`, `App.storeconfig`, `App.store-kind`, `App.team`, `tests/architecture`: all pass; `npm run lint` clean; `npm run build` passes. `e2e/api-keys.spec.js --list`: 2 cases (desktop + mobile); Playwright run host-only. Live: SKIPPED: host-only (live suite). Full suite: not run (scoped per testing plan).

## Run 26 evidence
- Run 25 merged: `main` = `sandbox/main` = `f101396`. Host full gate at `97fe108`: lint, build, Playwright 186/186, vitest 1059/1060; the one failure (`App.pricing` stall) was a real kindPending race, fixed in `f101396`. Follow-up (run 26): `ApiKeysPage` waits for `kindPending` (loading state, no keys request), test in `App.kind-pending.test.jsx`.
