import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'react-router';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { useCurrentStore } from '@features/storeconfig';
import * as api from '../api/idea-api.js';
import { isPlatformPath } from '../utils/scope.js';
import { feedbackKeys } from './useModeration.js';

const MANAGE = 'feedback.ideas.manage';

/** Whether the current store grants idea management (a rendering hint; platform routes are gated in the route table). */
export function useCanManageIdeas() {
  const { permissions } = useCurrentStore();
  const { pathname } = useLocation();
  return isPlatformPath(pathname) || permissions.includes(MANAGE);
}

export function useIdeas(scope, params) {
  const client = useApiClient();
  return useQuery({
    queryKey: feedbackKeys.list({ kind: 'ideas', storeId: scope, ...params }),
    queryFn: ({ signal }) => api.listIdeas(client, scope, params, signal),
    placeholderData: keepPreviousData,
    retry: false,
  });
}

/** A triage changes the idea's line; a refusal that means "stale" (400, 404, 409, 422) refreshes the list too. */
export function useTriageIdea(scope) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: feedbackKeys.lists() });
  return useMutation({
    mutationFn: ({ ideaId, body }) => api.triageIdea(client, scope, ideaId, body),
    onSuccess: refresh,
    onError: (error) => {
      if (['conflict', 'not-found', 'unprocessable'].includes(error?.kind)) refresh();
    },
  });
}

export function useIdeaCategories(storeId) {
  const client = useApiClient();
  return useQuery({
    queryKey: feedbackKeys.detail({ kind: 'idea-categories', id: 'list', storeId }),
    queryFn: ({ signal }) => api.fetchIdeaCategories(client, storeId, signal),
    retry: false,
  });
}

export function useReplaceIdeaCategories(storeId) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (categories) => api.replaceIdeaCategories(client, storeId, categories),
    onSuccess: (saved) => {
      queryClient.setQueryData(feedbackKeys.detail({ kind: 'idea-categories', id: 'list', storeId }), saved);
      // A category filter on the idea list may now name a retired code; the list itself is unchanged.
    },
  });
}
