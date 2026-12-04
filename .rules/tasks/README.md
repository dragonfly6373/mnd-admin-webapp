# Admin roadmap (mnd-admin-webapp)

Updated in autopilot run 23 (2026-12-04) against store `main` `d638b9e4`, IAM `d03b0a2`, system `df1df11`. One row per task. Task files hold the detail; open product questions are in [`../specs/ADMIN_OPEN_QUESTIONS_2026-12-04.md`](../specs/ADMIN_OPEN_QUESTIONS_2026-12-04.md). Scope rule (ADR-002 B, user decision 2026-12-03): NEW platform operations are built in mnd-system-webapp.

## Active

| Task | State | Remaining |
| --- | --- | --- |
| [TASK-011](active/TASK-011-implement-order-and-fulfillment.md) orders and fulfillment | built | Blocked on the store: labels and tracking (E09-T05), shipping-option writes (E09-T09). Claims and exchanges closed for phase 1 (S1) |
| [TASK-013](active/TASK-013-implement-system-operations.md) system operations | built | Blocked on the store: notification retry, search reindex, moderation counts (no staff routes). Outbox operations go to mnd-system-webapp |
| [TASK-015](active/TASK-015-verify-end-to-end-readiness.md) end-to-end readiness | built; remaining: live suite host-only | Live suite needs the host dev stack and secrets |
| [TASK-030](active/TASK-030-feedback-ideas.md) idea box | built | User confirmation of 3 ASSUMPTIONs |
| [TASK-031](active/TASK-031-local-market-follow-ups.md) local market follow-ups | built | User confirmation of 7 ASSUMPTIONs |
| [TASK-032](active/TASK-032-platform-roles.md) platform roles | built; remaining: live cutover host-only | Turn `VITE_IAM_ROUTES_LIVE` on once the gateway routes `/api/system/iam/**` (decision 25) |
| [TASK-034](active/TASK-034-survey-authoring-editor.md) survey authoring editor | built | User confirmation of the open ASSUMPTIONs |
| [TASK-037](active/TASK-037-saved-list-views.md) saved list views | built (first slice, rollout) | Product choices: more lists, columns, layouts, named views (open questions) |

## Done (completed/)

TASK-001 to TASK-010, TASK-012, TASK-016 to TASK-029, TASK-033, TASK-038 to TASK-042. Latest: TASK-040 stall self-delivery fee (host PASSED `113aa2f`), TASK-041 return shipments, TASK-042 masked contact phones (host e2e pending for both).

## Moved or blocked on another module

| Task | Where | Why |
| --- | --- | --- |
| TASK-035 platform MFA reset | mnd-system-webapp | ADR-002 B |
| TASK-036 platform client provisioning | mnd-system-webapp | ADR-002 B |
| [TASK-014](backlog/TASK-014-integrate-cross-domain-recovery.md) cross-domain recovery | backlog; probably mnd-system-webapp | Scope rule; store recovery controls unbuilt (open question) |

## Backlog (Proposed (autopilot), run 23)

See the table at the end of this file once the planning pass is recorded.
