# TASK-013: Implement system operations

- **Status:** Active (autopilot run 12). Workflow screens built against store-api `main` `0f4924d5` (E13-T06 slice B), PROVISIONAL until the backend documents them for the admin app. Dashboard summaries, search-index status and notifications stay blocked: no staff route exists for them (E11-T03/E11-T05).
- **Run 23 status (2026-12-04, store `main` `d638b9e4`, IAM `d03b0a2`, system `df1df11`):** built: workflows (list, run detail, Resume/Cancel; `platform.workflows.read` vs `operate`), platform dashboard summary, notification log and providers, search-index status, chat moderation queue ([TASK-039](../completed/TASK-039-chat-moderation-queue.md)); host PASSED at `50920f7`. All ASSUMPTIONs of this task are confirmed (user decisions 2026-12-03 D and 2026-12-04 follow-ups 1, 5, 6; the "stay blocked" sentence in the status above is stale). Remaining: **blocked on the store** for notification retry, search reindex and moderation counts (no staff routes). The outbox operator routes (`/system/events`, `…/requeue`, store SR-03) are NEW platform operations and belong to mnd-system-webapp (ADR-002 B), not here.
- **Priority:** P2
- **Plan:** [Operations and finance](../../plans/04-operations-and-finance.md)
- **Specification:** [Operations and integration](../../specs/operations-and-integration.md)
- **Depends on:** [TASK-003](../completed/TASK-003-build-shared-api-and-test-foundations.md), [TASK-005](../completed/TASK-005-add-route-access-and-navigation-rules.md), [TASK-006](../completed/TASK-006-build-responsive-application-shells.md)

## Scope

Implement approved dashboard summaries, workflow monitoring, search-index status, and notifications, including server-supported workflow recovery controls.

## Acceptance criteria

- Polling/freshness behavior is explicit and does not overload the backend.
- Failed workflow diagnostics distinguish known state from unavailable data.
- Retry/recovery is available only for authorized operations with verified idempotency/checkpoint semantics.

## Backend update (2026-11-20)

The backend processed our six requests on 2026-11-18 ([processing summary](../../backend-api/docs/ADMIN_WEBAPP_REQUESTS_PROCESSING_SUMMARY.md), [ADR-038](../../backend-api/adr/038-admin-client-staff-api-access.md)–041, [admin staff API plan](../../backend-api/plans/admin-staff-api-plan.md)).

- The [admin staff API plan](../../backend-api/plans/admin-staff-api-plan.md) keeps system screens in Wave 4: workflow lists, detail and idempotent retry, plus notifications and search-index status. They wait for E13.
- **Next:** nothing to do until E13 lands.

## Backend recheck (2026-11-23)

**Checked:** mnd-store-api source and `.rules` at `543adcf`.
- **E13 (resilience workflows):** every task (E13-T01 workflow identity and checkpoints through E13-T06 recovery controls) is still unchecked, with no brief in `tasks/active/`. The `system` module has only migration bookkeeping (`LinkModuleMigration`, `ScriptMigration`) and no controller.
- **E11-T03 (workflow monitoring APIs) and E11-T05 (workflow operations views):** unchecked, and both still depend on E13. No `/workflows`, notification, search-index or dashboard route exists.
- **New platform routes with no admin task:** `/system/local-market/clusters` (E19-T02, approved 2026-11-23) and the feedback `/system/feedback/…` routes. They are outside TASK-013's scope (dashboards, workflows, search index, notifications). If the admin app should manage local market clusters, that needs its own task and a user decision. **Update 2026-11-24:** TASK-022 took the local market screens (stall review, stall profile); cluster screens wait for `ADMIN-REQ-2026-11-24-local-market-platform-cluster-reads.md`. Rechecked 2026-11-24 at mnd-store-api `c9797dd`: the request is still unprocessed in backend `input/` (no ADR in `adr/INDEX.md`), so no cluster task is opened. E13-T01–T06 are still unchecked. Rechecked 2026-11-25 at `8970ce5`: the request is still in backend `input/` (untracked there) with no ADR, and E13-T01–T06 are still unchecked. Rechecked 2026-11-25 at `05e1327`: unchanged.

- **Next action:** nothing to do until the backend activates E13-T01. Recheck when it has a brief in `tasks/active/` or is checked in `13-resilience-workflows.md`.
- **Recheck 2026-12-02 (autopilot run 1; mnd-store-api `main` `7aba1b2`):** still blocked. E13-T01–T06 and E11-T03/E11-T05 are unchecked; the admin staff API plan still says "Waits for E13". No `/workflows`, notification or search-index staff route exists.
- **Correction 2026-12-02:** the cluster reads this file waited for were built as backend E19-T13 (approved 2026-11-27, [ADR-059](../../backend-api/adr/059-platform-cluster-reads.md)); `ADMIN-REQ-2026-11-24-local-market-platform-cluster-reads` is answered. Cluster screens are tracked in the proposed [TASK-031](./TASK-031-local-market-follow-ups.md).

## User decision 2026-12-03 (Q21) and recheck (autopilot run 11)
User decision 2026-12-03: the platform permission `platform.workflows.operate` governs retry, resume and cancel of stalled store saga executions. Store-api builds this as [E13-T06](../../backend-api/tasks/backlog/E13-T06-recovery-and-operational-controls.md) slice B (authorized retry/resume/status/cancel routes; slice A, the outbox requeue and retention cleanup, is done and has no HTTP route). Checked `/mnd-store-api` 2026-12-03: the route acceptance box of E13-T06 is unchecked and no workflow controller exists under `src/main/java`, so there is no contract to build against. **Status stays Blocked.** When the routes are committed: read their DTOs, show retry/resume/cancel only with `platform.workflows.operate` (platform codes are empty without MFA, RULES §8), confirm before cancel, treat an unknown outcome as "check the status first", and keep the screens provisional until the backend documents them.

## Workflow screens built (autopilot run 12, 2026-12-03)
Source read: `WorkflowOperationsController`, `WorkflowExecutionView`, `WorkflowOperationsService` and SAD §13.1 in `/mnd-store-api` (`0f4924d5`).
- **Routes** (all need `platform.workflows.operate`, 403 without it): `GET /system/workflows?workflowId&state&page&limit` (default state `failed`, limit 1-100 default 20, page from 0, newest update first; 400 for an unknown state or paging out of range; answer `data` array plus `meta.total/page/limit`); `GET /system/workflows/{workflowId}/{transactionId}/{runId}` (404 unknown); `POST …/retry` (a `failed` run becomes `invoking`, else 409 `workflowNotFailed`); `POST …/cancel` (an unfinished run becomes `failed`, step `operator.cancel`, else 409 `workflowNotCancelable`). Neither POST has a body; both answer the run.
- **DTO** `WorkflowExecutionView`: `workflowId, transactionId, runId, state, lastStep, checkpointCount, retentionTime, createdAt, updatedAt`. States: `not_started, invoking, waiting_to_compensate, compensating, done, reverted, failed`. The view has no step list (only the last step and a checkpoint count), so the run detail shows those and says so.
- **Admin:** `src/features/system/` (api, hooks, utils, `WorkflowsPage`, `WorkflowRunPage`, `WorkflowActionDialog`); routes `/system/workflows` and `/system/workflows/:workflowId/:transactionId/:runId` behind `Access.platform('platform.workflows.operate')`. Retry shows only for a failed run, Cancel only for an unfinished one; both confirm and await the server (no optimistic state); a 404/409 reloads; an unknown outcome (network/5xx) says to check the run's state first. The cancel confirmation says it does NOT undo completed steps.
- **Tests:** `src/app/App.workflows.test.jsx` (8, pass), `e2e/workflows.spec.js` (stubbed; `--list` only here: Playwright browsers are not installed in this container).
- **confirmed by user decision 2026-12-03 (D); refetch on window focus kept by user decision 2026-12-04 (follow-up 6), three-segment `/resume` path kept by user decision 2026-12-04 (follow-up 1):** retry and resume are one operation and cancel does not compensate (store ASSUMPTIONs, shown in the UI copy: `utils/workflow-copy.js` `RETRY_TEXT`, `CANCEL_TEXT`). `retentionTime` is shown as the raw number (its unit is not documented). No polling: the list reloads on focus/refresh and after each action (freshness stays explicit, no load on the backend).
- **Remaining:** dashboard summaries, search-index status, notifications (no routes). Live spec: SKIPPED: host-only (live suite). No ADMIN-REQ needed: the contract is documented in the store source; ask the backend to document these routes in `.rules/specs` / the staff API plan (they are only in SAD §13.1).

## Host gate (orchestrator, run 12)
PASSED on host e2e (scoped gate) at af8086b (orchestrator, 2026-12-03): lint clean, vitest (changed since main) 388/388, build clean, `e2e/workflows.spec.js` 4/4 (desktop + mobile); log `logs/host-gate-admin-scoped-af8086b.log`. The first gate at `002bbf5` failed; the orchestrator's test-only fix `af8086b` taught three lessons for specs:
1. Never `page.reload()` in a spec: the session is in memory only, so a reload signs out. Reopen a run through in-app navigation.
2. A cached query does not see a stub change: the detail query keeps its default `staleTime`. Use a different record (the spec lists a second run `order-fulfillment/t2/r2` in state `invoking` for Cancel).
3. Notices can cover content at phone width ("Run not changed" covers the lower list rows): dismiss it first.

## Toast Dismiss squeeze fixed (autopilot run 13)
At phone width the toast's Dismiss button shrank and its label wrapped. `.toast` is the only flex alert (`Alert` stacks its actions), so only it was affected. Fix in `src/styles/style.scss`: `.toast__message` takes the remaining width (`flex: 1 1 auto; min-inline-size: 0`), `.toast .button` is `flex: 0 0 auto; white-space: nowrap`. Design copy synced. Check added to `e2e/workflows.spec.js` (Dismiss wider than tall, under 64 px high). Browser run: `--list` only here (no Playwright browsers); the host gate runs it.

## Missing routes: requests sent (autopilot run 13, 2026-12-03)
Checked `/mnd-store-api` `src/main/java`: the only `system` controllers are `WorkflowOperationsController` (built) and `WebPushController` (customer `/me/...` routes only). No staff route exists for notifications, search-index status or dashboard summaries, and no earlier request asked for them (`MARKET-REQ-…-notification-inbox-and-events` is the buyer inbox). Requests in `/contracts/backend-requests/`:
- `ADMIN-REQ-2026-12-03-notification-delivery-log.md` (blocks the notifications screen)
- `ADMIN-REQ-2026-12-03-search-index-status.md` (blocks the search-index screen)
- `ADMIN-REQ-2026-12-03-dashboard-summaries.md` (blocks the dashboards; section list is a proposal and a product choice for the user)
- `ADMIN-REQ-2026-12-03-workflow-routes-documentation.md` (document `/system/workflows`, the unit of `retentionTime`, retry = resume, cancel without compensation)
No screen is built for these three. **Status: Active, blocked on the first three requests; the workflow part is done and provisional.**

## Host gate (orchestrator, run 13)
PASSED on host e2e (scoped gate) at 1f38687 (orchestrator, 2026-12-03) for the toast Dismiss fix: lint clean, vitest (changed since main) 392/392, build clean, `e2e/workflows.spec.js` 4/4 on desktop + mobile including the Dismiss width check; log `logs/host-gate-admin-scoped-1f38687.log`.

## Workflow views adopt lastStepStatus and purgeAfter (autopilot run 14)
Store answered the documentation request (SAD §13.2): `retentionTime` is SECONDS (null = kept), `purgeAfter` = `updatedAt + retentionTime` for finished runs, else null; view gained `lastStepStatus`. Run detail shows "Last step status", the retention as units (`formatRetention` in `utils/workflow-copy.js`, whole days/hours/minutes else seconds) and "Purge after"; the list has "Step status" and "Purge after" columns. Tests: `App.workflows.test.jsx` (10), `e2e/workflows.spec.js` stubs updated (`--list` only here). The documentation request is answered; retry = resume and cancel without compensation remain store ASSUMPTIONS (user confirmation).

## Notification log and search index screens (autopilot run 14)
Store answered (run 28, ADR-086 PROPOSED, SAD §13.3). Built read-only, each behind its own platform code, with no request without it:
- `/system/notifications` (`NotificationsPage`, `platform.notifications.read`): filters status (incl. `skipped`), channel, provider (from `/system/notifications/providers`), resource type/id, from/to (date inputs sent as ISO instants: start and end of the local day), paging 20; a 400 shows "Filter refused". No retry control (not built in the store).
- `/system/search-indexes` (`SearchIndexesPage`, `platform.search.read`): one card per index, versions with the newest `sync` nested, never-run versions, masked one-line errors. No reindex control. No polling: reload to refresh.
- Both nav links were `Access.SESSION` placeholders; they now use the platform codes (hidden without them).
- **confirmed by user decision 2026-12-03 (D):** the two codes `platform.notifications.read` and `platform.search.read` are store ASSUMPTIONs (ADR-086 D2); marked in `utils/ops-copy.js` and `route-table.js`. Date-to-instant conversion uses the browser's local day (`dayBound`).
- Files: `src/features/system/{api/notification-api.js,api/search-index-api.js,hooks/useOpsReads.js,utils/ops-copy.js,components/OpsNotice.jsx,pages/NotificationsPage.jsx,pages/SearchIndexesPage.jsx}`. Tests: `src/app/App.ops-reads.test.jsx` (6 pass), `e2e/ops-reads.spec.js` (3 tests; `--list` only here).

## Platform dashboard summary (autopilot run 14)
`/` now renders `DashboardPage` (`src/features/system/pages/DashboardPage.jsx`). A person who holds at least one of `platform.workflows.operate`, `platform.notifications.read`, `platform.search.read` gets `GET /system/dashboard/summary` and a block per section present (workflows: failed, running, oldest failed; notifications: failed in 24 h, pending over 1 h; search: active status, latest sync); a missing section means no block. Everyone else keeps the previous stand-in and no request is sent. Freshness: the query has a 30 s stale time (the response's `max-age=30`) and refetches on window focus; no interval polling. An error (e.g. 403) shows an alert with the shared error state.
- **confirmed by user decision 2026-12-03 (D); open follow-up: `platform.workflows.read` does not exist, keep `platform.workflows.operate`:** the section list (no `moderation` yet) and the 403 for a caller with no section are store proposals (ADR-086); there is no `platform.dashboard.read` code. "Latest sync: Failed / Ok / Never ran" wording and the block titles are my choice.
- Tests: `src/app/App.dashboard.test.jsx` (4 pass), `e2e/dashboard.spec.js` (2; `--list` only here).
- **TASK-013 remaining:** none of the original scope; open items are user confirmations of the ASSUMPTIONs above, the host gate, and later the notification retry / search reindex / moderation counts when the store builds them. Status stays Active until the host gate passes and the user confirms the permission codes.

## Host gate (orchestrator, run 14)
PASSED on host e2e (scoped gate) at a9a083d (orchestrator, 2026-12-03): lint clean, vitest 400/400, build clean, e2e 14/14 (workflows, ops-reads, dashboard; desktop + mobile); log `logs/host-gate-admin-scoped-a9a083d.log`. The first gate at `77c434d` failed 5 e2e tests; fix `a9a083d`. Lessons: (1) a new read on `/` needs a stub in every spec whose user lands there (`workflows.spec` and `ops-reads.spec` sign in with platform read codes, so `GET /system/dashboard/summary` must be stubbed); (2) landmark names must stay unique, including the toast region "Notifications" (dashboard sections are named by their heading via `aria-labelledby`; the block is "Notification delivery").

## User decisions 2026-12-03 (D) recorded (run 15)
Quoted from `/contracts/admin-notes/ASSUMPTIONS-CONFIRMED-2026-12-03-D.md`: workflow list "does not poll automatically; updates are fetched on user action or manual refresh"; dashboard "serves the Platform Dashboard to any authenticated user holding at least one of the three read permissions"; "Latest sync: Failed / Ok / Never ran" ratified. Open follow-ups with the user (not acted on): `platform.workflows.read` (does not exist; keep `platform.workflows.operate`), refetch on window focus (kept). Coming later: store renames `POST /system/workflows/.../retry` to `.../resume` (decision 26e); adopt it in the run after the store ships it.

## Run 16: `/retry` is now `/resume` (store-api run 30, user decision 26e)
Quoted from `/contracts/backend-notes/2026-12-03-workflow-resume-rename.md`: "`POST /system/workflows/{workflowId}/{transactionId}/{runId}/resume`. No alias: `/retry` now answers 404/405." The client call (`workflow-api.js` `resumeWorkflowRun`), the button and dialog copy ("Resume run"), the Vitest (`App.workflows.test.jsx`) and `e2e/workflows.spec.js` stubs use `/resume`. Path stays three segments (store ASSUMPTION, needs user confirmation; not ours to decide). Gate: lint, vitest workflows, build; e2e `--list` only.

## Run 16: saved view on the run list and envelope codes
- The run list offers Save view / Reset view (first slice of [TASK-037](../active/TASK-037-saved-list-views.md)); a failed read hides the controls.
- Envelope codes (user decision 26a): the app branches on the HTTP status for 401/403 everywhere (`kindForStatus`, `isStepUpRequired`); no code keys on `VALIDATION_ERROR`. `ApiErrorCode` now lists `UNAUTHORIZED` and `FORBIDDEN` so both old and new codes are accepted.

## Host evidence (run 16, recorded run 17)
PASSED on host e2e (scoped + full) at ba633fb (orchestrator, 2026-12-04): lint clean, vitest (changed) 566/566, build clean, platform-roles + workflows specs 10/10; because `playwright.config.js` changed, the FULL e2e also passed 148/148 (logs `logs/host-gate-admin-scoped-ba633fb.log`, `logs/host-gate-admin-e2e-full-ba633fb.log`). `main` = `sandbox/main` = `ba633fb`.

## Workflows read vs operate (autopilot run 18)
Decided by user decision 2026-12-04 (follow-up 5): `platform.workflows.read` (read-only) for the workflow list, run detail and the dashboard workflows section; `platform.workflows.operate` only for Resume/Cancel. Built: the routes `/system/workflows` and `/system/workflows/:workflowId/:transactionId/:runId` admit `Access.platform('platform.workflows.read', 'platform.workflows.operate')`; `useCanReadWorkflows` (either code) gates the pages, `useCanOperateWorkflows` (operate only) shows Resume/Cancel (a read-only holder sees an info notice naming the code); the dashboard lands for holders of any of `platform.workflows.read`, `platform.workflows.operate`, `platform.notifications.read`, `platform.search.read` (`useHasDashboardSections`). Backend: store-api's matching change is being fixed and merged by the orchestrator; mnd-iam-api already carries the code. Until store-api accepts `read`, a read-only holder gets 403 from the list and the error state shows it.
Tests: `App.workflows.test.jsx` (+3 read-only), `App.dashboard.test.jsx` (+1), `e2e/workflows.spec.js` and `e2e/dashboard.spec.js` (+1 each, `--list` only here); also run `App.saved-views`, `App.ops-reads`, `App.platform-roles`, `App.shell`, `src/app/routes` (57/57 with the new ones). Lint clean. Host e2e pending.

PASSED on host e2e (scoped + full) at 50920f7 (orchestrator, 2026-12-04): lint clean, vitest (changed) 448/448, build clean, changed specs 16/16; because the navigation changed, the FULL e2e also passed 160/160 (logs `logs/host-gate-admin-scoped-50920f7.log`, `logs/host-gate-admin-e2e-full-50920f7.log`). `main` = `sandbox/main` = `50920f7`. Covers the workflows.read gating; store-api `main` = `4f5b18ed` now carries `platform.workflows.read`, so a read-only holder no longer gets 403 on the list.
