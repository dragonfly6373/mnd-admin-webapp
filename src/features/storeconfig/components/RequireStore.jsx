import { EmptyState } from '@common/components/ui';
import { useCurrentStore } from '../hooks/store-context.js';
import { StoreIdForm } from './StoreIdForm.jsx';

/** Renders `children(storeId)` once a store is chosen; until then asks for one in place. */
export function RequireStore({ children }) {
  const { storeId } = useCurrentStore();
  if (storeId) return children(storeId);
  return (
    <EmptyState title="Choose a store to continue">
      <p className="text-muted">This page works on one store at a time.</p>
      <StoreIdForm />
    </EmptyState>
  );
}
