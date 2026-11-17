// Shared TanStack Query client defaults. Plain module: no React hooks (enforced by eslint.config.js).
import { QueryClient } from '@tanstack/react-query';
import { ErrorKind, isApiRequestError } from '../api/api-error.js';

export const MAX_QUERY_RETRIES = 2;
// Only transient failures are retried. 4xx (auth, validation, domain rules) never are.
const RETRYABLE_KINDS = new Set([ErrorKind.NETWORK, ErrorKind.SERVER]);

export function shouldRetryQuery(failureCount, error) {
  return isApiRequestError(error) && RETRYABLE_KINDS.has(error.kind) && failureCount < MAX_QUERY_RETRIES;
}

/** Starting values, not fixed policy (data-and-api spec): features may override per query. */
export const DEFAULT_STALE_TIME_MS = 30_000;

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: shouldRetryQuery, staleTime: DEFAULT_STALE_TIME_MS },
      mutations: { retry: false }, // mutations are never replayed automatically
    },
  });
}
