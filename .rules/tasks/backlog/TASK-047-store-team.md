# TASK-047: Team (store roles, members, invitations)

- **Status:** Approved under autopilot (run 24, 2026-12-04; user decision Q1 A). Slice 1 (read only) is buildable now; slices 2 and 3 wait for the IAM cutover (decision 25).
- **Priority:** P3
- **Depends on:** TASK-020 (current store), TASK-032 (platform roles; same step-up and `iamRoutesLive()` conventions), IAM cutover for writes.
- **Source:** `StoreRoleController` (`/iam/stores/{storeId}/roles…`), `InviteController` (`/invites`), `StoreRoleService`; store route matrix E10-T01 (all `IAM_AUTHENTICATED`, the service checks the permission).

## Contract (verified in `/mnd-store-api/src/`)
- `GET /iam/stores/{storeId}/roles` → `[ { id, storeId, code, name, description, permissions: [code…] } ]`. The permission needed to read is checked by `StoreRoleService.listRoles` (read it when building and record it here).
- `POST …/roles`, `PUT/DELETE …/roles/{roleId}`, `PUT/DELETE …/roles/{roleId}/users/{userId}`: write routes (a role may hold only permissions the caller holds; code unique per store: `409`).
- `POST /invites` (invite a person to the store) and `POST /invites/accept` (already built here).
- **Gap:** the role view lists no holders, and no store "members" list route exists in `/iam/stores/**`. "Members" cannot be shown until a read route exists (see Slice 1 and the request below).

## Scope
1. **Slice 1, read only (now):** `/settings/team` (Settings layout) lists the store's roles with their permission codes, behind the code the backend uses for the read. Members stay out until a holders read exists: send `ADMIN-REQ-2026-12-04-store-role-holders` (a read of who holds each role, id and display fields only, no contact data).
2. **Slice 2, after the cutover:** role create/edit/delete and grant/revoke, step-up (`withStepUp`, target `<roleId>[:<userId>]`), confirm before a revoke or delete, behind `iamRoutesLive()` like TASK-032.
3. **Slice 3, after the cutover:** invitations (`POST /invites`), contact entered by the person, never echoed or logged.

## Verification
Slice 1: unit tests (API, grouping of permissions), app test (list, 403), stubbed Playwright spec (desktop and phone). Live: host-only.
