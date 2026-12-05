# Admin roadmap (mnd-admin-webapp)

Updated in autopilot run 32 (2026-12-05; run 31 MERGED, gate green, see TASK-059; run 31: run 30 against against store `main` `ad4e1900`, IAM `d03b0a2`, system `df1df11`). One row per task. Task files hold the detail; the answered product questions (Q1-Q8, user decision 2026-12-04) are in [`../specs/ADMIN_OPEN_QUESTIONS_2026-12-04.md`](../specs/ADMIN_OPEN_QUESTIONS_2026-12-04.md). Scope rule (ADR-002 B, user decision 2026-12-03): NEW platform operations are built in mnd-system-webapp.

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
| [TASK-037](active/TASK-037-saved-list-views.md) saved list views | built (first slice, rollout) | Q4 B: bookings and fulfillments rolled out (TASK-051); columns, layout zones and named views are not wanted for now |
| [TASK-047](active/TASK-047-store-team.md) Team (roles, members, invitations) | slice 1 (roles) and members list (user ids, run 26) built | Writes and invitations after the IAM cutover |

## Done (completed/)

TASK-001 to TASK-010, TASK-012, TASK-014 (moved), TASK-016 to TASK-029, TASK-033, TASK-038 to TASK-042, TASK-043, TASK-044, TASK-045, TASK-046, TASK-048 to TASK-060. Latest: TASK-040 stall self-delivery fee (host PASSED `113aa2f`), TASK-041 return shipments, TASK-042 masked contact phones, TASK-044 reconcile pending capture or refund (host scoped gate PASSED at `148d541` for the last three), TASK-048 stall payee account and confirm transfer received, TASK-049 order Messages tab, TASK-050 seller rating card, TASK-051 saved views for bookings and fulfillments (host e2e pending for all four).

## Moved or blocked on another module

| Task | Where | Why |
| --- | --- | --- |
| TASK-035 platform MFA reset | mnd-system-webapp | ADR-002 B |
| TASK-036 platform client provisioning | mnd-system-webapp | ADR-002 B |
| TASK-014 cross-domain recovery | mnd-system-webapp (SYS-031) | Closed here as "moved" (user decision 2026-12-04, Q8 A) |

## Backlog

Empty. Run 27 built the worklist kind filter (TASK-053) and the channel region dialog spec (TASK-054); run 28 built the booking ticket check-in (TASK-055; open question: QR decoder library, see the task). Host scoped gate at `c39c79b` (run 27) passed: lint, vitest 553/553, build, Playwright 11/11 + 1 mobile skip by design.

Region and tax-rate writes are deferred (Q7 C, regions stay read only).

## Remaining work and what blocks it (run 27)

| Item | Blocked on | Type |
| --- | --- | --- |
| Team writes (role create/edit/delete, grant/revoke) and invitations (TASK-047 slices 2-3) | IAM cutover: gateway routing `/api/system/iam/**`, then `VITE_IAM_ROUTES_LIVE` on (decision 25) | IAM / host |
| Platform roles live cutover (TASK-032) | Same IAM cutover | IAM / host |
| Live suite (TASK-015) and every "host e2e pending" spec (TASK-040 to TASK-055) | Host dev stack and secrets; no Docker or Playwright browsers in the sandbox | Host |
| TASK-011 labels and tracking, shipping-option writes | Store E09-T05, E09-T09 | Store |
| TASK-013 notification retry, search reindex, moderation counts | Store staff routes | Store |
| TASK-030, 031, 034 open ASSUMPTIONs; run 26 to 28 ASSUMPTIONs (TASK-047, 052, 055); QR decoder library question (TASK-055 Q1) | User confirmation | User |
| Region and tax-rate writes | Q7 C: regions stay read only unless the user reverses | User |
| Columns, layout zones and named views (TASK-037) | Not wanted for now (Q4 B) | User |
| Dynamic pricing and VietQR deep link work | Two untracked inputs (`.rules/input/`) that exist only in the user's checkout | User |
| Full suite run | Runs when an epic closes (testing plan); no epic closed in runs 27 to 29 (the E12 slice waits for E12-T06 host validation) | Host |
| Warehouse (TASK-056 to TASK-058): Playwright specs `warehouse-stock`, `warehouse-pick`, `warehouse-dispatch`, store E12-T06 browser and latency validation (10 s visibility target) | Host dev stack | Host |
| Warehouse labels and carrier tracking (E12-T04) | Store E09-T05 carrier booking (phase 2, user decision S8) | Store / user |
| Pack gate `store.warehouse.pick-required` (the client cannot read the switch) | Operator choice, see run 29 report | User |

## Warehouse area (run 29, store Epic 12 phase 1, user decision 2026-12-04 (E12))

| Task | State |
| --- | --- |
| TASK-056 shell and stock screen | Completed (run 29); host e2e pending |
| TASK-057 pick list, pick progress, pack | Completed (run 29); host e2e pending |
| TASK-058 ship, deliver, handoff, staff location scope | Completed (run 29); step-up on the scope write added in run 31 (user decision 2026-12-05); host e2e pending |
| TASK-059 admin sign-in on the IAM access token (behind `VITE_IAM_ROUTES_LIVE`) | Completed (run 30, host gate green at `77b1e67`); sign-out (revoke plus end-session) added in run 31; host e2e for sign-out and the cutover rehearsal pending |
| TASK-032 platform roles as tables (run 32): list table with Edit, gated Publish/Remove; permissions as one table with Add picker, Delete, gated On/Off | Built (run 32); host e2e pending (`platform-roles` spec) | 
| TASK-061 wire Publish / Remove / On-Off | Backlog, blocked on IAM-REQ-2026-12-05-custom-platform-roles |
| Intake run 32 | Platform roles tables decision (`ADMIN-DECISION-2026-12-05-platform-roles-tables.md`, TASK-032); store E20-T10 envelope codes note (verified, test added, no code change); `ADMIN-DECISION-2026-12-04-run28-ticket-check-in.md` was already taken in with TASK-055 (assumptions CONFIRMED; QR decoder stays native only) | Recorded |
| TASK-060 Ship or Hand over by `hasDeliveryAddress` | Completed (run 30); host e2e pending |
| Labels and carrier tracking (E12-T04) | PARKED until store E09-T05 (phase 2) |

## Open questions (run 31)

The run 30 assumptions (no silent renewal, switch ON without an issuer in a dev build, `VITE_OIDC_SCOPE` with no audience, `hasDeliveryAddress` absent) and the step-up on the scope write were answered by the user on 2026-12-05 (batch) and are removed from the list. Nothing is waiting for a user decision in this app. Operator and host items only:

| Item | Needed from |
| --- | --- |
| Register `<admin origin>/` as a post-logout redirect URI of the `admin-web` client in IAM (sign-out ends at `/connect/logout`) | IAM operator |
| Revisit silent renewal (a refresh token for `admin-web`) after the cutover rehearsal | User, after the rehearsal |
| Playwright run of `platform-roles` (new tables, add picker, disabled actions) | Host |
| Playwright run of `iam-signin` (sign-out cases) and `warehouse-dispatch` (step-up on the scope) | Host |

## Open questions (run 32)

1. Add several permissions with ONE verification? The proof is bound to `<roleId>:<code>`, so each code asks for its own. Recommendation: ask IAM for a bulk grant route with a proof bound to the role (one body `{permissions[]}`); until then keep one prompt per code.
2. The catalog read for descriptions: the app now requests `/platform-permissions` for every holder of `platform.roles.grant` (before: only for managers). Recommendation: keep (the rehearsal showed 200); if IAM limits it to manage, show no descriptions to view-only staff.
3. Permission titles are derived from the code ("Workflows: operate") because the catalog has no display name. Recommendation: ask IAM to add a `title` to `{code, description}`; replace `permissionTitle()` then.
4. Members column shows a count only; holders are IDs. Recommendation: show names once IAM has a user lookup.
5. On/Off semantic (kept listed, nothing granted while Off) and Publish/Remove wait for IAM-REQ-2026-12-05-custom-platform-roles. Recommendation: wire them in TASK-061 as one run when IAM answers; confirm the step-up action for Publish and Remove then.
6. Permission Delete is offered on every code, including template codes (the role view cannot tell). Recommendation: ask IAM for a `template` flag per permission so Delete is disabled up front.
7. The old `VALIDATION_ERROR` code on 401/403 can be dropped after the cutover; nothing depends on it. Recommendation: no change needed.
