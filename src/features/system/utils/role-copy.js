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

// Slice c (TASK-032): mnd-iam-api only, behind VITE_IAM_ROUTES_LIVE.
export const AUDIT_PATH = '/system/roles/audit';

/** Failure wording for adding or removing a permission. The 409 reason (`templatePermission`, `lastManager`) is read from the message. */
export function describePermissionFailure(error) {
  if (!isApiRequestError(error)) return describeError(error).body;
  const text = error.errors.map((e) => e.message).join(' ');
  if (error.kind === ErrorKind.CONFLICT) {
    if (/templatePermission/i.test(text)) return 'This permission belongs to the role template and is restored by the platform, so it cannot be removed.';
    if (/lastManager/i.test(text)) return 'The platform must keep at least one staff user holding the role management permission, so this change was refused.';
    return 'The role changed in the meantime, or the platform refused this change. It was reloaded.';
  }
  if (error.kind === ErrorKind.FORBIDDEN) return 'You cannot change this role: it needs the role management permission, a sign-in with two-step verification, and the permission you are changing.';
  if (error.kind === ErrorKind.NOT_FOUND) return 'The role, or the permission on it, was not found. It may already have been removed.';
  if (error.kind === ErrorKind.VALIDATION) return 'The permission code was refused. Pick one from the catalog.';
  return describeError(error).body;
}

export const isTemplateRefusal = (error) => isApiRequestError(error) && error.kind === ErrorKind.CONFLICT && /templatePermission/i.test(error.errors.map((e) => e.message).join(' '));

export const AUDIT_ACTION = {
  granted: 'Role assigned',
  revoked: 'Role removed',
  permissionAdded: 'Permission added',
  permissionRemoved: 'Permission removed',
};

const ACRONYMS = { iam: 'IAM', mfa: 'MFA', api: 'API', id: 'ID' };

/**
 * A readable title for a permission code: `platform.workflows.operate` -> "Workflows: operate". The catalog serves no display
 * name (only `{ code, description }`), so the title is derived; the code stays visible next to it.
 */
export function permissionTitle(code) {
  const words = String(code).replace(/^platform\./, '').split('.').map((part) => part.split(/[-_]/).map((w) => ACRONYMS[w] ?? w).join(' '));
  const [head, ...rest] = words;
  const first = head.charAt(0).toUpperCase() + head.slice(1);
  return rest.length ? `${first}: ${rest.join(' ')}` : first;
}
