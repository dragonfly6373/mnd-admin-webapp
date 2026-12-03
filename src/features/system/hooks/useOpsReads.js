import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { useAccess } from '@features/iam';
import { createQueryKeys } from '@common/query/query-keys.js';
import * as notifications from '../api/notification-api.js';
import * as search from '../api/search-index-api.js';
import { NOTIFICATIONS_READ, SEARCH_READ } from '../utils/ops-copy.js';

export const notificationKeys = createQueryKeys('system-notifications');
export const searchKeys = createQueryKeys('system-search-indexes');

/** Whether the person holds a platform code (a rendering hint; the backend answers 403 otherwise). */
export const useCanReadNotifications = () => useAccess().grants.platform.has(NOTIFICATIONS_READ);
export const useCanReadSearch = () => useAccess().grants.platform.has(SEARCH_READ);

export function useNotifications(params) {
  const client = useApiClient();
  return useQuery({
    queryKey: notificationKeys.list(params),
    queryFn: ({ signal }) => notifications.listNotifications(client, params, signal),
    placeholderData: keepPreviousData,
    retry: false,
  });
}

export function useNotificationProviders() {
  const client = useApiClient();
  return useQuery({
    queryKey: notificationKeys.detail('providers'),
    queryFn: ({ signal }) => notifications.listNotificationProviders(client, signal),
    retry: false,
  });
}

export function useSearchIndexes() {
  const client = useApiClient();
  return useQuery({
    queryKey: searchKeys.list({}),
    queryFn: ({ signal }) => search.listSearchIndexes(client, signal),
    retry: false,
  });
}
