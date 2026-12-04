# TASK-047: Team (store roles, members, invitations)

- **Status:** Active (autopilot run 24/26, 2026-12-04; user decision Q1 A). Slice 1 (roles, read only) and the members list (run 26) built and verified; slices 2 and 3 are blocked on the IAM cutover (see Blockers). Host e2e pending for slice 1.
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

## Slice 1 built (run 24)
- `storeconfig`: `api/team-api.js` (`GET /iam/stores/{storeId}/roles`), `useStoreRoles`, `pages/TeamPage.jsx` at `/settings/team` (lazy export in `storeconfig/index.js`; the roles read lives next to `RequireStore` and the store context to avoid an iam to storeconfig import cycle). Listed in the Settings navigation; access `store.roles.manage` OR `store.roles.grant` (what `StoreRoleService#listRoles` requires: verified in the store source). No request without one of the codes; 403 is the access-denied state.
- Shows each role's name, code, description and its permission codes (expandable). An alert says members are not shown yet and why.

## Members list built (run 26, store E02-T37 answer `STORE-ANSWER-2026-12-04-store-role-holders`)
- `GET /iam/stores/{storeId}/roles` now carries `holderUserIds` (user ids, sorted, not paged). `utils/team-members.js` (`groupMembers`, `hasHolders`) groups them client-side; `TeamPage.jsx` shows a "Store members" table (user ID, roles) above the roles table. No names (user decision). Empty state "No members"; an answer without the field (older backend) shows "Members are not shown.".
- Verified: vitest `team-members.test.js` (3), `App.team` (6), `src/features/storeconfig`, `App.routes`: 55 pass; lint clean; `e2e/team.spec.js --list` 2 cases (host-only run; the member table with a 26-char user id at phone width is unchecked here). Full suite: not run (scoped per testing plan).
- ASSUMPTION: holders are not paged (store answer assumes a handful of staff per role). `TeamPage.jsx`.

## Blockers
- **Members list:** resolved (above); request `ADMIN-REQ-2026-12-04-store-role-holders` answered.
- **Slice 2 (role writes, grant/revoke) and slice 3 (invitations):** wait for the IAM cutover (decision 25) as the user decided; they also need the holders read to be useful. `POST /invites` field names are to be read from `InviteController` when slice 3 starts.

## ASSUMPTION (needs user confirmation)
- The Team entry is listed in the Settings navigation for holders of either roles code (an owner has both by default). `route-table.js`.

## Verified (run 24, slice 1)
- vitest: `src/app/App.team.test.jsx` (new, 5), `App.routes` (nav list now includes Team), `App.shell*`, `App.storeconfig`, `App.store-kind`, `tests/architecture`: 6 files, 86 tests pass; `npm run lint` clean; `npm run build` passes. `e2e/team.spec.js --list`: 2 cases (desktop + mobile); Playwright run host-only. Live: SKIPPED: host-only (live suite). Full suite: not run (scoped per testing plan).

## Decision (user, 2026-12-04)
Team shows member user ids only (no display name or email) until a profile read safe for store owners exists. The members read is being built in store run 48; do not build against it yet.

## Host gate evidence (orchestrator, 2026-12-04)
FULL host gate at `d83180a` (`main` = `sandbox/main`): lint clean, vitest 1026/1026 (133 files), build clean, stubbed Playwright 178/178 (`logs/host-gate-admin-full-d83180a.log`). The first scoped gate at `b562bbe` was red on two test issues (route-table test lacked `/settings/team`; `e2e/order-messages.spec.js` lacked the `GET /stores/s1/sales-channels` stub), fixed in `d83180a`.

## Run 26 host gate evidence (orchestrator, 2026-12-04)
Host scoped gate at `f9c5266` (`main` = `sandbox/main`): lint clean, vitest 549/549, build clean, changed Playwright specs 2/2 (`logs/host-gate-admin-scoped-f9c5266.log`, exit=0). Covers the members list (run 26).

## IAM cutover rehearsal notes (run 29, information only; no code)
Source: `.rules/input/IAM-NOTE-2026-12-04-cutover-rehearsal-checklist.md` and user decision B1 (`ADMIN-DECISION-2026-12-04-b1-b3-info.md`): the rehearsal runs on the non-production stack `mnd-dev`, N = 30; the production date comes after it passes. The checklist is `.rules/docs/E07-CUTOVER_REHEARSAL_CHECKLIST.md` in mnd-iam-api (read-only). Steps for this client, run by the user (host-only):
- 10.1: sign in with `VITE_OIDC_ISSUER`, `VITE_OIDC_CLIENT_ID=admin-web`, and `VITE_IAM_ROUTES_LIVE=true` once the gateway routes `/api/system/iam/**`.
- 5.1 to 5.3: gateway rules. 11: store owners sign in once. 12: platform and store routes work with IAM tokens.
- Question 3 (3b): this app sends the ID token to store-api `POST /auth/login`, which accepts one audience; the checklist recommends sending the IAM access token instead. That is a client change and needs a user decision; not made here.
