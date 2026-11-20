import { EmptyState, ErrorState, LoadingState, Pagination, Select, useUrlFilters } from '@common/components/ui';
import { AccessDeniedPage } from '@features/iam';
import { RequireStore } from '@features/storeconfig';
import { LevelsTable } from '../components/LevelsTable.jsx';
import { useCatalogAccess } from '../hooks/useCatalogAccess.js';
import { useInventoryLevels, useLocationLookup } from '../hooks/useInventory.js';

const LIMIT = 50;

function LevelsByLocation({ storeId }) {
  const { canManageInventory } = useCatalogAccess();
  const locations = useLocationLookup(storeId);
  const { filters, setFilters } = useUrlFilters({ locationId: '', page: '0' });
  const page = Number(filters.page) || 0;
  const locationId = filters.locationId || locations.rows[0]?.id || '';
  const levels = useInventoryLevels(storeId, { locationId, page, limit: LIMIT });

  if (locations.query.isPending) return <LoadingState label="Loading stock locations…" />;
  if (locations.query.error?.kind === 'forbidden') return <AccessDeniedPage />;
  if (locations.query.error) return <ErrorState error={locations.query.error} onRetry={() => locations.query.refetch()} />;
  if (locations.rows.length === 0) {
    return (
      <EmptyState title="No stock locations yet">
        <p className="text-muted">Add a stock location first; stock is counted per location.</p>
      </EmptyState>
    );
  }

  return (
    <div className="stack">
      <div className="toolbar">
        <Select label="Location" value={locationId} onChange={(e) => setFilters({ locationId: e.target.value })} options={locations.options} />
      </div>
      <LevelsTable
        storeId={storeId}
        caption={`Stock at ${locations.nameOf(locationId)}`}
        levels={levels.data?.rows ?? []}
        show="location"
        locationName={locations.nameOf}
        canManage={canManageInventory}
        loading={levels.isFetching}
        error={levels.error}
        onRetry={() => levels.refetch()}
        empty={
          <EmptyState title="Nothing stocked here yet">
            <p className="text-muted">Open an inventory item and choose "Stock at a new location" to start counting it here.</p>
          </EmptyState>
        }
      />
      {levels.data && levels.data.total > LIMIT && (
        <Pagination label="Stock level pages" page={page} limit={LIMIT} total={levels.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />
      )}
      <p className="field-help">Reserved counts holds from every store's checkouts. Available never goes below zero.</p>
    </div>
  );
}

/** /inventory/stock-levels: one location's stock (TASK-007, backend E04-T09). */
export function StockLevelsPage() {
  return <RequireStore>{(storeId) => <LevelsByLocation key={storeId} storeId={storeId} />}</RequireStore>;
}

export default StockLevelsPage;
