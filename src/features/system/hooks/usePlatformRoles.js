import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { createQueryKeys } from '@common/query/query-keys.js';
import { StepUpAction, useAccess, useStepUp } from '@features/iam';
import * as api from '../api/platform-role-api.js';
import { ROLES_GRANT } from '../utils/role-copy.js';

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
