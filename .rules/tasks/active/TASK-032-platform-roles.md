# TASK-032: Platform roles and assignments

- **Status:** Active (autopilot run 15, 2026-12-03). APPROVED by user decision 2026-12-03 (F): "You are cleared to proceed with implementing TASK-032 in `admin-webapp`. This covers the platform role management UI, granting/revoking RBAC permissions (`platform.*`), assigning platform roles to system users, and rendering permission audit views."
- **Run 23 status (2026-12-04, store `main` `d638b9e4`, IAM `d03b0a2`, system `df1df11`):** built: roles list and detail, grant and revoke with step-up, permission editor and role audit (the last two behind `VITE_IAM_ROUTES_LIVE`); host PASSED at `ba633fb`; all ASSUMPTIONs confirmed (user decision 2026-12-04 G). Remaining: the IAM cutover (decision 25: gateway routes `/api/system/iam/**` to mnd-iam-api) is host configuration; turn the switch on there and run the live check. Built; remaining: live cutover host-only.
- **Priority:** P3
- **Plan:** [Identity and application shell](../../plans/02-identity-and-application-shell.md)
- **Depends on:** TASK-020 (completed)
- **Backend source checked:** mnd-store-api `main` `7aba1b2` (controllers and approved briefs under `/mnd-store-api/.rules/tasks/completed/`, read 2026-12-02).

## Backend contract
[E02-T15](../../backend-api/tasks/completed/E02-T15-platform-scoped-roles.md) (approved 2026-11-17, ADR-036): `GET /system/iam/platform-roles`, `POST /system/iam/platform-roles/{roleId}/assignments`, `DELETE …/{roleId}/assignments/{userId}` (`PlatformRoleController`; codes `platform.roles.manage` and `platform.roles.grant`). Platform codes are empty in `/iam/me` without MFA (RULES §8).

## Open questions: answered
- "This app or the system web app": this app (user decision 2026-12-03 (F)).
- User lookup for the assignee: checked in run 15 (see the build notes below).
- Path to mnd-iam-api: user decision 2026-12-03 (decision 25, Option A): after the cutover the gateway routes `/api/system/iam/**` to mnd-iam-api; the app keeps one base URL (`/api`) and one token. The paths of this task are the same under both backends, so the screens are built once against the shared contract.

## User decisions 2026-12-03 that touch this task (documented in run 11)
- **Q18:** administrative MFA reset by platform support staff with permission `platform.iam.mfa.reset` (self-service by phone OTP lives on IAM's pages). Moved to mnd-system-webapp (ADR-002 B, user decision 2026-12-03): [TASK-035](../completed/TASK-035-platform-mfa-reset.md).
- **Q20:** service, POS and Mini App client credentials through a restricted platform route with step-up (`platform.iam.clients.manage`, secret shown once). Moved to mnd-system-webapp (ADR-002 B, user decision 2026-12-03): [TASK-036](../completed/TASK-036-platform-client-provisioning.md).
- **Q21:** `platform.workflows.operate` governs retry, resume and cancel of stalled store workflows ([TASK-013](./TASK-013-implement-system-operations.md)).
- These add platform permission codes a platform role editor would list. Platform roles are served by mnd-iam-api after Epic 20 (ADR-076); the path question is settled by decision 25 (see above).

## Built (autopilot run 15, 2026-12-03)
**Contract check.** store-api `PlatformRoleController` and mnd-iam-api `domain/rbac/api/PlatformRoleController` serve the same three routes with the same shapes (`PlatformRoleView {id, code, name, description, permissions[], holderUserIds[]}`, `PlatformRoleAssignmentView {roleId, roleCode, userId}`, `{userId}` body, `X-Step-Up-Token`; IAM answers 201 for a grant, store 200). So one client (`src/features/system/api/platform-role-api.js`) is built once against the shared contract; after the cutover the gateway sends `/api/system/iam/**` to IAM (decision 25) and no code changes. The role list needs `platform.roles.grant`, so every screen is gated by it (`platform.roles.manage` only feeds the last-manager rule).
- **Slice (a):** `/system/roles` (list: name, code, permission and holder counts) and `/system/roles/:roleId` (description, permission codes, holders). There is no per-role read, so the detail reads the list. Nav entry "Platform roles" in System.
- **Slice (b):** assign (typed staff user ID, step-up `PLATFORM_ROLE_CHANGE`, target `<roleId>:<userId>`) and remove (confirmation dialog, then step-up; unknown outcome offers "Send again" with a check-first warning; 409 last-manager, 404, 403 mapped in `utils/role-copy.js`). Platform codes are empty without MFA (RULES §8), so the notice and copy say two-step verification is needed.
- **confirmed by user decision 2026-12-04 (G):** the assignee is a typed user ID: neither backend has an HTTP user lookup (the E02-T16 lookup is an internal contract) and the role view returns IDs only, so holders show as IDs (`RoleAssignmentForm.jsx`, `PlatformRolePage.jsx`).
- **confirmed by user decision 2026-12-04 (G):** removing a holder asks one confirmation naming the consequence, then the step-up prompt; assigning asks only the step-up prompt (`RoleRevokeDialog.jsx`).
- **Slice (c) BLOCKED:** neither backend has a route to grant or revoke a permission on a role (E02-T15 excludes it) nor an audit read. Requests sent: `/contracts/backend-requests/ADMIN-REQ-2026-12-03-platform-role-permissions-and-audit.md` (store-api) and `/contracts/iam-requests/IAM-REQ-2026-12-03-admin-platform-role-permissions-and-audit.md` (mnd-iam-api). Also asked for a permission catalog read so the editor is not typed codes.
- **Tests:** `src/app/App.platform-roles.test.jsx` (7 pass), `e2e/platform-roles.spec.js` (2 tests, desktop + mobile; `--list` only here: Playwright browsers are not installed). Gate at this commit: lint clean, build clean. Live: SKIPPED: host-only (live suite).
- **Status:** Active; slices (a) and (b) built, host e2e pending; slice (c) blocked on the two requests.

## Host evidence (run 15, recorded run 16)
PASSED on host e2e (scoped gate) at 8e9fb70 (orchestrator, 2026-12-04): lint clean, vitest (changed) 407/407, build clean, `e2e/platform-roles.spec.js` 4/4 (desktop + mobile); log `logs/host-gate-admin-scoped-8e9fb70.log`. `main` = `sandbox/main` = `8e9fb70`.

## Slice c built (autopilot run 16, 2026-12-03)
Answer quoted from `/contracts/iam-requests/processed/IAM-REQ-2026-12-03-admin-platform-role-permissions-and-audit.ANSWER.md` (mnd-iam-api run 14, `main` e36b3e3): "`GET /system/iam/platform-permissions`", "`POST …/{roleId}/permissions` body {permission}, X-Step-Up-Token (PLATFORM_ROLE_CHANGE bound to <roleId>:<permissionCode>) -> 201", "`DELETE …/permissions/{permissionCode}` -> 204", "`GET …/audit?roleId=&userId=&page=&limit=` … page counts from 0, limit 1..200, default 50", "`409` `templatePermission`", "Read gate: platform.roles.manage OR platform.roles.grant … The screen should show the editor only to platform.roles.manage holders."
- **Switch:** `VITE_IAM_ROUTES_LIVE=true` (default off; documented in README and `.env.example`; read by `iamRoutesLive()`). These routes exist only in mnd-iam-api: reachable at `/api/system/iam/**` after the cutover (decision 25); before it store-api answers 404. Off: no editor, no "Permission audit" link, no request; `/system/roles/audit` shows "Audit is not available yet". The operator sets it to true at the cutover.
- **Editor** (`RolePermissionEditor.jsx`, only with the switch on and `platform.roles.manage`): add from the catalog (codes the role lacks) with step-up; remove with confirmation then step-up. The role view cannot tell template permissions, so every code has Remove; a 409 `templatePermission` shows its reason and hides that control for the visit. `lastManager` 409 has its own copy.
- **Audit** (`PlatformRoleAuditPage.jsx`, `platform.roles.grant`, the code the list needs): table, role ID and user ID filters, paging 50.
- **confirmed by user decision 2026-12-04 (G):** the 409 reason (`templatePermission`, `lastManager`) is read from the error message text; the answer lists the reasons but not the field that carries them (`role-copy.js` `describePermissionFailure`).
- **confirmed by user decision 2026-12-04 (G):** removing a permission asks one confirmation then step-up (same as removing a holder); adding asks step-up only (`RolePermissionEditor.jsx`).
- **confirmed by user decision 2026-12-04 (G):** the audit route is gated by `platform.roles.grant` (not manage), matching the list; IAM allows either.
- **Tests:** `src/app/App.platform-role-permissions.test.jsx` (switch off and on), `e2e/platform-roles.spec.js` (new test, switch on; `--list` only here). Gate: lint, vitest 14/14 (this and the run-15 file), build. Live: SKIPPED: host-only (live suite). Host e2e pending.
- **Status:** all three slices built; open: host e2e of slice c, the cutover switch, the user confirmations.

## Host evidence (run 16, recorded run 17)
PASSED on host e2e (scoped + full) at ba633fb (orchestrator, 2026-12-04): lint clean, vitest (changed) 566/566, build clean, platform-roles + workflows specs 10/10; because `playwright.config.js` changed, the FULL e2e also passed 148/148 (logs `logs/host-gate-admin-scoped-ba633fb.log`, `logs/host-gate-admin-e2e-full-ba633fb.log`). `main` = `sandbox/main` = `ba633fb`.

## IAM cutover rehearsal notes (run 29, information only; no code)
Source: `.rules/input/IAM-NOTE-2026-12-04-cutover-rehearsal-checklist.md` and user decision B1 (`ADMIN-DECISION-2026-12-04-b1-b3-info.md`): the rehearsal runs on the non-production stack `mnd-dev`, N = 30; the production date comes after it passes. The checklist is `.rules/docs/E07-CUTOVER_REHEARSAL_CHECKLIST.md` in mnd-iam-api (read-only). Steps for this client, run by the user (host-only):
- 10.1: sign in with `VITE_OIDC_ISSUER`, `VITE_OIDC_CLIENT_ID=admin-web`, and `VITE_IAM_ROUTES_LIVE=true` once the gateway routes `/api/system/iam/**`.
- 5.1 to 5.3: gateway rules. 11: store owners sign in once. 12: platform and store routes work with IAM tokens.
- Question 3 (3b): this app sends the ID token to store-api `POST /auth/login`, which accepts one audience; the checklist recommends sending the IAM access token instead. That is a client change and needs a user decision; not made here.
