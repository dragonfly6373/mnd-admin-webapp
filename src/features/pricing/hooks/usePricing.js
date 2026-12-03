import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { ErrorKind, isApiRequestError } from '@common/api/api-error.js';
import { createQueryKeys } from '@common/query/query-keys.js';
import * as api from '../api/pricing-api.js';

/** Lists: `list({ kind, storeId, …params })`; details: `detail({ kind, id, storeId })` (RULES §9 shared-resource keys). */
export const pricingKeys = createQueryKeys('pricing');

export function usePriceLists(storeId, params, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: pricingKeys.list({ kind: 'price-lists', storeId, ...params }),
    queryFn: ({ signal }) => api.listPriceLists(client, storeId, params, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function usePriceList(storeId, priceListId, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: pricingKeys.detail({ kind: 'price-list', id: priceListId, storeId }),
    queryFn: ({ signal }) => api.fetchPriceList(client, storeId, priceListId, signal),
    enabled: enabled && Boolean(priceListId),
  });
}

/**
 * A write refreshes every pricing query (RULES §9: a change affecting the whole feature; lists, details and the
 * campaign a promotion joins all show it). After a 404 or 409 the screen is known to be stale, so it does the same.
 */
function usePricingWrite(mutationFn) {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: pricingKeys.all });
  return useMutation({
    mutationFn,
    onSuccess: refresh,
    onError: (error) => {
      if (isApiRequestError(error) && (error.kind === ErrorKind.NOT_FOUND || error.kind === ErrorKind.CONFLICT)) refresh();
    },
  });
}

export function useCreatePriceList(storeId) {
  const client = useApiClient();
  return usePricingWrite((body) => api.createPriceList(client, storeId, body));
}

export function useUpdatePriceList(storeId, priceListId) {
  const client = useApiClient();
  return usePricingWrite((body) => api.updatePriceList(client, storeId, priceListId, body));
}

export function useReplacePriceListPrices(storeId, priceListId) {
  const client = useApiClient();
  return usePricingWrite((body) => api.replacePriceListPrices(client, storeId, priceListId, body));
}

export function usePromotions(storeId, params, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: pricingKeys.list({ kind: 'promotions', storeId, ...params }),
    queryFn: ({ signal }) => api.listPromotions(client, storeId, params, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function usePromotion(storeId, promotionId, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: pricingKeys.detail({ kind: 'promotion', id: promotionId, storeId }),
    queryFn: ({ signal }) => api.fetchPromotion(client, storeId, promotionId, signal),
    enabled: enabled && Boolean(promotionId),
  });
}

export function useCreatePromotion(storeId) {
  const client = useApiClient();
  return usePricingWrite((body) => api.createPromotion(client, storeId, body));
}

export function useUpdatePromotion(storeId, promotionId) {
  const client = useApiClient();
  return usePricingWrite((body) => api.updatePromotion(client, storeId, promotionId, body));
}

export function useCampaigns(storeId, params, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: pricingKeys.list({ kind: 'campaigns', storeId, ...params }),
    queryFn: ({ signal }) => api.listCampaigns(client, storeId, params, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useCampaign(storeId, campaignId, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: pricingKeys.detail({ kind: 'campaign', id: campaignId, storeId }),
    queryFn: ({ signal }) => api.fetchCampaign(client, storeId, campaignId, signal),
    enabled: enabled && Boolean(campaignId),
  });
}

export function useCreateCampaign(storeId) {
  const client = useApiClient();
  return usePricingWrite((body) => api.createCampaign(client, storeId, body));
}

export function useUpdateCampaign(storeId, campaignId) {
  const client = useApiClient();
  return usePricingWrite((body) => api.updateCampaign(client, storeId, campaignId, body));
}

export function usePutCampaignBudget(storeId, campaignId) {
  const client = useApiClient();
  return usePricingWrite((body) => api.putCampaignBudget(client, storeId, campaignId, body));
}

const rewardKey = (storeId) => pricingKeys.list({ kind: 'survey-rewards', storeId });

/** Promotions a platform admin assigned to one store for survey rewards (TASK-029, backend E05-T08). */
export function useSurveyRewardAssignments(storeId) {
  const client = useApiClient();
  return useQuery({
    queryKey: rewardKey(storeId),
    queryFn: ({ signal }) => api.listSurveyRewardPromotions(client, storeId, signal),
    enabled: Boolean(storeId),
    retry: false,
  });
}

function useRewardWrite(storeId, mutationFn) {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: rewardKey(storeId) });
  return useMutation({
    mutationFn,
    onSuccess: refresh,
    onError: (error) => {
      if (isApiRequestError(error) && error.kind === ErrorKind.NOT_FOUND) refresh();
    },
  });
}

export function useAssignSurveyReward(storeId) {
  const client = useApiClient();
  return useRewardWrite(storeId, (promotionId) => api.assignSurveyRewardPromotion(client, storeId, promotionId));
}

export function useUnassignSurveyReward(storeId) {
  const client = useApiClient();
  return useRewardWrite(storeId, (promotionId) => api.unassignSurveyRewardPromotion(client, storeId, promotionId));
}

export function useSlotMarkdownRules(storeId, params, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: pricingKeys.list({ kind: 'slot-markdown-rules', storeId, ...params }),
    queryFn: ({ signal }) => api.listSlotMarkdownRules(client, storeId, params, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useSlotMarkdownRule(storeId, ruleId, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: pricingKeys.detail({ kind: 'slot-markdown-rule', id: ruleId, storeId }),
    queryFn: ({ signal }) => api.fetchSlotMarkdownRule(client, storeId, ruleId, signal),
    enabled: enabled && Boolean(ruleId),
  });
}

export function useCreateSlotMarkdownRule(storeId) {
  const client = useApiClient();
  return usePricingWrite((body) => api.createSlotMarkdownRule(client, storeId, body));
}

export function useUpdateSlotMarkdownRule(storeId, ruleId) {
  const client = useApiClient();
  return usePricingWrite((body) => api.updateSlotMarkdownRule(client, storeId, ruleId, body));
}

export function useDeleteSlotMarkdownRule(storeId) {
  const client = useApiClient();
  return usePricingWrite((ruleId) => api.deleteSlotMarkdownRule(client, storeId, ruleId));
}

/** A preview reads nothing stored and writes nothing: a mutation, so it runs only when asked. */
export function usePreviewSlotPrice(storeId) {
  const client = useApiClient();
  return useMutation({ mutationFn: (body) => api.previewSlotPrice(client, storeId, body) });
}

export function useSlotPriceOverrides(storeId, params, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: pricingKeys.list({ kind: 'slot-price-overrides', storeId, ...params }),
    queryFn: ({ signal }) => api.listSlotPriceOverrides(client, storeId, params, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useSlotPriceOverride(storeId, overrideId, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: pricingKeys.detail({ kind: 'slot-price-override', id: overrideId, storeId }),
    queryFn: ({ signal }) => api.fetchSlotPriceOverride(client, storeId, overrideId, signal),
    enabled: enabled && Boolean(overrideId),
  });
}

export function useCreateSlotPriceOverride(storeId) {
  const client = useApiClient();
  return usePricingWrite((body) => api.createSlotPriceOverride(client, storeId, body));
}

export function useUpdateSlotPriceOverride(storeId, overrideId) {
  const client = useApiClient();
  return usePricingWrite((body) => api.updateSlotPriceOverride(client, storeId, overrideId, body));
}

export function useDeleteSlotPriceOverride(storeId) {
  const client = useApiClient();
  return usePricingWrite((overrideId) => api.deleteSlotPriceOverride(client, storeId, overrideId));
}
