import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { createQueryKeys } from '@common/query/query-keys.js';
import { storeconfigKeys } from '@features/storeconfig';
import * as api from '../api/inventory-api.js';

/**
 * Inventory keys (catalog feature, which includes inventory). Lists: `list({ kind, storeId, …params })`; details:
 * `detail({ kind, id, storeId })`. Quantities move together (item detail, levels, history, reservations), so stock
 * writes refresh `inventoryKeys.all`.
 */
export const inventoryKeys = createQueryKeys('inventory');

const LOCATION_STALE_MS = 60_000;

export function useInventoryItems(storeId, params, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: inventoryKeys.list({ kind: 'items', storeId, ...params }),
    queryFn: ({ signal }) => api.listInventoryItems(client, storeId, params, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useInventoryItem(storeId, itemId) {
  const client = useApiClient();
  return useQuery({
    queryKey: inventoryKeys.detail({ kind: 'item', id: itemId, storeId }),
    queryFn: ({ signal }) => api.fetchInventoryItem(client, storeId, itemId, signal),
    enabled: Boolean(itemId),
  });
}

/** A variant's current inventory-item links (backend E04-T10). Every inventory write refreshes them (`inventoryKeys.all`). */
export const requirementsKey = (storeId, variantId) => inventoryKeys.detail({ kind: 'requirements', id: variantId, storeId });

export function useVariantRequirements(storeId, productId, variantId) {
  const client = useApiClient();
  return useQuery({
    queryKey: requirementsKey(storeId, variantId),
    queryFn: ({ signal }) => api.fetchVariantRequirements(client, storeId, productId, variantId, signal),
  });
}

/** `query`: extra query options, e.g. `pollEvery(POLL_STOCK_MS)` (the Warehouse stock screen, TASK-056). */
export function useInventoryLevels(storeId, params, { enabled = true, query = {} } = {}) {
  const client = useApiClient();
  return useQuery({
    ...query,
    queryKey: inventoryKeys.list({ kind: 'levels', storeId, ...params }),
    queryFn: ({ signal }) => api.listInventoryLevels(client, storeId, params, signal),
    placeholderData: keepPreviousData,
    enabled: enabled && Boolean(params.locationId || params.inventoryItemId),
  });
}

export function useAdjustments(storeId, itemId, locationId, params) {
  const client = useApiClient();
  return useQuery({
    queryKey: inventoryKeys.list({ kind: 'adjustments', storeId, itemId, locationId, ...params }),
    queryFn: ({ signal }) => api.listAdjustments(client, storeId, itemId, locationId, params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useReservations(storeId, params) {
  const client = useApiClient();
  return useQuery({
    queryKey: inventoryKeys.list({ kind: 'reservations', storeId, ...params }),
    queryFn: ({ signal }) => api.listReservations(client, storeId, params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useStockLocations(storeId, params, { enabled = true, picker = false } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: inventoryKeys.list({ kind: 'locations', storeId, ...params }),
    queryFn: ({ signal }) => api.listStockLocations(client, storeId, params, signal),
    placeholderData: keepPreviousData,
    staleTime: picker ? LOCATION_STALE_MS : 0,
    enabled,
  });
}

/** Options for location pickers: the first 100 locations by name. */
export function useLocationChoices(storeId, { enabled = true } = {}) {
  return useStockLocations(storeId, { page: 0, limit: api.MAX_LOCATION_CHOICES }, { enabled, picker: true });
}

/** A write that refreshes `keys` on success, and after a 404/409 (the screen is stale). */
function useInventoryMutation(mutationFn, keys = () => [inventoryKeys.all]) {
  const queryClient = useQueryClient();
  const refresh = (variables) => Promise.all(keys(variables).map((queryKey) => queryClient.invalidateQueries({ queryKey })));
  return useMutation({
    mutationFn,
    onSuccess: (_result, variables) => refresh(variables),
    onError: (error, variables) => {
      if (error?.kind === 'conflict' || error?.kind === 'not-found') refresh(variables);
    },
  });
}

export function useSaveInventoryItem(storeId) {
  const client = useApiClient();
  return useInventoryMutation(({ itemId, body }) => (itemId ? api.updateInventoryItem(client, storeId, itemId, body) : api.createInventoryItem(client, storeId, body)));
}

export function useDeleteInventoryItem(storeId) {
  const client = useApiClient();
  return useInventoryMutation(({ itemId }) => api.deleteInventoryItem(client, storeId, itemId));
}

export function useCreateLevel(storeId) {
  const client = useApiClient();
  return useInventoryMutation(({ itemId, body }) => api.createInventoryLevel(client, storeId, itemId, body));
}

export function useUpdateIncoming(storeId) {
  const client = useApiClient();
  return useInventoryMutation(({ itemId, locationId, body }) => api.updateInventoryLevel(client, storeId, itemId, locationId, body));
}

export function useAdjustStock(storeId) {
  const client = useApiClient();
  return useInventoryMutation(({ itemId, locationId, body, key }) => api.adjustStock(client, storeId, itemId, locationId, body, key));
}

/** Links show on the item details (`variants`), so every inventory detail is refreshed. */
export function useReplaceRequirements(storeId) {
  const client = useApiClient();
  return useInventoryMutation(({ productId, variantId, body }) => api.replaceVariantRequirements(client, storeId, productId, variantId, body));
}

/** Locations are also read (and named) by storeconfig's sales-channel screens. */
export function useSaveStockLocation(storeId) {
  const client = useApiClient();
  return useInventoryMutation(
    ({ locationId, body }) => (locationId ? api.updateStockLocation(client, storeId, locationId, body) : api.createStockLocation(client, storeId, body)),
    ({ locationId }) => [
      inventoryKeys.all,
      storeconfigKeys.stockLocations(storeId),
      ...(locationId ? [storeconfigKeys.stockLocation(storeId, locationId)] : []),
    ],
  );
}

/** The first 100 locations and a namer for location IDs (an ID outside them is shown as is). */
export function useLocationLookup(storeId, { enabled = true } = {}) {
  const query = useLocationChoices(storeId, { enabled });
  const rows = query.data?.rows ?? [];
  const nameOf = (id) => rows.find((l) => l.id === id)?.name ?? id;
  return { query, rows, nameOf, options: rows.map((l) => ({ value: l.id, label: l.name })) };
}
