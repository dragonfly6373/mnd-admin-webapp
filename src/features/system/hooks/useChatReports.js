import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { useAccess } from '@features/iam';
import { createQueryKeys } from '@common/query/query-keys.js';
import * as api from '../api/chat-report-api.js';
import { CHAT_MODERATE } from '../utils/chat-copy.js';

export const chatReportKeys = createQueryKeys('system-chat-reports');

/** Whether the person holds `platform.chat.moderate` (a rendering hint; the backend answers 403 otherwise). */
export function useCanModerateChat() {
  const { grants } = useAccess();
  return grants.platform.has(CHAT_MODERATE);
}

export function useChatReports(params) {
  const client = useApiClient();
  return useQuery({
    queryKey: chatReportKeys.list(params),
    queryFn: ({ signal }) => api.listChatReports(client, params, signal),
    placeholderData: keepPreviousData,
    retry: false,
  });
}

export function useChatReport(id) {
  const client = useApiClient();
  return useQuery({
    queryKey: chatReportKeys.detail(id),
    queryFn: ({ signal }) => api.fetchChatReport(client, id, signal),
    retry: false,
  });
}

/**
 * Resolve one report. The server answer is awaited (no optimistic state). The answer has no transcript, so the open
 * detail is refetched rather than replaced; the queue lists are refreshed too. A 404/409 refreshes as well.
 */
export function useResolveChatReport(id) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: chatReportKeys.all });
  return useMutation({
    mutationFn: (input) => api.resolveChatReport(client, id, input),
    onSuccess: refresh,
    onError: (error) => {
      if (['conflict', 'not-found'].includes(error?.kind)) refresh();
    },
  });
}
