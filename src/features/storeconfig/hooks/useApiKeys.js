import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import * as api from '../api/api-keys-api.js';
import { useGuardedWrite } from './useStoreSettings.js';

const keysKey = (storeId) => ['storeconfig', 'api-keys', storeId];

/** The store's publishable keys. Only asked for when `enabled` (the caller holds a code the backend accepts). */
export function useApiKeys(storeId, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({ queryKey: keysKey(storeId), queryFn: ({ signal }) => api.listApiKeys(client, storeId, signal), enabled });
}

/** Every outcome of a write refreshes the list: a lost answer may still have changed it. */
function useKeyWrite(storeId, write, options) {
  const queryClient = useQueryClient();
  const guarded = useGuardedWrite(storeId, write, undefined, { ...options, onSettled: () => queryClient.invalidateQueries({ queryKey: keysKey(storeId) }) });
  return guarded;
}

/**
 * Creates a key; the answer carries the token, shown once. `gcTime: 0` drops the answer from the mutation cache as soon as
 * the page lets go of it, so the token never lingers in a cache.
 */
export function useCreateApiKey(storeId) {
  return useKeyWrite(storeId, (client, body, options) => api.createApiKey(client, storeId, body, options), { gcTime: 0 });
}

/** Variables: { keyId, body: { addSalesChannelIds?, removeSalesChannelIds? } }. */
export function useUpdateApiKey(storeId) {
  return useKeyWrite(storeId, (client, { keyId, body }, options) => api.updateApiKey(client, storeId, keyId, body, options));
}

/** Variables: the key ID. */
export function useRevokeApiKey(storeId) {
  return useKeyWrite(storeId, (client, keyId, options) => api.revokeApiKey(client, storeId, keyId, options));
}
