import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { useUrlFilters } from '@common/components/ui';
import { POLL_LIST_MS, pollEvery } from '@common/query/polling.js';
import { createQueryKeys } from '@common/query/query-keys.js';
import { StepUpAction, useStepUp } from '@features/iam';
import * as api from '../api/warehouse-api.js';

/** Warehouse keys: lists `list({ kind, storeId, …params })`, details `detail({ kind, id, storeId })`. */
export const warehouseKeys = createQueryKeys('warehouse');

const LOCATIONS_STALE_MS = 60_000;

/** The locations the caller may work at (`GET /warehouse/locations`). */
export function useWarehouseLocations(storeId, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: warehouseKeys.list({ kind: 'locations', storeId }),
    queryFn: ({ signal }) => api.listWarehouseLocations(client, storeId, signal),
    staleTime: LOCATIONS_STALE_MS,
    enabled,
  });
}

/**
 * The location in use, kept in the URL (`?locationId=`) so a reload or a shared link keeps it. It is valid only when the
 * server listed it for the caller; with exactly one location that one is used. Otherwise `locationId` is '' and the
 * screen asks the person to choose: nothing is requested for "all locations" (a scoped caller would get
 * `400 locationRequired`, and every stock and pick read needs one anyway).
 */
export function useWarehouseLocation(storeId, { enabled = true } = {}) {
  const query = useWarehouseLocations(storeId, { enabled });
  const { filters, setFilters } = useUrlFilters({ locationId: '', page: '0' });
  const rows = query.data ?? [];
  const chosen = rows.some((l) => l.id === filters.locationId) ? filters.locationId : '';
  const locationId = chosen || (rows.length === 1 ? rows[0].id : '');
  return {
    query,
    rows,
    locationId,
    page: Number(filters.page) || 0,
    nameOf: (id) => rows.find((l) => l.id === id)?.name ?? id,
    options: rows.map((l) => ({ value: l.id, label: l.restricted ? `${l.name} (assigned to you)` : l.name })),
    /** Choose a location: the page index starts again. */
    choose: (id) => setFilters({ locationId: id, page: '0' }),
    setPage: (next) => setFilters({ page: String(next) }),
  };
}

// --- Pick list and the open fulfillment (TASK-057). Both poll every 10 s while the tab is visible (ADR-102 D7) and read
// conditionally: the `version` of the copy on screen goes back as `If-None-Match`, a `304` keeps that copy. ----------

const LIST_POLL = pollEvery(POLL_LIST_MS);
const pickListKey = (storeId, params) => warehouseKeys.list({ kind: 'pick-list', storeId, ...params });
const viewKey = (storeId, id) => warehouseKeys.detail({ kind: 'fulfillment', id, storeId });

/** The PLANNED fulfillments of one location with their pick progress. `params`: `{ locationId, page, limit }`. */
export function usePickList(storeId, params, { enabled = true } = {}) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const queryKey = pickListKey(storeId, params);
  return useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const previous = queryClient.getQueryData(queryKey);
      const result = await api.listPickList(client, storeId, params, { version: previous?.version, signal });
      return result.notModified && previous ? previous : result;
    },
    placeholderData: keepPreviousData,
    enabled: enabled && Boolean(params.locationId),
    ...LIST_POLL,
  });
}

/** One fulfillment with its pick progress and `version` (the `If-Match` value for every change). */
export function useWarehouseFulfillment(storeId, fulfillmentId) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const queryKey = viewKey(storeId, fulfillmentId);
  return useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const previous = queryClient.getQueryData(queryKey);
      const result = await api.getWarehouseFulfillment(client, storeId, fulfillmentId, { version: previous?.version, signal });
      return result.notModified && previous ? previous : result;
    },
    enabled: Boolean(fulfillmentId),
    ...LIST_POLL,
  });
}

/** Re-reads what a fulfillment change makes stale: the open view and every pick list. */
export function useRefreshWarehouse(storeId) {
  const queryClient = useQueryClient();
  return (fulfillmentId) =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: warehouseKeys.lists() }),
      fulfillmentId ? queryClient.invalidateQueries({ queryKey: viewKey(storeId, fulfillmentId) }) : null,
    ]);
}

/**
 * Sets one item's picked quantity (`variables`: `{ fulfillmentId, itemId, body, version }`). The answer is the updated
 * view and replaces the cached one. A 404 or 409 re-reads the view and the lists: the server's newer state is shown and
 * nothing is applied on top of it.
 */
export function usePick(storeId) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const refresh = useRefreshWarehouse(storeId);
  return useMutation({
    mutationFn: ({ fulfillmentId, itemId, body, version }) => api.putPick(client, storeId, fulfillmentId, itemId, body, version),
    onSuccess: (view, { fulfillmentId }) => {
      queryClient.setQueryData(viewKey(storeId, fulfillmentId), view);
      queryClient.invalidateQueries({ queryKey: warehouseKeys.lists() });
    },
    onError: (error, { fulfillmentId }) => {
      if (error?.kind === 'conflict' || error?.kind === 'not-found') refresh(fulfillmentId);
    },
  });
}

// --- Staff location scope (TASK-058) -------------------------------------------------------------------------------

/** One person's scope. Read only while the editor is open; a manager's edit of someone else is never polled. */
export function useStaffScope(storeId, identityId) {
  const client = useApiClient();
  return useQuery({
    queryKey: warehouseKeys.detail({ kind: 'staff-scope', id: identityId, storeId }),
    queryFn: ({ signal }) => api.getStaffScope(client, storeId, identityId, signal),
    enabled: Boolean(identityId),
    refetchOnWindowFocus: false,
    staleTime: 0,
  });
}

/** Replaces one person's scope (`variables`: `{ identityId, locationIds }`); the answer becomes the cached scope. */
export function useReplaceStaffScope(storeId) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const { withStepUp } = useStepUp();
  return useMutation({
    mutationFn: ({ identityId, locationIds }) =>
      withStepUp((headers) => api.putStaffScope(client, storeId, identityId, locationIds, { headers }), { action: StepUpAction.STORE_SETTINGS_CHANGE, targetRef: storeId }),
    onSuccess: (scope, { identityId }) => {
      queryClient.setQueryData(warehouseKeys.detail({ kind: 'staff-scope', id: identityId, storeId }), scope);
      // The caller's own eligible locations may have changed (editing oneself): re-read them.
      queryClient.invalidateQueries({ queryKey: warehouseKeys.list({ kind: 'locations', storeId }) });
    },
    onError: (error, { identityId }) => {
      if (error?.kind === 'conflict' || error?.kind === 'not-found') queryClient.invalidateQueries({ queryKey: warehouseKeys.detail({ kind: 'staff-scope', id: identityId, storeId }) });
    },
  });
}
