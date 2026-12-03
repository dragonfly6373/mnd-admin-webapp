import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { createQueryKeys } from '@common/query/query-keys.js';
import { useCurrentStore } from '@features/storeconfig';
import * as api from '../api/localmarket-api.js';

export const localmarketKeys = createQueryKeys('localmarket');

const MANAGE = 'localmarket.manage';

/** One page of the platform review queue; keeps the previous page on screen while the next one loads. */
export function useStallQueue(params) {
  const client = useApiClient();
  return useQuery({
    queryKey: localmarketKeys.list({ kind: 'stall-queue', ...params }),
    queryFn: ({ signal }) => api.listStallQueue(client, params, signal),
    placeholderData: keepPreviousData,
  });
}

/**
 * A review moves a stall from one status list to another, and approval also changes that store's profile, so each
 * review refreshes the whole feature. A 404 or 409 refreshes too: the screen is known to be out of date.
 */
function useReviewMutation(mutationFn) {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: localmarketKeys.all });
  return useMutation({
    mutationFn,
    onSuccess: refresh,
    onError: (error) => {
      if (error?.kind === 'conflict' || error?.kind === 'not-found') refresh();
    },
  });
}

export function useApproveStall() {
  const client = useApiClient();
  return useReviewMutation(({ stallId, ...body }) => api.approveStall(client, stallId, body));
}

/** `action`: 'reject' | 'suspend' (with a reason) | 'reinstate'. */
export function useReviewStall() {
  const client = useApiClient();
  return useReviewMutation(({ stallId, action, reason }) =>
    action === 'reinstate' ? api.reinstateStall(client, stallId) : api.reviewStallWithReason(client, stallId, action, reason),
  );
}

/** The current store's stall. A 404 means the store is not a stall (or the module is off): never retried. */
export function useStallProfile(storeId, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: localmarketKeys.detail({ kind: 'stall-profile', storeId }),
    queryFn: ({ signal }) => api.fetchStallProfile(client, storeId, signal),
    enabled,
  });
}

export function useUpdateStallProfile(storeId) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (changes) => api.updateStallProfile(client, storeId, changes),
    onSuccess: (saved) => {
      queryClient.setQueryData(localmarketKeys.detail({ kind: 'stall-profile', storeId }), saved);
      queryClient.invalidateQueries({ queryKey: localmarketKeys.lists() });
    },
    onError: (error) => {
      if (error?.kind === 'not-found') queryClient.invalidateQueries({ queryKey: localmarketKeys.detail({ kind: 'stall-profile', storeId }) });
    },
  });
}

/** Whether the current store's grants allow editing its stall (a rendering hint; the backend decides). */
export function useCanManageStall() {
  const { permissions } = useCurrentStore();
  return permissions.includes(MANAGE);
}

/** One page of platform clusters. */
export function useClusters(params) {
  const client = useApiClient();
  return useQuery({
    queryKey: localmarketKeys.list({ kind: 'clusters', ...params }),
    queryFn: ({ signal }) => api.listClusters(client, params, signal),
    placeholderData: keepPreviousData,
    retry: false,
  });
}

export function useCluster(clusterId) {
  const client = useApiClient();
  return useQuery({
    queryKey: localmarketKeys.detail({ kind: 'cluster', id: clusterId }),
    queryFn: ({ signal }) => api.fetchCluster(client, clusterId, signal),
    enabled: Boolean(clusterId),
    retry: false,
  });
}

export function useCreateCluster() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.createCluster(client, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: localmarketKeys.all }),
  });
}

/** A saved cluster replaces its cached detail and refreshes the lists; a 404 refreshes too. */
export function useUpdateCluster(clusterId) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.updateCluster(client, clusterId, body),
    onSuccess: (saved) => {
      queryClient.setQueryData(localmarketKeys.detail({ kind: 'cluster', id: clusterId }), saved);
      queryClient.invalidateQueries({ queryKey: localmarketKeys.lists() });
    },
    onError: (error) => {
      if (error?.kind === 'not-found') queryClient.invalidateQueries({ queryKey: localmarketKeys.all });
    },
  });
}

/** The stall's operating days in a date range (default: today and 30 days ahead). */
export function useOperatingDays(storeId, range, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: localmarketKeys.list({ kind: 'operating-days', storeId, ...range }),
    queryFn: ({ signal }) => api.listOperatingDays(client, storeId, range, signal),
    retry: false,
    enabled,
  });
}

function useOperatingDayWrite(storeId, mutationFn) {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: localmarketKeys.lists() });
  return useMutation({ mutationFn, onSuccess: refresh, onError: (error) => { if (error?.kind === 'conflict' || error?.kind === 'not-found') refresh(); } });
}

export function usePutOperatingDay(storeId) {
  const client = useApiClient();
  return useOperatingDayWrite(storeId, ({ date, ...body }) => api.putOperatingDay(client, storeId, date, body));
}

export function useDeleteOperatingDay(storeId) {
  const client = useApiClient();
  return useOperatingDayWrite(storeId, (date) => api.deleteOperatingDay(client, storeId, date));
}

/** The stall's fee balance and one ledger page. */
export function useStallFees(storeId, params, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: localmarketKeys.list({ kind: 'stall-fees', storeId, ...params }),
    queryFn: ({ signal }) => api.fetchStallFees(client, storeId, params, signal),
    placeholderData: keepPreviousData,
    retry: false,
    enabled,
  });
}

/** Platform fee actions on one stall; none changes a platform list, so only the stall's own fee reads refresh. */
function useFeeWrite(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn, onSuccess: () => queryClient.invalidateQueries({ queryKey: localmarketKeys.lists() }) });
}

export function useTopUpStallFee() {
  const client = useApiClient();
  return useFeeWrite(({ stallId, ...body }) => api.topUpStallFee(client, stallId, body));
}

export function useAdjustStallFee() {
  const client = useApiClient();
  return useFeeWrite(({ stallId, ...body }) => api.adjustStallFee(client, stallId, body));
}

export function useSetStallDailyFee() {
  const client = useApiClient();
  return useFeeWrite(({ stallId, dailyFeeOverride }) => api.setStallDailyFee(client, stallId, dailyFeeOverride));
}

/** The cluster's default daily fee. The cluster record carries it, so its detail and the lists refresh (also after a 404). */
export function useSetClusterDefaultFee(clusterId) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: localmarketKeys.all });
  return useMutation({
    mutationFn: (defaultDailyFee) => api.setClusterDefaultFee(client, clusterId, defaultDailyFee),
    onSuccess: refresh,
    onError: (error) => {
      if (error?.kind === 'not-found') refresh();
    },
  });
}

/** The store stall's photos, in every status. A 404 means no stall or the module is off. */
export function useStallPhotos(storeId, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: localmarketKeys.list({ kind: 'stall-photos', storeId }),
    queryFn: ({ signal }) => api.listStallPhotos(client, storeId, signal),
    retry: false,
    enabled,
  });
}

/** Upload, delete and reorder answer or imply the whole list: refresh it (also after a 404 or 409, when the screen is stale). */
function usePhotoWrite(storeId, mutationFn) {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: localmarketKeys.list({ kind: 'stall-photos', storeId }) });
  return useMutation({
    mutationFn,
    onSuccess: refresh,
    onError: (error) => {
      if (error?.kind === 'conflict' || error?.kind === 'not-found' || error?.kind === 'validation') refresh();
    },
  });
}

export function useUploadStallPhoto(storeId) {
  const client = useApiClient();
  return usePhotoWrite(storeId, (input) => api.uploadStallPhoto(client, storeId, input));
}

export function useDeleteStallPhoto(storeId) {
  const client = useApiClient();
  return usePhotoWrite(storeId, (photoId) => api.deleteStallPhoto(client, storeId, photoId));
}

export function useReorderStallPhotos(storeId) {
  const client = useApiClient();
  return usePhotoWrite(storeId, (photoIds) => api.reorderStallPhotos(client, storeId, photoIds));
}

/** One page of the platform photo review queue. */
export function usePhotoReviews(params) {
  const client = useApiClient();
  return useQuery({
    queryKey: localmarketKeys.list({ kind: 'photo-reviews', ...params }),
    queryFn: ({ signal }) => api.listPhotoReviews(client, params, signal),
    placeholderData: keepPreviousData,
    retry: false,
  });
}

export function useReviewStallPhoto() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: localmarketKeys.lists() });
  return useMutation({
    mutationFn: ({ photoId, action, reason }) => api.reviewStallPhoto(client, photoId, action, reason),
    onSuccess: refresh,
    onError: (error) => {
      if (error?.kind === 'conflict' || error?.kind === 'not-found') refresh();
    },
  });
}

/** One page of intent rules, highest priority first. */
export function useIntentRules(params) {
  const client = useApiClient();
  return useQuery({
    queryKey: localmarketKeys.list({ kind: 'intent-rules', ...params }),
    queryFn: ({ signal }) => api.listIntentRules(client, params, signal),
    placeholderData: keepPreviousData,
    retry: false,
  });
}

/** Every intent write changes the list order or contents: refresh the lists, also after a 404 or 409 (the screen is stale). */
function useIntentWrite(mutationFn) {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: localmarketKeys.lists() });
  return useMutation({
    mutationFn,
    onSuccess: refresh,
    onError: (error) => {
      if (error?.kind === 'conflict' || error?.kind === 'not-found') refresh();
    },
  });
}

export function useCreateIntentRule() {
  const client = useApiClient();
  return useIntentWrite((body) => api.createIntentRule(client, body));
}

export function useUpdateIntentRule() {
  const client = useApiClient();
  return useIntentWrite(({ id, body }) => api.updateIntentRule(client, id, body));
}

export function useDeleteIntentRule() {
  const client = useApiClient();
  return useIntentWrite((id) => api.deleteIntentRule(client, id));
}
