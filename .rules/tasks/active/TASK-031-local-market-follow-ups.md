# TASK-031: Local market follow-ups (clusters, fees, calendar, photos, intent rules)

- **Status:** Active (moved to `active/` in autopilot run 6, 2026-12-03). Approved for implementation (user decision 2026-12-02). **Slice 1 (clusters) built in run 6; slices 2 to 4 remain.** Re-read the backend briefs at activation.
- **Priority:** P2
- **Plan:** [Operations and finance](../../plans/04-operations-and-finance.md)
- **Depends on:** TASK-022 (completed), TASK-026 (completed)
- **Backend source checked:** mnd-store-api `main` `7aba1b2` (controllers and approved briefs under `/mnd-store-api/.rules/tasks/completed/`, read 2026-12-02).

## Why
TASK-022 delivered the stall review queue and the stall profile. The backend has built more administration since:

| Area | Routes | Code | Brief |
| --- | --- | --- | --- |
| Clusters (list, detail, create, edit) | `GET`/`POST /system/local-market/clusters`, `GET`/`PATCH …/{id}` | `platform.localmarket.manage` | [E19-T02](../../backend-api/tasks/completed/E19-T02-platform-cluster-management.md), [E19-T13](../../backend-api/tasks/completed/E19-T13-platform-cluster-reads.md) (answers `ADMIN-REQ-2026-11-24-local-market-platform-cluster-reads`) |
| Platform fees | `POST /system/local-market/stalls/{id}/fee-top-ups`, `…/fee-adjustments`, `PATCH …/stalls/{id}/fee-settings`, `PATCH …/clusters/{id}/fee-settings` | platform | [E19-T07](../../backend-api/tasks/completed/E19-T07-fee-account-ledger-daily-job.md) |
| Stall fee ledger | `GET /stores/{storeId}/local-market/fees` | `localmarket.read` | E19-T07 |
| Operating calendar | `GET`/`PUT`/`DELETE /stores/{storeId}/local-market/operating-days[/{date}]` | `localmarket.manage` | [E19-T06](../../backend-api/tasks/completed/E19-T06-operating-calendar.md) |
| Stall photos | upload, list, delete, reorder under `/stores/{storeId}/local-market/stall/photos` | `localmarket.manage` | [E19-T15](../../backend-api/tasks/completed/E19-T15-stall-photo-upload-storage.md) |
| Photo review queue | `GET /system/local-market/stall-photos`, `POST …/{id}/approve|reject` | platform | [E19-T16](../../backend-api/tasks/completed/E19-T16-stall-photo-review-public-serving.md) |
| Intent rules | CRUD `/system/local-market/intent-rules` | platform | [E19-T09](../../backend-api/tasks/completed/E19-T09-intent-dictionary-ranking.md) |

## Proposed slices
1. **Clusters** (ready to build: the read contract exists; see the status note below). 2. Stall operating calendar and fee ledger (store side). 3. Photo upload (multipart, the existing `FileDrop` widget) and the platform photo review queue. 4. Platform fee actions and intent rules.

## Status note
Slice 1 (clusters) is **unblocked** (the read contract exists since backend E19-T13), but this autopilot run did not build it: it re-opens the completed TASK-022, and the host was out of memory. It is the natural next slice if the user approves this task. `/system/local-market/clusters` stays `unavailable` in `route-table.js` until then (its `CLUSTER_READS_REQUESTED` text is out of date: the request is answered).

## Slice 1: clusters (2026-12-03, autopilot run 6)
**Contract** (`ClusterAdminController`, `ClusterCreateRequest`, `ClusterUpdateRequest`, `PlatformCluster`; backend E19-T02 and E19-T13, read at `/mnd-store-api`): `GET /system/local-market/clusters?status=&q=&page=&limit=` (pagination in `meta`), `GET …/{id}`, `POST` (code stored upper case, live duplicate 409; coverage radius defaults to 2000; the daily fee is not set here), `PATCH …/{id}` with only changed fields (`status` ACTIVE or SUSPENDED; residential units cannot be cleared once set). No `version` in the PATCH body (the response carries one, but it is not a precondition).
**Built** (`src/features/localmarket/`): `ClustersPage` (`/system/local-market/clusters`: search, status filter and page in the URL, New cluster), `ClusterFormPage` (`/system/local-market/clusters/new` and `/:id`: create or edit, a status card with Suspend / Reactivate that is disabled while edits are unsaved, unsaved-changes prompt, server errors in the summary, a duplicate code shown as the backend says), `utils/cluster-form.js` (mirrors the backend checks, builds the diff), API, hooks, `describeClusterFailure`. The route is no longer `unavailable` (`route-table.js`; the old `CLUSTER_READS_REQUESTED` text and its test are removed). `App.clusters.test.jsx` (5, with axe).
**ASSUMPTION (needs user confirmation):** the sales channel and region are typed IDs: no platform list of sales channels or regions exists to pick from; the backend checks they exist (`ClusterFormPage.jsx`).
**ASSUMPTION (needs user confirmation):** suspending a cluster asks no confirmation dialog (it is one click, reversible by Reactivate) (`ClusterFormPage.jsx`).
**ASSUMPTION (needs user confirmation):** no delete: the backend has no delete route.
**Gate (2026-12-03):** `npm run lint` clean; full `npx vitest run --maxWorkers=2` 735/735 (97 files) after removing the cluster entry from the unavailable-routes test in `route-table.test.js`; `npm run build` clean; `npx playwright test --list`: 106 tests (no existing screen gained a read). **Host e2e pending.** Live: SKIPPED: host-only (live suite). No `src/styles/` change (icon `plus` and `arrow-left` already declared; `map-marker-radius-outline` was in the nav).

## Host evidence for slice 1 (2026-12-03, orchestrator, run 6 result)
At `e651397` (`main` = `sandbox/main`): lint clean, vitest 745/745, build clean, stubbed Playwright 106/106. Live: SKIPPED: host-only (live suite). The slice 1 ASSUMPTIONs stay open (not yet confirmed).
