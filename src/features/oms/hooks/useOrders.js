import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { createQueryKeys } from '@common/query/query-keys.js';
import { useAccess } from '@features/iam';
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
    canReadContact: permissions.includes(Codes.CUSTOMER_CONTACT_READ),
    canReadCustomer: permissions.includes(Codes.CUSTOMER_READ),
    canReadCatalog: permissions.includes(Codes.CATALOG_READ) || grants.platform.has(Codes.PLATFORM_CATALOG_READ),
  };
}
