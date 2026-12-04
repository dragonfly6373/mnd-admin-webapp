import { useQuery } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { useUrlFilters } from '@common/components/ui';
import { createQueryKeys } from '@common/query/query-keys.js';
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
