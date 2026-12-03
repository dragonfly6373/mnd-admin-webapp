import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { useCurrentStore } from '@features/storeconfig';
import { isUnknownOutcome } from '@common/api/api-error.js';
import { saveBlob } from '@common/utils/save-file.js';
import * as api from '../api/survey-api.js';
import { useLocation } from 'react-router';
import { isPlatformPath } from '../utils/scope.js';
import { feedbackKeys } from './useModeration.js';

const MANAGE = 'feedback.surveys.manage';

/** Whether the current store grants survey management (a rendering hint; the backend decides). */
export function useCanManageSurveys() {
  const { permissions } = useCurrentStore();
  const { pathname } = useLocation();
  // Platform routes are gated by their own platform code in the route table.
  return isPlatformPath(pathname) || permissions.includes(MANAGE);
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

const targetKey = (storeId, surveyId) => feedbackKeys.detail({ kind: 'survey-target', id: surveyId, storeId });
const channelsKey = (storeId, surveyId) => feedbackKeys.list({ kind: 'survey-channels', storeId, id: surveyId });

export function useSurveyTarget(storeId, surveyId, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: targetKey(storeId, surveyId),
    queryFn: ({ signal }) => api.fetchSurveyTarget(client, storeId, surveyId, signal),
    enabled,
    retry: false,
  });
}

/** Saving the target moves the survey's settings version, so the survey is refreshed too. */
export function useSaveSurveyTarget(storeId, surveyId) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: targetKey(storeId, surveyId) });
    queryClient.invalidateQueries({ queryKey: feedbackKeys.detail({ kind: 'survey', id: surveyId, storeId }) });
  };
  return useMutation({
    mutationFn: (body) => api.putSurveyTarget(client, storeId, surveyId, body),
    onSuccess: (saved) => {
      queryClient.setQueryData(targetKey(storeId, surveyId), saved);
      queryClient.invalidateQueries({ queryKey: feedbackKeys.detail({ kind: 'survey', id: surveyId, storeId }) });
    },
    onError: (error) => {
      if (error?.kind === 'conflict' || error?.kind === 'not-found') refresh();
    },
  });
}

export function useSurveyChannels(storeId, surveyId, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: channelsKey(storeId, surveyId),
    queryFn: ({ signal }) => api.listSurveyChannels(client, storeId, surveyId, signal),
    enabled,
    retry: false,
  });
}

export function useCreateSurveyChannel(storeId, surveyId) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.createSurveyChannel(client, storeId, surveyId, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: channelsKey(storeId, surveyId) }),
  });
}

export function useUpdateSurveyChannel(storeId, surveyId) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: channelsKey(storeId, surveyId) });
  return useMutation({
    mutationFn: ({ channelId, body }) => api.updateSurveyChannel(client, storeId, surveyId, channelId, body),
    onSuccess: refresh,
    onError: (error) => {
      if (error?.kind === 'conflict' || error?.kind === 'not-found') refresh();
    },
  });
}

const rewardKey = (storeId, surveyId) => feedbackKeys.detail({ kind: 'survey-reward', id: surveyId, storeId });

export function useSurveyReward(storeId, surveyId, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: rewardKey(storeId, surveyId),
    queryFn: ({ signal }) => api.fetchSurveyReward(client, storeId, surveyId, signal),
    enabled,
    retry: false,
  });
}

/** The promotions assigned to the store for survey rewards (the picker of the reward card). */
export function useAssignedRewardPromotions(storeId, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: feedbackKeys.list({ kind: 'survey-reward-promotions', storeId }),
    queryFn: ({ signal }) => api.fetchAssignedRewardPromotions(client, storeId, signal),
    enabled,
    retry: false,
  });
}

/** Saving the reward moves the survey's settings version, so the survey is refreshed too. */
export function useSaveSurveyReward(storeId, surveyId) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const refreshSurvey = () => queryClient.invalidateQueries({ queryKey: feedbackKeys.detail({ kind: 'survey', id: surveyId, storeId }) });
  return useMutation({
    mutationFn: (body) => api.putSurveyReward(client, storeId, surveyId, body),
    onSuccess: (saved) => {
      queryClient.setQueryData(rewardKey(storeId, surveyId), saved);
      refreshSurvey();
    },
    onError: (error) => {
      if (error?.kind === 'conflict' || error?.kind === 'not-found') {
        queryClient.invalidateQueries({ queryKey: rewardKey(storeId, surveyId) });
        refreshSurvey();
      }
    },
  });
}

/** Benchmarks of one key (TASK-029, backend E16-T19). Reads only; a 400 (bad range, blank key) is not retried. */
export function useBenchmarks(storeId, params, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: feedbackKeys.detail({ kind: 'benchmarks', id: params.benchmarkKey, storeId, from: params.from, to: params.to }),
    queryFn: ({ signal }) => api.fetchBenchmarks(client, storeId, params, signal),
    enabled: enabled && Boolean(params.benchmarkKey),
    placeholderData: keepPreviousData,
    retry: false,
  });
}

const followUpsKey = (storeId, surveyId) => feedbackKeys.list({ kind: 'survey-follow-ups', storeId, id: surveyId });

export function useFollowUps(storeId, surveyId, params) {
  const client = useApiClient();
  return useQuery({
    queryKey: [...followUpsKey(storeId, surveyId), params],
    queryFn: ({ signal }) => api.listFollowUps(client, storeId, surveyId, params, signal),
    placeholderData: keepPreviousData,
    retry: false,
  });
}

/** A follow-up write changes one item; after a 404 or 409 the item is stale, so the queue is read again too. */
function useFollowUpWrite(storeId, surveyId, fn) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: followUpsKey(storeId, surveyId) });
  return useMutation({
    mutationFn: (args) => fn(client, args),
    onSuccess: refresh,
    onError: (error) => {
      if (error?.kind === 'conflict' || error?.kind === 'not-found') refresh();
    },
  });
}

export const useChangeFollowUpStatus = (storeId, surveyId) =>
  useFollowUpWrite(storeId, surveyId, (client, { id, ...body }) => api.changeFollowUpStatus(client, storeId, surveyId, id, body));
export const useAssignFollowUp = (storeId, surveyId) =>
  useFollowUpWrite(storeId, surveyId, (client, { id, ...body }) => api.assignFollowUp(client, storeId, surveyId, id, body));
export const useReplyToFollowUp = (storeId, surveyId) =>
  useFollowUpWrite(storeId, surveyId, (client, { id, ...body }) => api.replyToFollowUp(client, storeId, surveyId, id, body));

/**
 * Reads the respondent's contact. A mutation, not a query: each read is audited, so nothing is cached or read again on a
 * window focus, and the answer lives only in the dialog that asked (RULES §9, masked personal data).
 */
export function useRevealFollowUpContact(storeId, surveyId) {
  const client = useApiClient();
  return useMutation({ mutationFn: (followUpId) => api.revealFollowUpContact(client, storeId, surveyId, followUpId), gcTime: 0 });
}

const sharesKey = (storeId, surveyId) => feedbackKeys.list({ kind: 'survey-shares', storeId, id: surveyId });

export function useSurveyShares(storeId, surveyId) {
  const client = useApiClient();
  return useQuery({
    queryKey: sharesKey(storeId, surveyId),
    queryFn: ({ signal }) => api.listSurveyShares(client, storeId, surveyId, signal),
    retry: false,
  });
}

/** Creating or revoking a link changes the list; a stale answer (404, 409) reads it again too. */
function useShareWrite(storeId, surveyId, fn) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: sharesKey(storeId, surveyId) });
  return useMutation({
    mutationFn: (arg) => fn(client, arg),
    onSuccess: refresh,
    onError: (error) => {
      if (error?.kind === 'conflict' || error?.kind === 'not-found') refresh();
    },
  });
}

export const useCreateSurveyShare = (storeId, surveyId) => useShareWrite(storeId, surveyId, (client, body) => api.createSurveyShare(client, storeId, surveyId, body));
export const useRevokeSurveyShare = (storeId, surveyId) => useShareWrite(storeId, surveyId, (client, shareId) => api.revokeSurveyShare(client, storeId, surveyId, shareId));

const grantsKey = (storeId, surveyId, shareId) => feedbackKeys.list({ kind: 'survey-share-grants', storeId, id: surveyId, shareId });

export function useShareGrants(storeId, surveyId, shareId) {
  const client = useApiClient();
  return useQuery({
    queryKey: grantsKey(storeId, surveyId, shareId),
    queryFn: ({ signal }) => api.listShareGrants(client, storeId, surveyId, shareId, signal),
    retry: false,
  });
}

export function useGrantShareByEmail(storeId, surveyId, shareId) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (email) => api.grantShareByEmail(client, storeId, surveyId, shareId, email),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: grantsKey(storeId, surveyId, shareId) }),
  });
}

export function useRevokeShareGrant(storeId, surveyId, shareId) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId) => api.revokeShareGrant(client, storeId, surveyId, shareId, userId),
    onSettled: () => queryClient.invalidateQueries({ queryKey: grantsKey(storeId, surveyId, shareId) }),
  });
}

export function useSurveyResponses(storeId, surveyId, params) {
  const client = useApiClient();
  return useQuery({
    queryKey: feedbackKeys.list({ kind: 'survey-responses', storeId, id: surveyId, ...params }),
    queryFn: ({ signal }) => api.listSurveyResponses(client, storeId, surveyId, params, signal),
    placeholderData: keepPreviousData,
    retry: false,
  });
}

/** Opening a response is audited, so it is a mutation (never cached, never re-read on focus) and lives only in its dialog. */
export function useOpenSurveyResponse(storeId, surveyId) {
  const client = useApiClient();
  return useMutation({ mutationFn: (responseId) => api.fetchSurveyResponse(client, storeId, surveyId, responseId), gcTime: 0 });
}

export function useSetAnswerFeatured(storeId, surveyId) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ responseId, questionKey, featured }) => api.setAnswerFeatured(client, storeId, surveyId, responseId, questionKey, featured),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: feedbackKeys.lists() }),
  });
}

const rulesKey = (storeId, surveyId) => feedbackKeys.detail({ kind: 'survey-follow-up-rules', id: surveyId, storeId });

export function useFollowUpRules(storeId, surveyId) {
  const client = useApiClient();
  return useQuery({
    queryKey: rulesKey(storeId, surveyId),
    queryFn: ({ signal }) => api.fetchFollowUpRules(client, storeId, surveyId, signal),
    retry: false,
  });
}

/** Saving the rules moves the survey's settings version, so the survey is refreshed too. */
export function useSaveFollowUpRules(storeId, surveyId) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: rulesKey(storeId, surveyId) });
    queryClient.invalidateQueries({ queryKey: feedbackKeys.detail({ kind: 'survey', id: surveyId, storeId }) });
  };
  return useMutation({
    mutationFn: (body) => api.putFollowUpRules(client, storeId, surveyId, body),
    onSuccess: (saved) => {
      queryClient.setQueryData(rulesKey(storeId, surveyId), saved);
      queryClient.invalidateQueries({ queryKey: feedbackKeys.detail({ kind: 'survey', id: surveyId, storeId }) });
    },
    onError: (error) => {
      if (error?.kind === 'conflict' || error?.kind === 'not-found') refresh();
    },
  });
}

/** The featured text answers of a survey (all versions, newest first). Refreshed when an answer is featured or removed. */
export function useFeaturedAnswers(storeId, surveyId) {
  const client = useApiClient();
  return useQuery({
    queryKey: feedbackKeys.list({ kind: 'survey-featured', storeId, id: surveyId }),
    queryFn: ({ signal }) => api.listFeaturedAnswers(client, storeId, surveyId, signal),
    retry: false,
  });
}

const refreshSurvey = (queryClient, storeId, surveyId) => {
  queryClient.invalidateQueries({ queryKey: feedbackKeys.detail({ kind: 'survey', id: surveyId, storeId }) });
  queryClient.invalidateQueries({ queryKey: feedbackKeys.lists() });
};

/** Templates a store can start from (store scope only). 404 = the engine is off. */
export function useStoreSurveyTemplates(storeId, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: feedbackKeys.list({ kind: 'store-survey-templates', storeId }),
    queryFn: ({ signal }) => api.listStoreSurveyTemplates(client, storeId, signal),
    enabled,
    retry: false,
  });
}

/** Creates a draft survey from scratch. Not replay-safe: the form locks after an unknown outcome. */
export function useCreateSurvey(storeId) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.createSurvey(client, storeId, body),
    onSuccess: (survey) => {
      queryClient.setQueryData(feedbackKeys.detail({ kind: 'survey', id: survey.id, storeId }), survey);
      queryClient.invalidateQueries({ queryKey: feedbackKeys.lists() });
    },
  });
}

/** Copies a template into a draft survey. Not replay-safe. */
export function useCopySurveyTemplate(storeId) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.copySurveyTemplate(client, storeId, body),
    onSuccess: ({ survey }) => {
      queryClient.setQueryData(feedbackKeys.detail({ kind: 'survey', id: survey.id, storeId }), survey);
      queryClient.invalidateQueries({ queryKey: feedbackKeys.lists() });
    },
  });
}

/** Saves settings. A 404, 409 (stale or closed) or 400 refreshes the survey: the screen is out of date. */
export function useUpdateSurvey(storeId, surveyId) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.updateSurvey(client, storeId, surveyId, body),
    onSuccess: (saved) => {
      queryClient.setQueryData(feedbackKeys.detail({ kind: 'survey', id: surveyId, storeId }), saved);
      queryClient.invalidateQueries({ queryKey: feedbackKeys.lists() });
    },
    onError: (error) => {
      if (error?.kind === 'conflict' || error?.kind === 'not-found' || isUnknownOutcome(error)) refreshSurvey(queryClient, storeId, surveyId);
    },
  });
}

/** Publishes the next version. The survey comes back inside the answer; a 404 or 409 refreshes it. */
export function usePublishSurveyVersion(storeId, surveyId) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.publishSurveyVersion(client, storeId, surveyId, body),
    onSuccess: (published) => {
      queryClient.setQueryData(feedbackKeys.detail({ kind: 'survey', id: surveyId, storeId }), published.survey);
      queryClient.invalidateQueries({ queryKey: feedbackKeys.lists() });
    },
    onError: (error) => {
      if (error?.kind === 'conflict' || error?.kind === 'not-found' || isUnknownOutcome(error)) refreshSurvey(queryClient, storeId, surveyId);
    },
  });
}
