# TASK-061: Wire Publish / Remove / On-Off when IAM answers IAM-REQ-2026-12-05-custom-platform-roles

- **Status:** Backlog. BLOCKED on IAM (request `/contracts/iam-requests/IAM-REQ-2026-12-05-custom-platform-roles.md`: role create/edit, draft to published, remove when no members, disabled grant state).
- **Priority:** P3
- **Depends on:** TASK-032 (run 32 built the UI), the IAM answer.

## Scope (when IAM answers)
1. Read the IAM capability (or the new role fields) in `useRoleCapabilities()` (`src/features/system/utils/role-capabilities.js`): the only place that returns `publish`, `removeRole` and `disableGrant` as false today.
2. **Publish** and **Remove role** buttons (`PlatformRolesPage.jsx`, `CapabilityButton.jsx`): call the new routes; Remove asks a confirmation naming the consequence, then step-up; refuse and explain when the role has members. Decide the step-up action and target with IAM.
3. **On/Off switch** (`RolePermissionTable.jsx`): replace the aria-disabled switch with a real one bound to the disabled-grant state; Off must NEVER call the delete route.
4. Role create and edit (name, description) if IAM ships them; the Edit action then also edits those fields.
5. Vitest for each action (capability false: nothing is sent; capability true: call, step-up, cancel = nothing changed); update `e2e/platform-roles.spec.js`.

## Acceptance
Each action is live only when IAM supports it; with the capability off the screen is exactly as run 32 left it.
