import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { createQueryKeys } from '@common/query/query-keys.js';
import * as api from '../api/moderation-api.js';

export const feedbackKeys = createQueryKeys('feedback');

/** Reviews of one store; keeps the previous page on screen while the next one loads. */
export function useReviews(storeId, params) {
  const client = useApiClient();
  return useQuery({
    queryKey: feedbackKeys.list({ kind: 'reviews', storeId, ...params }),
    queryFn: ({ signal }) => api.listReviews(client, storeId, params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useReports(storeId, params) {
  const client = useApiClient();
  return useQuery({
    queryKey: feedbackKeys.list({ kind: 'reports', storeId, ...params }),
    queryFn: ({ signal }) => api.listReports(client, storeId, params, signal),
    placeholderData: keepPreviousData,
  });
}

/**
 * Every moderation write can change both lists (status, reply, open report counts), so each one refreshes all
 * feedback lists, including after a 409, when the screen is known to be out of date.
 */
function useFeedbackMutation(mutationFn) {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: feedbackKeys.lists() });
  return useMutation({
    mutationFn,
    onSuccess: refresh,
    onError: (error) => {
      if (error?.kind === 'conflict' || error?.kind === 'not-found') refresh();
    },
  });
}

export function useModerateReview(storeId) {
  const client = useApiClient();
  return useFeedbackMutation(({ reviewId, ...body }) => api.moderateReview(client, storeId, reviewId, body));
}

export function usePutReply(storeId) {
  const client = useApiClient();
  return useFeedbackMutation(({ reviewId, ...body }) => api.putReply(client, storeId, reviewId, body));
}

export function useDeleteReply(storeId) {
  const client = useApiClient();
  return useFeedbackMutation(({ reviewId }) => api.deleteReply(client, storeId, reviewId));
}

export function useResolveReport(storeId) {
  const client = useApiClient();
  return useFeedbackMutation(({ reportId, outcome }) => api.resolveReport(client, storeId, reportId, outcome));
}
