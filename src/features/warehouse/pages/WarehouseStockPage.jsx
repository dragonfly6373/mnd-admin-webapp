import { Alert, EmptyState, Pagination } from '@common/components/ui';
import { POLL_STOCK_MS, pollEvery } from '@common/query/polling.js';
import { LevelsTable, useCatalogAccess, useInventoryLevels } from '@features/catalog';
import { RequireStore } from '@features/storeconfig';
import { LocationGate } from '../components/LocationPicker.jsx';
import { useWarehouseLocation } from '../hooks/useWarehouse.js';
import { LOCATION_PROBLEM_COPY, locationProblem } from '../utils/warehouse-copy.js';

const LIMIT = 50;
const STOCK_POLL = pollEvery(POLL_STOCK_MS);

function Stock({ storeId }) {
  const { canReadInventory, canManageInventory } = useCatalogAccess();
  const warehouse = useWarehouseLocation(storeId);
  const { locationId, page, nameOf, setPage } = warehouse;
  // Stock levels are an inventory read: without that code the picker still works, the numbers do not (no request).
  const levels = useInventoryLevels(storeId, { locationId, page, limit: LIMIT }, { enabled: Boolean(locationId) && canReadInventory, query: STOCK_POLL });
  const problem = locationProblem(levels.error);
  const rows = levels.data?.rows ?? [];
  const over = rows.filter((l) => l.overcommitted).length;

  return (
    <LocationGate warehouse={warehouse}>
      {(picker) => (
        <div className="stack">
          {picker}
          {!canReadInventory && (
            <Alert tone="info" title="Stock levels need another permission.">
              Reading stock needs <code className="text-mono">inventory.read</code> in this store. Ask a store manager to grant it.
            </Alert>
          )}
          {canReadInventory && !locationId && (
            <EmptyState title="Choose a location">
              <p className="text-muted">Stock is counted per location. Choose one above to see what is in stock there.</p>
            </EmptyState>
          )}
          {problem && <Alert tone="warning">{LOCATION_PROBLEM_COPY[problem]}</Alert>}
          {canReadInventory && locationId && !problem && (
            <>
              {over > 0 && (
                <Alert tone="warning" title={`${over} ${over === 1 ? 'item is' : 'items are'} over-reserved here.`}>
                  Orders hold more of {over === 1 ? 'it' : 'them'} than is in stock. Count the shelf, then record the real quantity.
                </Alert>
              )}
              <LevelsTable
                storeId={storeId}
                caption={`Stock at ${nameOf(locationId)}`}
                levels={rows}
                show="location"
                locationName={nameOf}
                canManage={canManageInventory}
                loading={levels.isFetching}
                error={levels.error}
                onRetry={() => levels.refetch()}
                empty={
                  <EmptyState title="Nothing stocked here yet">
                    <p className="text-muted">Stock appears here once an inventory item has a level at this location.</p>
                  </EmptyState>
                }
              />
              {levels.data && levels.data.total > LIMIT && (
                <Pagination label="Stock level pages" page={page} limit={LIMIT} total={levels.data.total} onPageChange={setPage} />
              )}
              <p className="field-help">
                Updates every 30 seconds while this tab is open. Reserved counts holds from every store&apos;s checkouts; available never goes below zero.
                {!canManageInventory && ' You can read stock but not change it: changes need inventory.manage.'}
              </p>
            </>
          )}
        </div>
      )}
    </LocationGate>
  );
}

/** /warehouse/stock: stock per location for warehouse staff (TASK-056, backend E12-T02-A). */
export function WarehouseStockPage() {
  return <RequireStore>{(storeId) => <Stock key={storeId} storeId={storeId} />}</RequireStore>;
}

export default WarehouseStockPage;
