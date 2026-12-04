import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { StepUpAction, useStepUp } from '@features/iam';
import * as api from '../api/payee-api.js';
import { paymentKeys } from './usePayments.js';

const payeeKey = (storeId) => paymentKeys.detail({ kind: 'payee-account', storeId });

/**
 * The store's payee account. It holds an account number and a holder name, so it is never kept: no cache time, no
 * refetch on focus, and the saved answer lives only while the page is open (backend E07-T18: `Cache-Control: no-store`).
 */
export function usePayeeAccount(storeId) {
  const client = useApiClient();
  return useQuery({
    queryKey: payeeKey(storeId),
    queryFn: ({ signal }) => api.getPayeeAccount(client, storeId, signal),
    gcTime: 0,
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
}

/** Saves the account with a STORE_SETTINGS_CHANGE proof bound to the store (ADR-029); the answer replaces the read. */
export function useSavePayeeAccount(storeId) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const { withStepUp } = useStepUp();
  return useMutation({
    mutationFn: (body) =>
      withStepUp((headers) => api.savePayeeAccount(client, storeId, body, { headers }), { action: StepUpAction.STORE_SETTINGS_CHANGE, targetRef: storeId }),
    onSuccess: (saved) => queryClient.setQueryData(payeeKey(storeId), saved),
  });
}
