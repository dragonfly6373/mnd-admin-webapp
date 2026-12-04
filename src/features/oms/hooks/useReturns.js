import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { useCurrentStore } from '@features/storeconfig';
import * as api from '../api/return-api.js';
import { Codes } from '../utils/order-copy.js';
import { orderKeys } from './useOrders.js';

// Returns share the `oms` keys: an inspection changes the order's returned quantities and payments, so lists and the
// order's detail are refreshed. Writes are server-confirmed: the screen changes only with the backend's answer.

export function useReturns(storeId, params) {
  const client = useApiClient();
  return useQuery({
    queryKey: orderKeys.list({ kind: 'returns', storeId, ...params }),
    queryFn: ({ signal }) => api.listReturns(client, storeId, params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useReturn(storeId, returnId) {
  const client = useApiClient();
  return useQuery({
    queryKey: orderKeys.detail({ kind: 'return', id: returnId, storeId }),
    queryFn: ({ signal }) => api.getReturn(client, storeId, returnId, signal),
  });
}

const STALE = new Set(['conflict', 'not-found']);

/** `action`: 'inspect' (with `lines`) | 'cancel'. A 404 or 409 refreshes like a success: the screen is out of date. */
export function useReturnAction(storeId, ret) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const refresh = (saved) => {
    if (saved) queryClient.setQueryData(orderKeys.detail({ kind: 'return', id: saved.id, storeId }), saved);
    else queryClient.invalidateQueries({ queryKey: orderKeys.detail({ kind: 'return', id: ret.id }) });
    queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
    const orderId = saved?.orderId ?? ret.orderId;
    if (orderId) queryClient.invalidateQueries({ queryKey: orderKeys.detail({ kind: 'order', id: orderId }) });
  };
  return useMutation({
    mutationFn: ({ action, lines }) => (action === 'cancel' ? api.cancelReturn(client, storeId, ret.id) : api.inspectReturn(client, storeId, ret.id, lines)),
    onSuccess: (saved) => refresh(saved),
    onError: (error) => {
      if (STALE.has(error?.kind)) refresh(null);
    },
  });
}

/** Rendering hints from the current store's codes; the backend decides every request. */
export function useReturnAccess() {
  const { permissions } = useCurrentStore();
  return { canManage: permissions.includes(Codes.ORDER_MANAGE), canReadOrders: permissions.includes(Codes.ORDER_READ) };
}

/** The shipments of one return (`order.read`); they are small and ordered oldest first. */
export function useReturnShipments(storeId, returnId) {
  const client = useApiClient();
  return useQuery({
    queryKey: orderKeys.list({ kind: 'return-shipments', storeId, returnId }),
    queryFn: ({ signal }) => api.listReturnShipments(client, storeId, returnId, signal),
  });
}

/**
 * Records one shipment (`order.manage`). Server-confirmed: the list is refreshed from the backend. A 404 or 409 means
 * the return changed (canceled, received, moved), so the return is read again too.
 */
export function useRecordShipment(storeId, ret) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const refresh = (alsoReturn) => {
    queryClient.invalidateQueries({ queryKey: orderKeys.list({ kind: 'return-shipments', storeId, returnId: ret.id }) });
    if (alsoReturn) queryClient.invalidateQueries({ queryKey: orderKeys.detail({ kind: 'return', id: ret.id }) });
  };
  return useMutation({
    mutationFn: (body) => api.recordReturnShipment(client, storeId, ret.id, body),
    onSuccess: () => refresh(false),
    onError: (error) => {
      if (STALE.has(error?.kind)) refresh(true);
    },
  });
}
