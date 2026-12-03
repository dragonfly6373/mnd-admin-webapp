import { EmptyState, ErrorState, LoadingState } from '@common/components/ui';
import { StoreKind, useCurrentStore } from '@features/storeconfig';
import { MODULE_OFF } from '../utils/stall-copy.js';

/**
 * Shows `children` only for a market stall: an ordinary store sends no request. `error` is the screen's own read error:
 * a 404 means local market is off (or the store is no stall), anything else is retried with `onRetry`.
 */
export function StallOnlyGate({ error, pending, onRetry, children }) {
  const { kind, kindPending } = useCurrentStore();
  if (kindPending) return <LoadingState label="Loading…" />;
  if (kind === StoreKind.STANDARD) return <EmptyState title="This store is not a market stall"><p className="text-muted">These screens exist only for stores created by approving a stall application.</p></EmptyState>;
  if (pending) return <LoadingState label="Loading…" />;
  if (error?.kind === 'not-found') return <EmptyState title="Not available"><p className="text-muted">This store has no stall, or local market is switched off. {MODULE_OFF}</p></EmptyState>;
  if (error) return <ErrorState error={error} onRetry={onRetry} />;
  return children;
}

/** Whether the current store may be asked for stall data: an ordinary store never is. */
export function useStallReadsEnabled() {
  const { kind, kindPending } = useCurrentStore();
  return !kindPending && kind !== StoreKind.STANDARD;
}
