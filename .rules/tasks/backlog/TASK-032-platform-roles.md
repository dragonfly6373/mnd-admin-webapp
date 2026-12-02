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
