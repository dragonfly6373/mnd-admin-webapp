import { useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { createQueryKeys } from '@common/query/query-keys.js';
import { loadGrants } from '../api/permissions-source.js';
import { evaluateAccess, UNKNOWN_GRANTS } from '../utils/access.js';
import { SessionStatus } from '../utils/session-store.js';
import { useSession } from './session-context.js';

export const iamKeys = createQueryKeys('iam');
const grantsKey = [...iamKeys.all, 'me', 'grants'];

/**
 * The signed-in person's grants and an `evaluate(rule)` helper ('allowed' | 'unverified' | 'denied').
 * Grants are cleared with the query cache whenever the session ends.
 */
export function useAccess() {
  const api = useApiClient();
  const { status, authIdentityId } = useSession();
  const query = useQuery({
    queryKey: [...grantsKey, authIdentityId],
    queryFn: ({ signal }) => loadGrants(api, { signal }),
    enabled: status === SessionStatus.AUTHENTICATED,
    staleTime: 60_000,
  });
  const grants = query.data ?? UNKNOWN_GRANTS;
  const evaluate = useCallback((rule) => evaluateAccess(rule, grants), [grants]);
  return { grants, evaluate, isLoading: query.isPending && query.fetchStatus !== 'idle' };
}
