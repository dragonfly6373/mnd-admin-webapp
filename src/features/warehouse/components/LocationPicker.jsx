import { EmptyState, ErrorState, LoadingState, Select } from '@common/components/ui';
import { AccessDeniedPage } from '@features/iam';

/**
 * The shared location step of every Warehouse screen. Renders the loading, error (with retry), forbidden and empty
 * states of `GET /warehouse/locations`; once there are locations it calls `children(picker)` with the picker element.
 * `warehouse` comes from `useWarehouseLocation`.
 */
export function LocationGate({ warehouse, children }) {
  const { query, rows, locationId, options, choose } = warehouse;
  if (query.isPending) return <LoadingState label="Loading your locations…" />;
  if (query.error?.kind === 'forbidden') return <AccessDeniedPage />;
  if (query.error) return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  if (rows.length === 0) {
    return (
      <EmptyState title="No location to work at">
        <p className="text-muted">There is no stock location for this store, or your account is not assigned to one. Ask a store manager to assign a location.</p>
      </EmptyState>
    );
  }
  const picker = (
    <div className="toolbar">
      <Select
        label="Location"
        value={locationId}
        onChange={(e) => choose(e.target.value)}
        options={locationId ? options : [{ value: '', label: 'Choose a location…' }, ...options]}
      />
    </div>
  );
  return children(picker);
}
