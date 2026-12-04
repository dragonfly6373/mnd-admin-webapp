import { keepPreviousData, useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { weakEtag } from '@common/api/etag.js';
import { useAccess } from '@features/iam';
import { useCurrentStore } from '@features/storeconfig';
import * as api from '../api/fulfillment-api.js';
import { FULFILLMENT_READ_CODES, FulfillmentCodes } from '../utils/fulfillment-copy.js';
import { orderKeys } from './useOrders.js';

// Fulfillments share the `oms` keys with orders: a transition changes the order's quantities and derived status, so
// `orderKeys.lists()` refreshes both lists, and the order's detail is refreshed by ID.

/** One store's fulfillments; keeps the previous page on screen while the next one loads. `query`: extra query options (the Warehouse dispatch list polls, TASK-058). */
export function useFulfillments(storeId, params, { enabled = true, query = {} } = {}) {
  const client = useApiClient();
  return useQuery({
    ...query,
    queryKey: orderKeys.list({ kind: 'fulfillments', storeId, ...params }),
    queryFn: ({ signal }) => api.listFulfillments(client, storeId, params, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useFulfillment(storeId, fulfillmentId) {
  const client = useApiClient();
  return useQuery({
    queryKey: orderKeys.detail({ kind: 'fulfillment', id: fulfillmentId, storeId }),
    queryFn: ({ signal }) => api.getFulfillment(client, storeId, fulfillmentId, signal),
  });
}

/** Refreshes what a fulfillment change makes stale: its detail, every oms list, and its order's detail. */
function useRefresh(storeId) {
  const queryClient = useQueryClient();
  return (fulfillment, { orderId, fulfillmentId } = {}) => {
    const order = fulfillment?.orderId ?? orderId;
    const id = fulfillment?.id ?? fulfillmentId;
    if (fulfillment) queryClient.setQueryData(orderKeys.detail({ kind: 'fulfillment', id: fulfillment.id, storeId }), fulfillment);
    else if (id) queryClient.invalidateQueries({ queryKey: orderKeys.detail({ kind: 'fulfillment', id }) });
    queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
    if (order) queryClient.invalidateQueries({ queryKey: orderKeys.detail({ kind: 'order', id: order }) });
  };
}

const STALE = new Set(['conflict', 'not-found']);

/**
 * `action`: 'pack' | 'ship' | 'deliver' | 'handoff' | 'cancel' | 'clear' (with `reason`). `version` (Warehouse area):
 * the fulfillment version on screen, sent as `If-Match`. A 404 or 409 refreshes the same data as a success: the screen
 * is known to be out of date (RULES §9).
 */
export function useFulfillmentAction(storeId, fulfillment) {
  const client = useApiClient();
  const refresh = useRefresh(storeId);
  return useMutation({
    mutationFn: ({ action, reason, version }) =>
      action === 'clear'
        ? api.clearRiskHold(client, storeId, fulfillment.id, reason)
        : api.transitionFulfillment(client, storeId, fulfillment.id, action, { ifMatch: version ? weakEtag(version) : undefined }),
    onSuccess: (saved) => refresh(saved),
    onError: (error) => {
      if (STALE.has(error?.kind)) refresh(null, { orderId: fulfillment.orderId, fulfillmentId: fulfillment.id });
    },
  });
}

/** `POST …/orders/{orderId}/fulfillments` with the key made when the planner opened. */
export function usePlanFulfillment(storeId, orderId) {
  const client = useApiClient();
  const refresh = useRefresh(storeId);
  return useMutation({
    mutationFn: ({ body, key }) => api.planFulfillment(client, storeId, orderId, body, key),
    onSuccess: (saved) => refresh(saved),
    onError: (error) => {
      if (STALE.has(error?.kind)) refresh(null, { orderId });
    },
  });
}

const SHIPPING_STALE_MS = 5 * 60_000;
// Shipping reads change only through backend writes the admin does not make (OP1 = A), so they sit outside
// `orderKeys.lists()` and a fulfillment change does not refetch them.
const shippingKey = (params) => [...orderKeys.all, 'shipping', params];

/**
 * The providers each location serves (backend E09-T11 D1), one read per location: `{ byId: Map id → query }`. Links
 * between providers and locations change only through backend writes the admin does not make, like the shipping reads.
 */
export function useLocationProviders(storeId, locationIds, { enabled = true } = {}) {
  const client = useApiClient();
  return useQueries({
    queries: locationIds.map((id) => ({
      queryKey: shippingKey({ kind: 'location-providers', storeId, locationId: id }),
      queryFn: ({ signal }) => api.listLocationProviders(client, storeId, id, signal),
      staleTime: SHIPPING_STALE_MS,
      enabled,
    })),
    combine: (results) => ({ byId: new Map(results.map((result, index) => [locationIds[index], result])) }),
  });
}

export function useShippingOptions(storeId, params) {
  const client = useApiClient();
  return useQuery({
    queryKey: shippingKey({ kind: 'options', storeId, ...params }),
    queryFn: ({ signal }) => api.listShippingOptions(client, storeId, params, signal),
    placeholderData: keepPreviousData,
    staleTime: SHIPPING_STALE_MS,
  });
}

/** The first 100 profiles: enough to name and filter by them. */
export function useShippingProfiles(storeId) {
  const client = useApiClient();
  return useQuery({
    queryKey: shippingKey({ kind: 'profiles', storeId }),
    queryFn: ({ signal }) => api.listShippingProfiles(client, storeId, { page: 0, limit: api.MAX_LIMIT }, signal),
    staleTime: SHIPPING_STALE_MS,
  });
}

/** Rendering hints from the current store's codes; the backend decides every request. */
export function useFulfillmentAccess() {
  const { permissions } = useCurrentStore();
  const { grants } = useAccess();
  const has = (code) => permissions.includes(code);
  const canRead = FULFILLMENT_READ_CODES.some(has);
  return {
    codes: permissions,
    canRead,
    canPlan: has(FulfillmentCodes.WAREHOUSE),
    /** Only self_delivery: the backend lists SELF_DELIVERY fulfillments only. */
    selfDeliveryOnly: has(FulfillmentCodes.SELF_DELIVERY) && !has(FulfillmentCodes.WAREHOUSE) && !has(FulfillmentCodes.RISK_CLEARANCE),
    /** Stock locations (names, and the planner's choice) need inventory.read or its platform code. */
    canReadLocations: has(FulfillmentCodes.INVENTORY_READ) || grants.platform.has(FulfillmentCodes.PLATFORM_INVENTORY_READ),
  };
}
