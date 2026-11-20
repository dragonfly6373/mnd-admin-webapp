import { useCallback, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { fetchCurrentIdentity, toGrants } from '../api/current-identity-api.js';
import { currentIdentityKey } from '../api/identity-keys.js';
import { evaluateAccess, UNKNOWN_GRANTS } from '../utils/access.js';
import { SessionStatus } from '../utils/session-store.js';
import { useSession } from './session-context.js';

export { iamKeys, currentIdentityKey } from '../api/identity-keys.js';

const IDENTITY_STALE_MS = 60_000;

/**
 * The signed-in person's identity from GET /iam/me (TASK-020): `{ me, grants, isLoading, error, refetch }`.
 * `me` is null until it loads, and while signed out. Every new session fetches it again: the key includes the
 * session's identity, and the query cache is cleared whenever a session ends.
 */
export function useCurrentIdentity() {
  const api = useApiClient();
  const { status, authIdentityId } = useSession();
  const enabled = status === SessionStatus.AUTHENTICATED;
  const query = useQuery({
    queryKey: [...currentIdentityKey(), authIdentityId],
    queryFn: ({ signal }) => fetchCurrentIdentity(api, { signal }),
    enabled,
    staleTime: IDENTITY_STALE_MS,
  });
  const me = enabled ? (query.data ?? null) : null;
  const grants = useMemo(() => (me ? toGrants(me) : UNKNOWN_GRANTS), [me]);
  return {
    me,
    grants,
    isLoading: enabled && query.isPending,
    error: enabled ? query.error : null,
    refetch: query.refetch,
  };
}

/**
 * Grants plus `evaluate(rule)`: 'allowed' | 'unverified' | 'denied'. Grants are 'unverified' (unknown) only while
 * /iam/me loads or when it failed; the UI then lets the person through and the backend's 403 decides.
 */
export function useAccess() {
  const { grants, isLoading } = useCurrentIdentity();
  const evaluate = useCallback((rule) => evaluateAccess(rule, grants), [grants]);
  return { grants, evaluate, isLoading };
}
