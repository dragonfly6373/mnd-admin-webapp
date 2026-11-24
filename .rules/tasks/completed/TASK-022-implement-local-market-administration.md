# TASK-022: Implement local market administration

- **Status:** Completed 2026-11-24 (started the same day, user choice: "New TASK-022 local market"). Verified against stubbed backends only; the live check belongs to TASK-015. Cluster screens wait for `ADMIN-REQ-2026-11-24-local-market-platform-cluster-reads.md` (a new task once the backend answers).
- **Priority:** P2
- **Plan:** [Commerce workflows](../../plans/03-commerce-workflows.md) (new domain, no plan entry yet)
- **Depends on:** [TASK-003](../completed/TASK-003-build-shared-api-and-test-foundations.md), [TASK-005](../completed/TASK-005-add-route-access-and-navigation-rules.md), [TASK-006](../completed/TASK-006-build-responsive-application-shells.md), [TASK-020](../completed/TASK-020-adopt-current-identity-and-store-context.md)
- **Backend:** epic [19-local-market](../../backend-api/tasks/19-local-market.md), [Local Market SAD](../../backend-api/specs/02-14_SAD_Local_Market.md) §4, §8, §10; [ADR-047](../../backend-api/adr/047-local-market-residential-mvp.md); [ADR-036](../../backend-api/adr/036-platform-scoped-roles.md) D6. E19-T02 and E19-T03 are complete and approved (2026-11-23). Contract checked against `mnd-store-api` source at `9ec88be` (`modules/localmarket/api`, `dto`, `service`).

## Why

Every other admin task was blocked on unbuilt backend work on 2026-11-24 (TASK-015 on E01-T16, TASK-011 on E08-T04/E09-T06, TASK-008 on E04-T13/E05-T11, TASK-013 on E13). The backend has built the local market platform routes, and its epic says the admin and merchant screens come from this app. TASK-013 had noted the cluster routes as having no admin task.

## Scope

1. **Stall review queue** (platform staff, `platform.localmarket.manage`, which needs MFA): `/system/local-market/stalls`.
   - `GET /system/local-market/stall-applications?status=&page=&limit=`: `status` is `PENDING` (default), `VERIFIED`, `REJECTED` or `SUSPENDED`; `page` is 0-based; `limit` is at most 50; oldest first. Pagination is in the envelope `meta`.
   - Row actions by status: **Approve** (`PENDING`), **Reject** (`PENDING`, reason), **Suspend** (`VERIFIED`, reason), **Reinstate** (`SUSPENDED`).
   - `POST /system/local-market/stalls/{id}/approve` `{ documentLast4, stockLocationId, dailyFeeOverride? }`. `documentLast4` is exactly four letters or digits, checked out of band. The stock location must already be linked to the cluster's sales channel. `dailyFeeOverride` is whole VND (≥ 0, used from phase 2).
   - `/reject` and `/suspend` take `{ reason }` (1–500 characters). `/reinstate` has no body.
2. **Stall profile** (stall staff): `/settings/stall`, Settings layout.
   - `GET /stores/{storeId}/local-market/stall` needs `localmarket.read` in the store; `PATCH` needs `localmarket.manage`.
   - The PATCH sends only changed fields: `displayName`, `buildingBlock`, `unitLabel` (empty clears), `offersSelfDelivery`, `offersPickup`, `defaultOpening`, `defaultClosing`. At least one fulfillment mode, and closing after opening.
3. **Clusters**: `/system/local-market/clusters` is listed as `unavailable`. The backend has only `POST` and `PATCH` for platform staff, with no list or read (the storefront list E19-T04 is not built and shows only active clusters). Filed `ADMIN-REQ-2026-11-24-local-market-platform-cluster-reads.md`.

Out of scope: stall applications (sellers apply from the buyer app, ADR-048), operating days and fees (phase 2), intent rules, the payee account.

## Acceptance criteria

- The review queue lists stalls by status with pagination in the URL, and each action is offered only in the status the backend accepts.
- Approve, reject and suspend validate input the same way as the backend before sending. A `409` (wrong status) or `404` refreshes the queue and says why. A network or `5xx` failure on approve keeps the dialog open with the same values, because a replayed approval returns the same store.
- A `404` on the queue or the profile is explained as "Local market is off on this backend, or this store is not a stall", not as a generic error.
- The stall profile is read-only without `localmarket.manage`, sends only changed fields, guards unsaved changes and shows field errors from the backend.
- Routes use permission codes, never role names. The cluster route is `unavailable` with its `ADMIN-REQ`.
- `npm run lint`, `npm test`, `npm run build` pass; screens checked in Playwright at desktop and phone width with no axe violations and no sideways scroll.

## Decisions

- **Feature folder `localmarket`** (mirrors the backend module, like `feedback`). Exports its pages and `localmarketKeys`.
- **Approval without `Idempotency-Key`.** The backend accepts the header but stores nothing; the stall's status already stops a double effect, and a replay returns the same store.
- **Stock location as an ID.** Stock location reads are store-scoped (`/stores/{storeId}/stock-locations`), and a platform reviewer may have no store, so the approve form takes the location ID that the runbook (SAD §8 step 4) gives.
- **The stall profile nav entry is shown to every holder of `localmarket.read`.** The default roles grant it in every store, and neither `/iam/me` nor the store summary carries `store.kind`, so the app cannot tell a stall from an ordinary store before the `404`. Follow-up below.

## Follow-ups

- If the stall settings entry for ordinary stores proves noisy, request `kind` in `GET /stores/{id}` or `/iam/me` (not filed).
- Cluster screens wait for the ADMIN-REQ above.

## Progress

- 2026-11-24: task opened; contract read from backend source at `9ec88be`. Filed `.rules/backend-api/input/ADMIN-REQ-2026-11-24-local-market-platform-cluster-reads.md`.
- 2026-11-24: delivered.
  - `src/features/localmarket/`: `api/localmarket-api.js`, `hooks/useLocalMarket.js`, `utils/stall-form.js` (client checks mirroring the backend DTOs), `utils/stall-copy.js`, `components/StallReviewDialog.jsx`, `pages/StallReviewPage.jsx`, `pages/StallProfilePage.jsx`.
  - Routes: `/system/local-market/stalls` (nav "Local market"), `/system/local-market/clusters` (`unavailable`), `/settings/stall`. Icons `storefront-check-outline`, `map-marker-radius-outline`, `store-marker-outline`, `pause-circle-outline`, `play-circle-outline`.
  - Test permission lists (`render-app.jsx`, `e2e/support/backend.js`) now match backend `StorePermission` at `9ec88be` (adds `booking.*`, `localmarket.*`). `e2e/support/backend.js` gained `paged(rows, …)`.

## Verification (2026-11-24)

- `npm run lint`: clean. `npm run build`: built, no Sass warnings. `npm run design:build`: OK (icons copied to the design track).
- `npm test`: 61 files, 461 tests passed. New: `localmarket-api.test.js` (3), `stall-form.test.js` (6), `App.localmarket.test.jsx` (12). Covered: queue paths, filters and URL, actions by status, approve validation, success and refresh, an unknown outcome (locked inputs, same body sent again), reject with a 409, reinstate, a queue 404, the cluster planned page, access denied without the platform code, profile diff and save, profile checks, read only without `localmarket.manage`, and the profile 404. axe is checked on the queue, the approve dialog and the profile.
- `npx playwright test e2e/localmarket.spec.js`: 4 passed (desktop and phone). Screenshots of the queue, the approve dialog with errors, the suspend dialog, and the profile with and without errors: no sideways scroll, axe `[]`, initial focus on the first field of each dialog.
- Not verified live: the backend stack is not runnable yet (TASK-015). `store.localmarket.enabled` is off by default, so a live check also needs it on.
