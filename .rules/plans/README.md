# Implementation Plans

Plans are sequenced to resolve foundational unknowns before feature work. Each plan links to implementation-sized backlog tasks in [`../tasks/backlog/`](../tasks/backlog/) and governing specifications in [`../specs/`](../specs/).

| Order | Plan | Outcome |
| --- | --- | --- |
| 1 | [Foundation and contract discovery](./01-foundation-and-contract-discovery.md) | Verified technical baseline, backend contract sources, and app/test foundations |
| 2 | [Identity and application shell](./02-identity-and-application-shell.md) | Authentication, guarded routes, and shared operational/settings layouts |
| 3 | [Commerce workflows](./03-commerce-workflows.md) | Catalog/inventory, pricing, store configuration, and customer workflows |
| 4 | [Operations and finance](./04-operations-and-finance.md) | OMS/fulfillment, payments, and system operations |
| 5 | [Integration and readiness](./05-integration-and-readiness.md) | Cross-domain recovery, end-to-end verification, and release readiness |
| 6 | [Custom UI widget library](./06-custom-ui-widgets.md) | Our own accessible widgets (ADR-001: no UI or CSS frameworks); complete (TASK-016, TASK-017, TASK-018) |

**Status (2026-11-20):** Plans 1, 2 and 6 and the static design track are complete. On 2026-11-18 the backend processed all six `ADMIN-REQ-2026-11-17-*` requests and approved ADR-038 to ADR-041 ([processing summary](../backend-api/docs/ADMIN_WEBAPP_REQUESTS_PROCESSING_SUMMARY.md), [admin staff API plan](../backend-api/plans/admin-staff-api-plan.md)). Plans 3–4 are now **partly unblocked**:

| Admin task | Backend | Readiness |
| --- | --- | --- |
| TASK-020 current identity and store context (new) | E02-T17 `GET /iam/me` approved | **Completed** 2026-11-20 |
| TASK-009 store configuration | E03-T10/E03-T08 settings, E03-T11 sales channels approved; E02-T19 publishable keys planned | **Completed** 2026-11-20 (API keys deferred to E02-T19) |
| TASK-007 catalog and inventory | E04-T08 and E04-T09 approved | Completed 2026-11-21 |
| TASK-011 order and fulfillment | E08-T06-A order reads and E09-T06 fulfillment routes approved; writes wait for E08-T04, providers for `ADMIN-REQ-2026-11-27-fulfillment-provider-reads` | Read slice done 2026-11-21; fulfillment slice 2026-11-27; rest blocked |
| TASK-012 payment operations | E07-T12 reads, E07-T11 capture/refund approved | **Completed** |
| TASK-008 pricing and promotions | ID clarification answered by ADR-052 (2026-11-24): variant prices are E04-T13 (catalog route), price lists/promotions/campaigns/budgets are E05-T11; `pricing.manage` comes from E02-T22. E04-T12, E05-T10, E02-T22 and E04-T13 approved by 2026-11-26; E05-T11 has no brief | Slice 1 delivered 2026-11-26; slice 2 built 2026-12-02 (E05-T11 approved 2026-12-01), host e2e pending |
| TASK-023 store-owned products | Backend E04-T12 approved 2026-11-25 (`ownerStoreId`, `404` foreign owner, `403` stall writes); split from TASK-008 on 2026-11-26 | Done 2026-11-26. Follow-ups: `ADMIN-REQ-2026-11-26-store-kind-in-store-summary` (stall known up front), owned inventory item create (TASK-024, done 2026-11-27) |
| TASK-024 owned inventory items | Backend E04-T12 Q1 (`variant` link on item create) and E04-T10 (links read), both approved | **Completed** 2026-11-27. Store `kind` answered by backend E03-T15 (2026-11-27); adoption is TASK-026 |
| TASK-025 currency codes | Backend E03-T14 / ADR-065 approved 2026-11-27 (canonical upper-case codes, `400` for a malformed one) | **Completed** 2026-11-27 |
| TASK-026 store kind | Backend E03-T15 approved 2026-11-27 (`kind` on `GET /stores/{storeId}`, answering `ADMIN-REQ-2026-11-26-store-kind-in-store-summary`) | **Completed** 2026-11-27 (catalog, inventory, settings defaults, sales channels, `/settings/stall`) |
| TASK-010 customer management | E06-T12 staff customers approved 2026-11-21 | **Completed** 2026-11-23 |
| TASK-013 system operations | E11-T03/T05 wait for E13 (all unchecked, 2026-11-23) | Blocked |

**Recheck (2026-11-23, backend `543adcf`):** no admin task is unblocked. The next useful work is TASK-015's live-backend checks for the delivered screens.

**Recheck (2026-11-24, backend `2cfc3a1`):** still no admin task is unblocked. ADR-052 answered the TASK-008 ID request; E08-T04, E09-T06 and E13 are unchanged, and `ADMIN-REQ-2026-11-23-local-oidc-idp-and-dev-stack.md` (TASK-015 live checks) is still unanswered.

**Recheck (2026-11-26, backend `d03e7fa`):** ADR-055's dev stack is built (E01-T16, E02-T29, E01-T17), and TASK-015's live suite runs against it (17 tests pass; see the task). TASK-008 slice 1 is unblocked (E04-T13 approved), and E04-T12 (store-owned products) needs a catalog follow-up on the admin side. Still blocked: TASK-008 slice 2 (E05-T11), TASK-011 writes (E08-T04, E09-T06), orders for live checks (E07-T04/E07-T22), TASK-013 (E13), and the market cluster screens (E19-T13, ADR-059, backend backlog).

Also delivered: invitee provisioning (E02-T18), the CORS allow-list (E10-T04-A) and `ApiError.field` (E01-T15).

This is a proposed order, not a delivery commitment. Actual priorities and scope should be re-ranked after backend contracts, product priorities, and security requirements are confirmed.

## Static design track

The user-requested [Static Admin Design Plans](../design/README.md) live in `.rules/design/`. They sequence shared SCSS, a static home page, and reusable component/domain HTML pages. This design-only track preserves the React application and does not require feature APIs or resolve outstanding role/product decisions.

**Autopilot run 1 (2026-12-02, backend `main` `7aba1b2`):** E05-T11 is approved, so TASK-008 slice 2 was built. TASK-011 (E08-T04, E09-T05, E09-T09), TASK-013/014 (E13) stay blocked. Staff routes with no admin task are proposed as TASK-027 to TASK-032 in `tasks/backlog/` (booking, slot markdown pricing, feedback surveys, ideas, local market follow-ups, platform roles); all need user approval.

**Autopilot run 2 (2026-12-02):** host gate at `f1b80cd` recorded (lint, 630/630 vitest, build, 102/102 stubbed Playwright); TASK-008 completed (live case carried, host-only). User decision 2026-12-02: TASK-027, 028, 029, 030 and 031 approved (order: 027, 029, 031, 028, 030); TASK-032 NOT approved (platform roles move to mnd-iam-api, backend Epic 20).
**Autopilot run 2, TASK-027 (2026-12-02):** booking screens built (resources, schedule, closures, slots, roster with transitions); ADMIN-REQ-2026-12-02-booking-schedule-reads sent; full suite and build deferred (memory), host gate pending.
**Autopilot run 3 (2026-12-02):** host evidence recorded and TASK-027 completed; RULES §6 rule 8 now requires `design:build`, copying changed files to `.rules/design/output/scss/` and `design-sync.test.js` before committing styles. TASK-029 slices 2 to 4 built (results with group-by, trend and comparison; audited CSV exports with an authenticated download; targeting and public links). Remaining in TASK-029: follow-up queue, result shares and featured answers, benchmarks, platform surveys and templates, authoring. Host e2e pending.
**Autopilot run 2, TASK-029 slice 1 (2026-12-02):** store survey list, detail and status moves built; slices 2 to 6 (authoring, results and CSV, follow-ups, platform surveys and templates, benchmarks) remain.
**Autopilot run 4 (2026-12-03):** run 3 host evidence recorded. TASK-029 slice 5 (survey rewards: store reward card and a platform assignment screen) built; `ADMIN-REQ-2026-12-03-assigned-reward-promotions` sent. Host e2e pending.
**Autopilot run 4, follow-ups (2026-12-03):** TASK-029 slice 8: survey follow-up queue (status, assignment, reply, audited contact). The rules editor and the platform queue remain.
**Autopilot run 4, booking (2026-12-03):** the booking schedule read (backend E17-T15) is adopted: the schedule editor starts from the saved rules and the closures list is read from the backend.
**Autopilot run 7 (2026-12-03):** run 6 host evidence recorded, run 1 to 5 ASSUMPTIONs confirmed by user decision 2026-12-03, TASK-029 closed. TASK-033 featured-answers review list; TASK-028 slot price overrides (slice 2); TASK-031 operating calendar, fee ledger and platform stall fee actions; TASK-034 (survey authoring editor) proposed in backlog. `ADMIN-REQ-2026-12-03-readable-fee-settings` sent. Host e2e pending.

**Autopilot run 11 (2026-12-03):** host gate at `6deec94` recorded (Playwright 128/128). User decisions 2026-12-03 Q18 (administrative MFA reset, `platform.iam.mfa.reset`), Q20 (client credentials only through a restricted platform route with step-up, `platform.iam.clients.manage`) and Q21 (`platform.workflows.operate` for stalled workflow operations) are documented in TASK-013, TASK-032 and the new proposed TASK-035 and TASK-036. The app has no path to mnd-iam-api (one API base `/api`; OIDC only for sign-in), so both new tasks carry the open question "how the admin app reaches mnd-iam-api: direct / through store-api / after the cutover only", marked **OPEN (needs user decision)**; recommendation: after the cutover, through the gateway. Store E13-T06 slice B has no routes yet, so TASK-013 stays Blocked.

**Autopilot run 15 (2026-12-03):** run 14 host gate recorded (`a9a083d`). User decisions 2026-12-03: TASK-032 APPROVED in this app (F); decision 25 = Option A (gateway routes `/api/system/iam/**` to mnd-iam-api; TASK-035 and TASK-036 stay blocked until the route is live); run 6, 7, 12 and 14 assumptions confirmed (D, E). Three wording follow-ups stay open with the user. TASK-032 is active.

**Autopilot run 18 (2026-12-04):** run 17 host evidence recorded (`36afc34`, full e2e 152/152); user confirmation G and follow-ups 1, 6, 7 replace their markers; TASK-038 closed (stable return `reason` codes); TASK-039 chat moderation queue built (follow-up 8); `platform.workflows.read` gating built (follow-up 5). Host e2e passed at 50920f7 (scoped + full 160/160); TASK-039 completed in run 19.

**Autopilot run 19 (2026-12-04):** run 18 host evidence recorded (`50920f7`, full e2e 160/160); TASK-039 completed; TASK-037 saved views rolled out to orders, returns, products, customers and chat reports (host e2e pending).

**Autopilot run 20 (2026-12-03):** run 19 host gate recorded (`9aa06a1`, full e2e 159/160, one load flake green on re-run). User decisions 2026-12-03 (H) confirm TASK-037, TASK-038 and TASK-039 choices; ADR-002 = B: TASK-035 and TASK-036 moved to mnd-system-webapp (not built here); scope rule recorded in RULES.md §1 and CONTEXT.md.

**Autopilot run 22 (2026-12-04):** run 21 merged and host-gated (`5675e29`); TASK-040 stall flat self-delivery fee field on `/settings/stall` (store ADR-093). Intake: all seven `/contracts/admin-notes/` files were already recorded in earlier runs.

**Autopilot run 23 (2026-12-04):** TASK-040 host gate recorded (`113aa2f`); return shipments (TASK-041), masked contact phones (TASK-042) and the reconcile action (TASK-044) built; task statuses refreshed and a roadmap added at `tasks/README.md`; planning pass against the store route matrix wrote TASK-043 and TASK-045 briefs and `specs/ADMIN_OPEN_QUESTIONS_2026-12-04.md` (8 questions). Host e2e pending for the three new builds.

**Autopilot run 24 (2026-12-04):** run 23 host scoped gate recorded (`148d541`). User decisions Q1-Q8 (2026-12-04) recorded: TASK-014 closed as moved to mnd-system-webapp (SYS-031); region and tax writes deferred (regions read only); briefs TASK-046 (reconciliation worklist, blocked on the store), TASK-047 (Team), TASK-048 (stall payee account and confirm transfer), TASK-049 (order messages), TASK-050 (seller rating card), TASK-051 (saved views rollout).
**Autopilot run 24, TASK-048:** stall payee account (`/settings/stall/payee`) and a confirmed "Confirm transfer received" on the order payments tab built over store E07-T18; host e2e pending.
**Autopilot run 24, TASK-049:** order Messages tab (seller chat, `order.read` reads, `order.manage` sends) built over store E21-T02; `ADMIN-REQ-2026-12-04-order-conversation-by-order` sent; host e2e pending.
**Autopilot run 24, TASK-050:** seller rating card on the store settings page (store E16-T07); host e2e pending.
**Autopilot run 24, TASK-051:** saved views rolled out to bookings and fulfillments (status only); payments has no list screen (parked); host e2e pending.
**Autopilot run 24, TASK-047 slice 1:** store Team page (roles and permissions, read only) at `/settings/team`; `ADMIN-REQ-2026-12-04-store-role-holders` sent; writes and invitations wait for the IAM cutover; host e2e pending.
**Autopilot run 25, intake:** run 24 merged (`d83180a`, full host gate green); user decisions on the run-24 questions recorded in TASK-047/048/049; test-hygiene lesson added to RULES §9.
**Autopilot run 25, TASK-046:** store-wide reconciliation worklist (`/payments/reconciliation`) over store E07-T34 with the TASK-044 row action and a saved page size; host e2e pending.
**Autopilot run 25, TASK-049 follow-up:** the Messages tab finds the conversation with `?orderId=` (store E21-T09); the latest-100 scan is gone.
**Autopilot run 25, TASK-043:** publishable API keys (`/settings/api-keys`) over store E02-T19: list, create with a one-time token, link/unlink, revoke; the stall and platform-code rules; host e2e pending.
**Autopilot run 25, TASK-045:** variant sellability diagnostics drawer on the product page (store E04-T11), read only; host e2e pending.
