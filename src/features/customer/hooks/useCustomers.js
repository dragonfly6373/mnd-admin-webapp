import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { createQueryKeys } from '@common/query/query-keys.js';
import { useAccess } from '@features/iam';
import { useCurrentStore } from '@features/storeconfig';
import * as api from '../api/customer-api.js';
import { Codes } from '../utils/customer-copy.js';

export const customerKeys = createQueryKeys('customer');

/** One store's related customers; keeps the previous page on screen while the next one loads. */
export function useCustomers(storeId, params, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: customerKeys.list({ kind: 'customers', storeId, ...params }),
    queryFn: ({ signal }) => api.listCustomers(client, storeId, params, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/**
 * One customer as this store's staff may see it. A full contact view is audited by the backend on every read, so the
 * detail is not refetched on window focus.
 */
export function useCustomer(storeId, customerId) {
  const client = useApiClient();
  return useQuery({
    queryKey: customerKeys.detail({ kind: 'customer', id: customerId, storeId }),
    queryFn: ({ signal }) => api.getCustomer(client, storeId, customerId, signal),
    refetchOnWindowFocus: false,
  });
}

/** Rendering hints from the current store's codes and platform grants (the backend decides, and masks contact data itself). */
export function useCustomerAccess() {
  const { permissions } = useCurrentStore();
  const { grants } = useAccess();
  return {
    canRead: permissions.includes(Codes.CUSTOMER_READ),
    canReadContact: permissions.includes(Codes.CUSTOMER_CONTACT_READ),
    canReadOrders: permissions.includes(Codes.ORDER_READ),
    canManageGroups: permissions.includes(Codes.CUSTOMER_GROUPS_MANAGE),
    // A platform code (ADR-036), not a store one: it edits the field policy of any store.
    canManageFieldPolicy: grants.platform.has(Codes.PLATFORM_FIELD_POLICY_MANAGE),
  };
}

/**
 * The customer's contact phones, masked by the backend (TASK-042). Not refetched on focus: each read is logged by the
 * backend. A 403 or 404 is an answer ("not available for this store"), not something to retry.
 */
export function useContactPhones(storeId, customerId) {
  const client = useApiClient();
  return useQuery({
    queryKey: customerKeys.detail({ kind: 'contact-phones', id: customerId, storeId }),
    queryFn: ({ signal }) => api.listContactPhones(client, storeId, customerId, signal),
    refetchOnWindowFocus: false,
  });
}
