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
