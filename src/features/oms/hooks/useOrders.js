import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { createQueryKeys } from '@common/query/query-keys.js';
import { useAccess } from '@features/iam';
import { paymentKeys } from '@features/payment';
import { useCurrentStore } from '@features/storeconfig';
import * as api from '../api/order-api.js';
import { Codes } from '../utils/order-copy.js';

export const orderKeys = createQueryKeys('oms');

/** One store's orders; keeps the previous page on screen while the next one loads. */
export function useOrders(storeId, params) {
  const client = useApiClient();
  return useQuery({
    queryKey: orderKeys.list({ kind: 'orders', storeId, ...params }),
    queryFn: ({ signal }) => api.listOrders(client, storeId, params, signal),
    placeholderData: keepPreviousData,
  });
}

/**
 * With `customer.contact.read` the detail is an audited full view (contact fields and the buyer's note, E08-T17), so a
 * re-focus must not read it again and write another audit entry (RULES §9).
 */
export function useOrder(storeId, orderId) {
  const client = useApiClient();
  return useQuery({
    queryKey: orderKeys.detail({ kind: 'order', id: orderId, storeId }),
    queryFn: ({ signal }) => api.getOrder(client, storeId, orderId, signal),
    refetchOnWindowFocus: false,
  });
}

/**
 * The order's detail only if this session already read it (for example on the order's pages): never a request. For
 * screens that need one field of the order without causing another audited full view.
 */
export function useCachedOrder(storeId, orderId) {
  const client = useApiClient();
  return useQuery({
    queryKey: orderKeys.detail({ kind: 'order', id: orderId, storeId }),
    queryFn: ({ signal }) => api.getOrder(client, storeId, orderId, signal),
    enabled: false,
  }).data;
}

export function useOrderChanges(storeId, orderId) {
  const client = useApiClient();
  return useQuery({
    queryKey: orderKeys.detail({ kind: 'order-changes', id: orderId, storeId }),
    queryFn: ({ signal }) => api.getOrderChanges(client, storeId, orderId, signal),
  });
}

/** Rendering hints from the current store's codes (the backend decides, and masks contact data itself). */
export function useOrderAccess() {
  const { permissions } = useCurrentStore();
  const { grants } = useAccess();
  return {
    canManage: permissions.includes(Codes.ORDER_MANAGE),
    canReadContact: permissions.includes(Codes.CUSTOMER_CONTACT_READ),
    canReadCustomer: permissions.includes(Codes.CUSTOMER_READ),
    canReadCatalog: permissions.includes(Codes.CATALOG_READ) || grants.platform.has(Codes.PLATFORM_CATALOG_READ),
  };
}

const STALE = new Set(['conflict', 'not-found']);

/**
 * Cancel-uncollected (backend E08-T15). The answer is the order's detail, so it goes straight into the cache: reading
 * it again with `customer.contact.read` would write another audit entry. A 404 or 409 means the page is out of date,
 * so the detail is read again. Either way, what the cancel touches is refreshed: order and fulfillment lists, the
 * change history, fulfillments (unshipped ones are canceled) and payments (the collection is canceled). Released
 * reservations are left to the inventory reads' own staleness, as for fulfillment transitions: importing
 * `@features/catalog` here would put catalog code into every order page's chunk.
 */
export function useCancelUncollected(storeId, orderId) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const refreshRelated = () => {
    queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
    queryClient.invalidateQueries({ queryKey: orderKeys.detail({ kind: 'order-changes', id: orderId }) });
    queryClient.invalidateQueries({ queryKey: orderKeys.detail({ kind: 'fulfillment' }) });
    queryClient.invalidateQueries({ queryKey: paymentKeys.detail({ kind: 'order-payments', id: orderId }) });
  };
  return useMutation({
    mutationFn: ({ reason }) => api.cancelUncollected(client, storeId, orderId, reason),
    onSuccess: (saved) => {
      queryClient.setQueryData(orderKeys.detail({ kind: 'order', id: orderId, storeId }), saved);
      refreshRelated();
    },
    onError: (error) => {
      if (!STALE.has(error?.kind)) return;
      queryClient.invalidateQueries({ queryKey: orderKeys.detail({ kind: 'order', id: orderId }) });
      refreshRelated();
    },
  });
}
