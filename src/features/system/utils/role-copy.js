// Wording for the platform role screens (TASK-032). Platform roles are served by store-api today and by mnd-iam-api after
// the cutover under the same paths (decision 25).
import { ErrorKind, isApiRequestError } from '@common/api/api-error.js';
import { describeError } from '@common/components/feedback/ErrorState.jsx';

/** Listing, granting and revoking all need this code; `platform.roles.manage` only feeds the last-manager rule. */
export const ROLES_GRANT = 'platform.roles.grant';
export const ROLES_MANAGE = 'platform.roles.manage';

export const rolePath = (roleId) => `/system/roles/${encodeURIComponent(roleId)}`;
export const ROLES_LIST = '/system/roles';

const BY_KIND = {
  [ErrorKind.FORBIDDEN]: 'You cannot change this role: it needs the role grant permission, a sign-in with two-step verification, and every permission the role carries.',
  [ErrorKind.NOT_FOUND]: 'The role, or the user, was not found. The user must be an active staff user, and the role may have been removed.',
  [ErrorKind.CONFLICT]: 'The platform must keep at least one staff user holding the role management permission, so this holder cannot be removed.',
  [ErrorKind.VALIDATION]: 'The user ID was refused. Enter the staff user ID.',
};

/** One sentence for a failed grant or revoke. */
export function describeRoleFailure(error) {
  if (!isApiRequestError(error)) return describeError(error).body;
  return BY_KIND[error.kind] ?? describeError(error).body;
}
