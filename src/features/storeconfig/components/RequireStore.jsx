import { EmptyState, ErrorState, LoadingState } from '@common/components/ui';
import { useCurrentStore } from '../hooks/store-context.js';
import { StoreStatus } from '../utils/store-selection.js';
import { StoreList } from './StoreList.jsx';

/** Renders `children(storeId)` once a store is chosen. Until then it explains why there is none, or asks for one. */
export function RequireStore({ children }) {
  const { status, storeId, setStoreId, error, retry } = useCurrentStore();
  switch (status) {
    case StoreStatus.READY:
      return children(storeId);
    case StoreStatus.LOADING:
      return <LoadingState label="Loading your stores…" />;
    case StoreStatus.ERROR:
      return <ErrorState error={error} onRetry={retry} />;
    case StoreStatus.NONE:
      return (
        <EmptyState title="No store access">
          <p className="text-muted">Your account has no role in any store yet. Ask a store owner to invite you.</p>
        </EmptyState>
      );
    default:
      return (
        <EmptyState title="Choose a store to continue">
          <p className="text-muted">This page works on one store at a time. You can switch stores from the header.</p>
          <StoreList onSelect={setStoreId} />
        </EmptyState>
      );
  }
}
