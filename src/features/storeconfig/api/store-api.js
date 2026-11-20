// Staff store reads (backend E03-T10, ADR-038 D10).
import { createQueryKeys } from '@common/query/query-keys.js';

export const storeconfigKeys = Object.freeze({
  ...createQueryKeys('storeconfig'),
  /** GET /stores/{storeId}: one store's summary. */
  summary: (storeId) => ['storeconfig', 'summary', storeId],
});

/**
 * `GET /stores/{storeId}` for any member of the store: `{ storeId, name, defaultCurrencyCode }`
 * (`defaultCurrencyCode` is null while the store has no single default currency). 403 for a non-member.
 */
export async function fetchStoreSummary(client, storeId, { signal } = {}) {
  const { data } = await client.get(`/stores/${encodeURIComponent(storeId)}`, { signal });
  return data;
}
