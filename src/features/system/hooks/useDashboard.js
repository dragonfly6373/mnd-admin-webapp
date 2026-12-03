import { useQuery } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { useAccess } from '@features/iam';
import { createQueryKeys } from '@common/query/query-keys.js';
import { fetchDashboardSummary } from '../api/dashboard-api.js';
import { NOTIFICATIONS_READ, SEARCH_READ } from '../utils/ops-copy.js';
import { READ_CODES } from '../utils/workflow-copy.js';

export const dashboardKeys = createQueryKeys('system-dashboard');

/** The summary has a section per read code; with none of them the route answers 403, so no request is sent. */
export function useHasDashboardSections() {
  const { grants } = useAccess();
  return [...READ_CODES, NOTIFICATIONS_READ, SEARCH_READ].some((code) => grants.platform.has(code));
}

/**
 * The summary is cached by the server for 30 s (`max-age=30`): the shared 30 s stale time and refetch on focus keep the
 * request rate at or below that. No interval polling.
 */
export function useDashboardSummary() {
  const client = useApiClient();
  return useQuery({
    queryKey: dashboardKeys.list({}),
    queryFn: ({ signal }) => fetchDashboardSummary(client, signal),
    staleTime: 30_000,
    retry: false,
  });
}
