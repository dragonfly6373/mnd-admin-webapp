# TASK-020: Adopt current identity and store context (`GET /iam/me`)

- **Status:** Completed (2026-11-20). Lint, 287 unit tests, the build and 10 Playwright browser tests pass. The browser check found and fixed an off-screen switcher at phone width. The live-backend check moves to TASK-015.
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

## Implementation (2026-11-20)

Verified against backend source (`CurrentIdentityController`, `CurrentIdentityView`, `StoreSettingsController`, `StoreSummary`). A raw OIDC token (an unverified phone) is accepted by `/iam/me` while it is usable (`IamAuthenticationService.authenticatedIdentityId`), so the raw-token session does not get a 401 and expire.

- **`common/api/http-client.js`:** a new `onForbidden(error, { method, path })` callback, like `onUnauthorized`.
- **`features/iam`:**
  - `api/current-identity-api.js` (replaces the provisional `permissions-source.js`): `fetchCurrentIdentity`, `toGrants`, and `invalidateIdentityOnForbidden(queryClient)`, which skips `STEP_UP_REQUIRED` and `/iam/me` itself;
  - `hooks/useAccess.js`: `useCurrentIdentity()` (`{ me, grants, isLoading, error, refetch }`, key `['iam','me',authIdentityId]`, 60 s stale) and `useAccess()` on top of it;
  - `RequireAccess` shows "Checking your access…" while a permission rule waits for `/iam/me`.
  - The public API adds `useCurrentIdentity`, `currentIdentityKey` and `invalidateIdentityOnForbidden`.
- **`app/providers/AppProviders.jsx`:** wires `onForbidden: invalidateIdentityOnForbidden(queryClient)`.
- **`features/storeconfig`:**
  - `utils/store-selection.js`: `resolveCurrentStore` and `StoreStatus` (loading, error, none, choose, ready);
  - `api/store-api.js`: `fetchStoreSummary` and `storeconfigKeys.summary(id)`;
  - `hooks/useStoreSummaries.js`: names, with 404/403 marked unavailable;
  - `StoreProvider`: context `{ status, storeId, permissions, stores, setStoreId, error, retry }`; a stale remembered store is cleared from storage;
  - `StoreList` (shared by the page and the header), `StorePicker` (a name for one store, a `Popover` switcher for several), `RequireStore` (loading, error, no access, choose);
  - `StoreIdForm` and the "Provisional" badge are removed.
- **`common/components/ui/Popover.jsx`:** `close({ returnFocus: true })` moves focus back to the trigger, through state and an effect (the React Compiler lint forbids touching the ref from `close`).
- **Test harness** (`app/testing/render-app.jsx`): `meResponse()`, `storeSummary()`, `ALL_STORE_PERMISSIONS`, `backend.fallback(key, response)` for background reads, `backend.last(key)`, and a `renderApp({ me })` option (default: store `s1` with every store code).

## Verification (2026-11-20)

- `npm run lint`: clean. `npm test`: 37 files, 287 tests pass. `npm run build`: passes.
- New or changed tests:
  - store selection rules;
  - `/iam/me` API, grants and the 403 handler;
  - `onForbidden` in the client;
  - `Popover` focus return;
  - `RouteGuards` against a stubbed `/iam/me` (known, pending, failed);
  - app tests: one, several, stale remembered, deleted and zero stores; switching from the header, with focus returned; axe on the open switcher; a 403 refetches `/iam/me`; nav hides routes without the permission, and direct navigation is denied in place; a new session reads `/iam/me` again with its own token.
- Found by the tests and fixed: the store buttons' accessible names ran together ("Store S1s1") because each leading space sat inside its own span.
- **Not done:** a live check against a backend (none was running on `localhost:8081`). It joins the TASK-015 carry-overs.

## Browser check (2026-11-20)

The user asked for Playwright for UI testing, so the browser check became an automated suite.

- **Setup:** `@playwright/test` 1.65.1 with Chromium. `playwright.config.js` starts Vite on port 5199 with OIDC forced off (dev token form). `e2e/support/backend.js` answers every `/api/*` call in the browser and fails a test on any call it has no answer for. `npm run test:e2e` runs it (`test:e2e:ui` for the UI mode). Projects: `desktop` (Desktop Chrome) and `mobile` (Pixel 7).
- **`e2e/store-switcher.spec.js`:** one store (a name, no switcher); no stores; several stores (choose from the header, focus returns, `aria-current`, Escape, and the choice survives a reload and a new sign-in); a remembered store that is no longer granted is dropped; axe on the open switcher in a real browser, so colour contrast is checked too (jsdom cannot check it).
- **Found and fixed:** `.disclosure-panel` is aligned to the end of its trigger. That suits the account menu, but the store switcher is at the start of the header, so at phone width its panel opened past the left edge and hid the store names. On desktop it covered the sidebar. Fix: a `disclosure--start` modifier in `style.scss` and the design-track copy, used by `StorePicker`. The spec now requires the panel to be fully on screen (`toBeInViewport({ ratio: 1 })`). Screenshots after the fix showed the panel under its trigger at both widths.

## Follow-ups

- **New invitees cannot onboard (found here, not in scope).** Backend E02-T18 (ADR-039 D1–D5) provisions a brand-new invitee at `POST /invites/accept` with the raw OIDC token, before any login. The session store calls `POST /auth/login` first, which returns 401 for an unknown subject, so the invite flow fails for exactly the people it is for. This needs its own task in iam: on `/accept-invite`, call accept with the ID token first, then log in.
- **Per-store permission checks on pages.** Route rules pass when *any* store grants the code. A page can now check `useCurrentStore().permissions` for the current store, for example to hide actions. Do this in the feature tasks (TASK-009 first), not globally.
- **Account menu:** `/iam/me` returns the email, and the menu could show it.
