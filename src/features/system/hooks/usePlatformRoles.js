import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { createQueryKeys } from '@common/query/query-keys.js';
import { StepUpAction, useAccess, useStepUp } from '@features/iam';
import * as api from '../api/platform-role-api.js';
import { iamRoutesLive } from '@common/config/env.js';
import { ROLES_GRANT, ROLES_MANAGE } from '../utils/role-copy.js';

export const roleKeys = createQueryKeys('system-platform-roles');

/** Whether the person holds `platform.roles.grant` (a rendering hint; the backend answers 403 otherwise). */
export const useCanGrantRoles = () => useAccess().grants.platform.has(ROLES_GRANT);

/** All platform roles with their permission codes and holder IDs (there is no per-role read: the list is the source). */
export function usePlatformRoles() {
  const client = useApiClient();
  return useQuery({
    queryKey: roleKeys.list({}),
    queryFn: ({ signal }) => api.listPlatformRoles(client, signal),
    retry: false,
  });
}

/**
 * Grant (`kind: 'grant'`) or revoke a role for a user with a PLATFORM_ROLE_CHANGE proof bound to `<roleId>:<userId>`
 * (ADR-029, backend E02-T15 Q2). The server answer is awaited. An outcome that says the list is out of date (404, 409)
 * refreshes it.
 */
export function useRoleAssignment(kind, roleId) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const { withStepUp } = useStepUp();
  const refresh = () => queryClient.invalidateQueries({ queryKey: roleKeys.all });
  return useMutation({
    mutationFn: (userId) =>
      withStepUp(
        (headers) => (kind === 'grant' ? api.grantPlatformRole(client, roleId, userId, { headers }) : api.revokePlatformRole(client, roleId, userId, { headers })),
        { action: StepUpAction.PLATFORM_ROLE_CHANGE, targetRef: `${roleId}:${userId}` },
      ),
    onSuccess: refresh,
    onError: (error) => {
      if (['conflict', 'not-found'].includes(error?.kind)) refresh();
    },
  });
}

/** Slice c (TASK-032): true when the IAM-only routes are live (VITE_IAM_ROUTES_LIVE). Off hides the editor and the audit link. */
export const useIamRoutesLive = () => iamRoutesLive();

/** Whether the person holds `platform.roles.manage` (the editor is shown only to them; the backend answers 403 otherwise). */
export const useCanManageRoles = () => useAccess().grants.platform.has(ROLES_MANAGE);

/** The permission catalog `[{ code, description }]`. Only requested when `enabled`. */
export function usePermissionCatalog(enabled) {
  const client = useApiClient();
  return useQuery({
    queryKey: roleKeys.list({ catalog: true }),
    queryFn: ({ signal }) => api.listPlatformPermissions(client, signal),
    enabled,
    retry: false,
  });
}

/** Add (`'add'`) or remove a permission code on a role, with a PLATFORM_ROLE_CHANGE proof bound to `<roleId>:<code>`. */
export function useRolePermissionChange(kind, roleId) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const { withStepUp } = useStepUp();
  const refresh = () => queryClient.invalidateQueries({ queryKey: roleKeys.all });
  return useMutation({
    mutationFn: (code) =>
      withStepUp(
        (headers) => (kind === 'add' ? api.addPlatformRolePermission(client, roleId, code, { headers }) : api.removePlatformRolePermission(client, roleId, code, { headers })),
        { action: StepUpAction.PLATFORM_ROLE_CHANGE, targetRef: `${roleId}:${code}` },
      ),
    onSuccess: refresh,
    onError: (error) => {
      if (['conflict', 'not-found'].includes(error?.kind)) refresh();
    },
  });
}

/** One page of the permission and assignment audit, newest first. */
export function useRoleAudit(params, enabled) {
  const client = useApiClient();
  return useQuery({
    queryKey: roleKeys.list({ audit: params }),
    queryFn: ({ signal }) => api.listPlatformRoleAudit(client, params, signal),
    enabled,
    retry: false,
  });
}
