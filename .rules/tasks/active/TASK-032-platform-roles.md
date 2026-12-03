# TASK-032: Platform roles and assignments

- **Status:** Active (autopilot run 15, 2026-12-03). APPROVED by user decision 2026-12-03 (F): "You are cleared to proceed with implementing TASK-032 in `admin-webapp`. This covers the platform role management UI, granting/revoking RBAC permissions (`platform.*`), assigning platform roles to system users, and rendering permission audit views."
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
- **Q18:** administrative MFA reset by platform support staff with permission `platform.iam.mfa.reset` (self-service by phone OTP lives on IAM's pages). Proposed as [TASK-035](./TASK-035-platform-mfa-reset.md).
- **Q20:** service, POS and Mini App client credentials through a restricted platform route with step-up (`platform.iam.clients.manage`, secret shown once). Proposed as [TASK-036](./TASK-036-platform-client-provisioning.md).
- **Q21:** `platform.workflows.operate` governs retry, resume and cancel of stalled store workflows ([TASK-013](./TASK-013-implement-system-operations.md)).
- These add platform permission codes a platform role editor would list. Platform roles are served by mnd-iam-api after Epic 20 (ADR-076); the path question is settled by decision 25 (see above).

## Built (autopilot run 15, 2026-12-03)
**Contract check.** store-api `PlatformRoleController` and mnd-iam-api `domain/rbac/api/PlatformRoleController` serve the same three routes with the same shapes (`PlatformRoleView {id, code, name, description, permissions[], holderUserIds[]}`, `PlatformRoleAssignmentView {roleId, roleCode, userId}`, `{userId}` body, `X-Step-Up-Token`; IAM answers 201 for a grant, store 200). So one client (`src/features/system/api/platform-role-api.js`) is built once against the shared contract; after the cutover the gateway sends `/api/system/iam/**` to IAM (decision 25) and no code changes. The role list needs `platform.roles.grant`, so every screen is gated by it (`platform.roles.manage` only feeds the last-manager rule).
- **Slice (a):** `/system/roles` (list: name, code, permission and holder counts) and `/system/roles/:roleId` (description, permission codes, holders). There is no per-role read, so the detail reads the list. Nav entry "Platform roles" in System.
- **Slice (b):** assign (typed staff user ID, step-up `PLATFORM_ROLE_CHANGE`, target `<roleId>:<userId>`) and remove (confirmation dialog, then step-up; unknown outcome offers "Send again" with a check-first warning; 409 last-manager, 404, 403 mapped in `utils/role-copy.js`). Platform codes are empty without MFA (RULES §8), so the notice and copy say two-step verification is needed.
- **ASSUMPTION (needs user confirmation):** the assignee is a typed user ID: neither backend has an HTTP user lookup (the E02-T16 lookup is an internal contract) and the role view returns IDs only, so holders show as IDs (`RoleAssignmentForm.jsx`, `PlatformRolePage.jsx`).
- **ASSUMPTION (needs user confirmation):** removing a holder asks one confirmation naming the consequence, then the step-up prompt; assigning asks only the step-up prompt (`RoleRevokeDialog.jsx`).
- **Slice (c) BLOCKED:** neither backend has a route to grant or revoke a permission on a role (E02-T15 excludes it) nor an audit read. Requests sent: `/contracts/backend-requests/ADMIN-REQ-2026-12-03-platform-role-permissions-and-audit.md` (store-api) and `/contracts/iam-requests/IAM-REQ-2026-12-03-admin-platform-role-permissions-and-audit.md` (mnd-iam-api). Also asked for a permission catalog read so the editor is not typed codes.
- **Tests:** `src/app/App.platform-roles.test.jsx` (7 pass), `e2e/platform-roles.spec.js` (2 tests, desktop + mobile; `--list` only here: Playwright browsers are not installed). Gate at this commit: lint clean, build clean. Live: SKIPPED: host-only (live suite).
- **Status:** Active; slices (a) and (b) built, host e2e pending; slice (c) blocked on the two requests.

## Host evidence (run 15, recorded run 16)
PASSED on host e2e (scoped gate) at 8e9fb70 (orchestrator, 2026-12-04): lint clean, vitest (changed) 407/407, build clean, `e2e/platform-roles.spec.js` 4/4 (desktop + mobile); log `logs/host-gate-admin-scoped-8e9fb70.log`. `main` = `sandbox/main` = `8e9fb70`.
