// Polling for screens that must show another station's change soon (backend ADR-102 D7: no push channel). Plain module.

/** The ADR-102 D7 intervals: the pick list and the open fulfillment every 10 s, stock levels every 30 s. */
export const POLL_LIST_MS = 10_000;
export const POLL_STOCK_MS = 30_000;

/**
 * Query options that poll every `ms` while the tab is visible. TanStack pauses an interval while the page is hidden
 * (`refetchIntervalInBackground: false`, driven by the page-visibility focus manager) and refetches stale data when the
 * tab becomes visible again. Merge into `useQuery`; spread `enabled: false` to stop (e.g. after an error).
 */
export function pollEvery(ms) {
  return { refetchInterval: ms, refetchIntervalInBackground: false, refetchOnWindowFocus: true, staleTime: Math.min(ms, 5_000) };
}
