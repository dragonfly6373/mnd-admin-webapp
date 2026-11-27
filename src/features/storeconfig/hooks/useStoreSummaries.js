import { useQueries, useQuery } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { ErrorKind, isApiRequestError } from '@common/api/api-error.js';
import { fetchStoreSummary, storeconfigKeys } from '../api/store-api.js';

const SUMMARY_STALE_MS = 5 * 60_000;
// GET /iam/me lists every store with grants without checking that it still exists (backend E02-T17 F1).
const UNAVAILABLE_KINDS = new Set([ErrorKind.NOT_FOUND, ErrorKind.FORBIDDEN]);

const summaryQuery = (api, storeId) => ({
  queryKey: storeconfigKeys.summary(storeId),
  queryFn: ({ signal }) => fetchStoreSummary(api, storeId, { signal }),
  staleTime: SUMMARY_STALE_MS,
});

/** One store's summary (`{ storeId, name, defaultCurrencyCode, kind }`); idle without a store ID. */
export function useStoreSummary(storeId) {
  const api = useApiClient();
  return useQuery({ ...summaryQuery(api, storeId), enabled: Boolean(storeId) });
}

/**
 * Display names for store IDs: Map storeId -> { label, name, unavailable }. `label` is the name once loaded and
 * the ID until then (or if the summary cannot be read). `unavailable` marks a store that no longer exists or that
 * the caller cannot open.
 */
export function useStoreSummaries(storeIds) {
  const api = useApiClient();
  return useQueries({
    queries: storeIds.map((storeId) => summaryQuery(api, storeId)),
    combine: (results) =>
      new Map(
        results.map((result, index) => {
          const storeId = storeIds[index];
          const name = result.data?.name || null;
          const unavailable = isApiRequestError(result.error) && UNAVAILABLE_KINDS.has(result.error.kind);
          return [storeId, { label: name ?? storeId, name, unavailable }];
        }),
      ),
  });
}
