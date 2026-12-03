# TASK-032: Platform roles and assignments

- **Status:** Proposed. NOT approved (user decision 2026-12-02): do not start. Platform roles are moving to mnd-iam-api (backend Epic 20).
- **Priority:** P3
- **Plan:** [Identity and application shell](../../plans/02-identity-and-application-shell.md)
- **Depends on:** TASK-020 (completed)
- **Backend source checked:** mnd-store-api `main` `7aba1b2` (controllers and approved briefs under `/mnd-store-api/.rules/tasks/completed/`, read 2026-12-02).

## Backend contract
[E02-T15](../../backend-api/tasks/completed/E02-T15-platform-scoped-roles.md) (approved 2026-11-17, ADR-036): `GET /system/iam/platform-roles`, `POST /system/iam/platform-roles/{roleId}/assignments`, `DELETE …/{roleId}/assignments/{userId}` (`PlatformRoleController`; codes `platform.roles.manage` and `platform.roles.grant`). Platform codes are empty in `/iam/me` without MFA (RULES §8).

## Open questions for the user
- The user lookup needed to pick an assignee (E02-T16 added a lookup for feedback) must be checked: does an assignment need a user ID typed by hand?
- Is platform role management wanted in this app, or in the system web app?

## User decisions 2026-12-03 that touch this task (documented in run 11; the task is still NOT approved)
- **Q18:** administrative MFA reset by platform support staff with permission `platform.iam.mfa.reset` (self-service by phone OTP lives on IAM's pages). Proposed as [TASK-035](./TASK-035-platform-mfa-reset.md).
- **Q20:** service, POS and Mini App client credentials through a restricted platform route with step-up (`platform.iam.clients.manage`, secret shown once). Proposed as [TASK-036](./TASK-036-platform-client-provisioning.md).
- **Q21:** `platform.workflows.operate` governs retry, resume and cancel of stalled store workflows ([TASK-013](./TASK-013-implement-system-operations.md)).
- These add platform permission codes a platform role editor would list. Platform roles are served by mnd-iam-api after Epic 20 (ADR-076); the open question of TASK-035 applies: this app has no path to mnd-iam-api today (**OPEN (needs user decision)**).
