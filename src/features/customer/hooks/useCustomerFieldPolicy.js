import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { ErrorKind, isApiRequestError } from '@common/api/api-error.js';
import { StepUpAction, useStepUp } from '@features/iam';
import * as api from '../api/customer-field-policy-api.js';
import { customerKeys } from './useCustomers.js';

// Under customerKeys, so `customerKeys.all` refreshes the policy with the customers it shapes.
const policyKey = (storeId) => customerKeys.detail({ kind: 'fieldPolicy', storeId });

/** The store's customer field policy. Needs `customer.read` in the store or the platform policy code. */
export function useCustomerFieldPolicy(storeId) {
  const client = useApiClient();
  return useQuery({
    queryKey: policyKey(storeId),
    queryFn: ({ signal }) => api.getFieldPolicy(client, storeId, signal),
  });
}

/**
 * Saves the whole policy with a STORE_SETTINGS_CHANGE proof bound to the store (ADR-029, backend E06-T12 OD6-A).
 * The policy decides what every customer view shows, so a save, or a 404 (the store is gone), refreshes everything
 * the customer feature caches.
 */
export function useSaveCustomerFieldPolicy(storeId) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const { withStepUp } = useStepUp();
  const refresh = () => queryClient.invalidateQueries({ queryKey: customerKeys.all });
  return useMutation({
    mutationFn: (flags) =>
      withStepUp((headers) => api.saveFieldPolicy(client, storeId, flags, { headers }), { action: StepUpAction.STORE_SETTINGS_CHANGE, targetRef: storeId }),
    onSuccess: (saved) => {
      queryClient.setQueryData(policyKey(storeId), saved);
      return refresh();
    },
    onError: (error) => {
      if (isApiRequestError(error) && error.kind === ErrorKind.NOT_FOUND) refresh();
    },
  });
}
