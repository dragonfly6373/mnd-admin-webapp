import { keepPreviousData, useQuery } from '@tanstack/react-query';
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
