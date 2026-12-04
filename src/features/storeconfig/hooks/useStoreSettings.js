import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { StepUpAction, useStepUp } from '@features/iam';
import * as api from '../api/store-api.js';
import { listStoreRoles } from '../api/team-api.js';

const { storeconfigKeys } = api;
const REGIONS_STALE_MS = 5 * 60_000;
const LOCATION_STALE_MS = 5 * 60_000;

export function useStoreSettings(storeId) {
  const client = useApiClient();
  return useQuery({
    queryKey: storeconfigKeys.settings(storeId),
    queryFn: ({ signal }) => api.fetchStoreSettings(client, storeId, { signal }),
  });
}

export function useRegions() {
  const client = useApiClient();
  return useQuery({
    queryKey: storeconfigKeys.regions(),
    queryFn: ({ signal }) => api.listRegions(client, { signal }),
    staleTime: REGIONS_STALE_MS,
  });
}

export function useSalesChannels(storeId) {
  const client = useApiClient();
  return useQuery({
    queryKey: storeconfigKeys.channels(storeId),
    queryFn: ({ signal }) => api.listSalesChannels(client, storeId, { signal }),
  });
}

/**
 * Display names for stock-location IDs: Map id -> label. Reading a location needs `inventory.read`; without it,
 * or until it loads, the label is the ID. Only asked for when `enabled` (the caller holds the permission).
 */
export function useStockLocationNames(storeId, locationIds, { enabled = true } = {}) {
  const client = useApiClient();
  return useQueries({
    queries: locationIds.map((id) => ({
      queryKey: storeconfigKeys.stockLocation(storeId, id),
      queryFn: ({ signal }) => api.fetchStockLocation(client, storeId, id, { signal }),
      staleTime: LOCATION_STALE_MS,
      retry: false,
      enabled,
    })),
    combine: (results) => new Map(results.map((result, index) => [locationIds[index], result.data?.name || locationIds[index]])),
  });
}

/**
 * The first page of stock locations (needs `inventory.read`; only asked for when `enabled`). With `providerId`, only
 * the locations that provider can fulfill from.
 */
export function useStockLocationList(storeId, { enabled = true, providerId } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: storeconfigKeys.stockLocations(storeId, providerId),
    queryFn: ({ signal }) => api.listStockLocations(client, storeId, { providerId, signal }),
    staleTime: LOCATION_STALE_MS,
    enabled,
  });
}

/** Every write needs a STORE_SETTINGS_CHANGE proof bound to the store it is made in (ADR-029, backend E03-T08). */
export function useGuardedWrite(storeId, write, onSuccess, options = {}) {
  const client = useApiClient();
  const { withStepUp } = useStepUp();
  return useMutation({
    mutationFn: (variables) =>
      withStepUp((headers) => write(client, variables, { headers }), { action: StepUpAction.STORE_SETTINGS_CHANGE, targetRef: storeId }),
    onSuccess,
    ...options,
  });
}

/** PATCH the settings; the response is the new settings. The header's store summary may change with them. */
export function useUpdateStoreSettings(storeId) {
  const queryClient = useQueryClient();
  return useGuardedWrite(
    storeId,
    (client, body, options) => api.updateStoreSettings(client, storeId, body, options),
    (settings) => {
      queryClient.setQueryData(storeconfigKeys.settings(storeId), settings);
      queryClient.invalidateQueries({ queryKey: storeconfigKeys.summary(storeId) });
    },
  );
}

/** Channels are shared, so a write refreshes every store's channel list. */
function useChannelWrite(storeId, write) {
  const queryClient = useQueryClient();
  return useGuardedWrite(storeId, write, () => queryClient.invalidateQueries({ queryKey: storeconfigKeys.channels() }));
}

export function useCreateSalesChannel(storeId) {
  return useChannelWrite(storeId, (client, body, options) => api.createSalesChannel(client, storeId, body, options));
}

export function useUpdateSalesChannel(storeId) {
  return useChannelWrite(storeId, (client, { channelId, body }, options) => api.updateSalesChannel(client, storeId, channelId, body, options));
}

/** Link a channel to a region, or clear the link with a blank `regionId` (TASK-052). */
export function useSetChannelRegion(storeId) {
  return useChannelWrite(storeId, (client, { channelId, regionId }, options) => api.setSalesChannelRegion(client, storeId, channelId, regionId, options));
}

/** The store's seller rating summary (TASK-050); a failure is shown inside its own card only. */
export function useRatingSummary(storeId) {
  const client = useApiClient();
  return useQuery({
    queryKey: ['storeconfig', 'rating-summary', storeId],
    queryFn: ({ signal }) => api.fetchRatingSummary(client, storeId, { signal }),
  });
}

/** The store's roles with their permission codes (TASK-047 slice 1): `store.roles.manage` or `store.roles.grant`. */
export function useStoreRoles(storeId) {
  const client = useApiClient();
  return useQuery({
    queryKey: ['storeconfig', 'roles', storeId],
    queryFn: ({ signal }) => listStoreRoles(client, storeId, signal),
    enabled: Boolean(storeId),
  });
}
