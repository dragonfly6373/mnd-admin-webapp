# Admin roadmap (mnd-admin-webapp)

Updated in autopilot run 24 (2026-12-04) against store `main` `d638b9e4`, IAM `d03b0a2`, system `df1df11`. One row per task. Task files hold the detail; the answered product questions (Q1-Q8, user decision 2026-12-04) are in [`../specs/ADMIN_OPEN_QUESTIONS_2026-12-04.md`](../specs/ADMIN_OPEN_QUESTIONS_2026-12-04.md). Scope rule (ADR-002 B, user decision 2026-12-03): NEW platform operations are built in mnd-system-webapp.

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

TASK-001 to TASK-010, TASK-012, TASK-014 (moved), TASK-016 to TASK-029, TASK-033, TASK-038 to TASK-042, TASK-044. Latest: TASK-040 stall self-delivery fee (host PASSED `113aa2f`), TASK-041 return shipments, TASK-042 masked contact phones, TASK-044 reconcile pending capture or refund (host scoped gate PASSED at `148d541` for the last three).

## Moved or blocked on another module

| Task | Where | Why |
| --- | --- | --- |
| TASK-035 platform MFA reset | mnd-system-webapp | ADR-002 B |
| TASK-036 platform client provisioning | mnd-system-webapp | ADR-002 B |
| TASK-014 cross-domain recovery | mnd-system-webapp (SYS-031) | Closed here as "moved" (user decision 2026-12-04, Q8 A) |

## Backlog (approved under autopilot, run 24)

| Task | Brief | Needs | Source |
| --- | --- | --- | --- |
| [TASK-043](backlog/TASK-043-publishable-api-keys.md) publishable API keys | Proposed (autopilot) | nothing (store E02-T19 built) | store `d638b9e4` |
| [TASK-045](backlog/TASK-045-variant-diagnostics.md) variant sellability diagnostics | Proposed (autopilot) | nothing (store E04-T11 built) | store `d638b9e4` |
| [TASK-046](backlog/TASK-046-reconciliation-worklist.md) payments awaiting reconciliation | Blocked | store route (`STORE-ANSWER-2026-12-04-reconciliation-worklist.md`) | Q6 C |
| [TASK-047](backlog/TASK-047-store-team.md) Team (roles, members, invitations) | Approved; read slice now, writes after the IAM cutover | holders read (ADMIN-REQ), cutover | Q1 A |
| [TASK-048](backlog/TASK-048-stall-payee-and-confirm-transfer.md) stall payee account and confirm transfer | Approved | nothing (store E07-T18 built) | Q5 A |
| [TASK-049](backlog/TASK-049-order-messages-tab.md) order Messages tab | Approved | nothing (store E21-T02 built) | Q2 A |
| [TASK-050](backlog/TASK-050-seller-rating-card.md) seller rating card | Approved | nothing | Q3 B |
| [TASK-051](backlog/TASK-051-saved-views-rollout-2.md) saved views rollout 2 | Approved | nothing | Q4 B |

Region and tax-rate writes are deferred (Q7 C, regions stay read only).
