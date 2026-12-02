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
