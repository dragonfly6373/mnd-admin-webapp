// What IAM can do with a platform role beyond today's grant and revoke of permissions and holders (TASK-032).
// User decision 2026-12-05 ("UI now, IAM later"): Publish, Remove (role) and the On/Off state of a permission are not served yet.
// They are queued in /contracts/iam-requests/IAM-REQ-2026-12-05-custom-platform-roles.md. They stay OFF here and are never faked.
// A later run turns them on from an IAM capability (a flag in the role view or a capabilities read): change only this hook.
const NONE = Object.freeze({ publish: false, removeRole: false, disableGrant: false });

/** @returns {{ publish: boolean, removeRole: boolean, disableGrant: boolean }} true when IAM supports the action. */
export function useRoleCapabilities() {
  return NONE;
}

export const NOT_AVAILABLE_YET = 'Not available yet';
