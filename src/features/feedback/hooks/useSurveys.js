import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { useCurrentStore } from '@features/storeconfig';
import { saveBlob } from '@common/utils/save-file.js';
import * as api from '../api/survey-api.js';
import { feedbackKeys } from './useModeration.js';

const MANAGE = 'feedback.surveys.manage';

/** Whether the current store grants survey management (a rendering hint; the backend decides). */
export function useCanManageSurveys() {
  const { permissions } = useCurrentStore();
  return permissions.includes(MANAGE);
}

export function useSurveys(storeId, params) {
  const client = useApiClient();
  return useQuery({
    queryKey: feedbackKeys.list({ kind: 'surveys', storeId, ...params }),
    queryFn: ({ signal }) => api.listSurveys(client, storeId, params, signal),
    placeholderData: keepPreviousData,
    retry: false,
  });
}

export function useSurvey(storeId, surveyId, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: feedbackKeys.detail({ kind: 'survey', id: surveyId, storeId }),
    queryFn: ({ signal }) => api.fetchSurvey(client, storeId, surveyId, signal),
    enabled: enabled && Boolean(surveyId),
  });
}

/** A status move changes the survey and its list line; a 404 or 409 (stale version, closed) refreshes both too. */
export function useChangeSurveyStatus(storeId, surveyId) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: feedbackKeys.detail({ kind: 'survey', id: surveyId, storeId }) });
    queryClient.invalidateQueries({ queryKey: feedbackKeys.lists() });
  };
  return useMutation({
    mutationFn: (body) => api.changeSurveyStatus(client, storeId, surveyId, body),
    onSuccess: (saved) => {
      queryClient.setQueryData(feedbackKeys.detail({ kind: 'survey', id: surveyId, storeId }), saved);
      queryClient.invalidateQueries({ queryKey: feedbackKeys.lists() });
    },
    onError: (error) => {
      if (error?.kind === 'conflict' || error?.kind === 'not-found' || error?.kind === 'validation') refresh();
    },
  });
}

/** One survey's results for a set of filters (TASK-029 slice 2). Reads only; no retry on a refusal (400/404). */
export function useSurveyResults(storeId, surveyId, params, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: feedbackKeys.detail({ kind: 'survey-results', id: surveyId, storeId, ...params }),
    queryFn: ({ signal }) => api.fetchSurveyResults(client, storeId, surveyId, params, signal),
    enabled: enabled && Boolean(surveyId),
    placeholderData: keepPreviousData,
    retry: false,
  });
}

/** Downloads an audited CSV export and saves it. A mutation, so the button stays disabled while it runs (each call is audited). */
export function useSurveyExport(storeId, surveyId) {
  const client = useApiClient();
  return useMutation({
    mutationFn: async ({ kind, params }) => {
      const { blob, fileName } = await api.downloadSurveyExport(client, storeId, surveyId, kind, params);
      saveBlob(blob, fileName);
      return fileName;
    },
  });
}
