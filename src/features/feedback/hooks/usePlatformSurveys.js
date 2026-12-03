import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import * as api from '../api/platform-survey-api.js';
import { feedbackKeys } from './useModeration.js';

export function usePlatformSurveys(params) {
  const client = useApiClient();
  return useQuery({
    queryKey: feedbackKeys.list({ kind: 'platform-surveys', ...params }),
    queryFn: ({ signal }) => api.listPlatformSurveys(client, params, signal),
    placeholderData: keepPreviousData,
    retry: false,
  });
}

export function useSurveyTemplates() {
  const client = useApiClient();
  return useQuery({
    queryKey: feedbackKeys.list({ kind: 'survey-templates' }),
    queryFn: ({ signal }) => api.listSurveyTemplates(client, signal),
    retry: false,
  });
}

/** Retiring changes the whole template list; a 404 or 409 (already retired) reloads it too. */
export function useRetireSurveyTemplate() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: feedbackKeys.lists() });
  return useMutation({
    mutationFn: ({ code, version }) => api.retireSurveyTemplate(client, code, version),
    onSuccess: refresh,
    onError: (error) => {
      if (error?.kind === 'conflict' || error?.kind === 'not-found') refresh();
    },
  });
}

/** Creates a template (`code === null`) or publishes a new version of one. The list changes either way. */
export function usePublishSurveyTemplate() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: feedbackKeys.lists() });
  return useMutation({
    mutationFn: ({ code, body }) => (code ? api.publishSurveyTemplateVersion(client, code, body) : api.createSurveyTemplate(client, body)),
    onSuccess: refresh,
    onError: (error) => {
      if (error?.kind === 'conflict' || error?.kind === 'not-found') refresh();
    },
  });
}
