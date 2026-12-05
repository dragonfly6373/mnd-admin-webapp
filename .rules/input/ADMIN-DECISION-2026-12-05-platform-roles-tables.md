# ADMIN-DECISION 2026-12-05: Platform roles screen redesign (user, during the IAM cutover rehearsal 10.1)

**Decided by:** the user, 2026-12-05 (recommended options). **Recorded by:** the orchestrator.

The user signed in to the admin app through IAM on mnd-dev and opened Platform roles. Requested UI change:

1. **Roles as a table:** columns role name, description, number of employees granted the role, actions (Edit, Publish, Remove).
2. **Permissions of a role as one merged table:** columns title, description, actions (On/Off switch, Delete), and an "Add permission" button that adds more permissions to the role.

## Scope decided ("UI now, IAM later")
- Build now with what IAM serves today (`GET /system/iam/platform-roles` -> `{id, code, name, description, permissions[], holderUserIds[]}`; `GET /system/iam/platform-permissions` -> `{code, description}`; `POST /{roleId}/permissions`, `DELETE /{roleId}/permissions/{code}`; assignments as today):
  - Member count = `holderUserIds.length`.
  - **Edit** opens the role's permission table (and the existing assignment management). Editing the role name/description is NOT available yet.
  - **Publish** and **Remove** (role) are not supported by IAM yet: do not fake them. Show them only behind a capability check that is false today (e.g. hidden, or disabled with a tooltip "Not available yet"), so they light up when IAM ships the queued request.
  - **Delete** (permission) = the existing remove-permission call, with the existing step-up and confirmation.
  - **Add permission** = a picker of catalog permissions not yet on the role, then the existing grant call with step-up.
  - **On/Off** means "keep the permission listed on the role but grant nothing while Off" (user decision). IAM has no such state yet: render the switch disabled (On, tooltip "Not available yet") until IAM supports it. Never map Off to delete.
- Queued for IAM: `/contracts/iam-requests/IAM-REQ-2026-12-05-custom-platform-roles.md` (role create/edit, draft -> published, remove when no members, disabled grant state). When IAM answers, a later admin run wires the actions.
