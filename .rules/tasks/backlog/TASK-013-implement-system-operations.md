# TASK-013: Implement system operations

- **Status:** Blocked (rechecked 2026-11-23). Unchanged on the backend: E13-T01–T06 are all unchecked, so E11-T03/E11-T05 have nothing to build on.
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
