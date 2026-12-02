# TASK-031: Local market follow-ups (clusters, fees, calendar, photos, intent rules)

- **Status:** Approved for implementation (user decision 2026-12-02); backlog until activated in autopilot run 2. Re-read the backend briefs at activation.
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
