import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { PageActions } from '@common/components/layout/PageChrome.jsx';
import { Alert, Button, DataTable, DateText, EmptyState, FilterBar, Pagination, SearchInput, Select, useUrlFilters } from '@common/components/ui';
import { RequireStore } from '@features/storeconfig';
import { ItemDrawer } from '../components/ItemDrawer.jsx';
import { useCatalogAccess } from '../hooks/useCatalogAccess.js';
import { useInventoryItems, useLocationLookup } from '../hooks/useInventory.js';
import { STALL_READ_ONLY } from '../utils/catalog-copy.js';

const LIMIT = 20;

function ItemList({ storeId }) {
  // A standalone item is shared, which a market stall cannot create without the platform code (TASK-026): it is
  // pointed to the linked create instead.
  const { canManageInventory, canCreateSharedItem } = useCatalogAccess();
  const canCreate = canManageInventory && canCreateSharedItem;
  const { filters, setFilters, reset } = useUrlFilters({ q: '', locationId: '', page: '0' });
  const page = Number(filters.page) || 0;
  const items = useInventoryItems(storeId, { q: filters.q, locationId: filters.locationId, page, limit: LIMIT });
  const locations = useLocationLookup(storeId);
  const [creating, setCreating] = useState(false);
  const navigate = useNavigate();

  const active = [
    filters.q && { key: 'q', label: `Search: ${filters.q}`, onRemove: () => setFilters({ q: '' }) },
    filters.locationId && { key: 'locationId', label: `Location: ${locations.nameOf(filters.locationId)}`, onRemove: () => setFilters({ locationId: '' }) },
  ].filter(Boolean);

  return (
    <div className="stack">
      {canCreate && (
        <PageActions>
          <Button variant="primary" icon="plus" onClick={() => setCreating(true)}>New inventory item</Button>
        </PageActions>
      )}
      {canManageInventory && !canCreate && <Alert tone="info" title="This store is a market stall.">{STALL_READ_ONLY.items}</Alert>}
      <FilterBar label="Inventory item filters" active={active} onClearAll={reset}>
        <SearchInput label="Search" placeholder="SKU or title" value={filters.q} onChange={(text) => setFilters({ q: text.slice(0, 100) }, { replace: true })} />
        <Select label="Stocked at" value={filters.locationId} onChange={(e) => setFilters({ locationId: e.target.value })} options={[{ value: '', label: 'Any location' }, ...locations.options]} />
      </FilterBar>
      <DataTable
        caption="Inventory items (shared by every store)"
        columns={[
          {
            id: 'sku',
            header: 'Item',
            rowHeader: true,
            cell: (i) => (
              <div className="stack stack--tight">
                <Link to={`/inventory/items/${encodeURIComponent(i.id)}`}>{i.sku || i.title || i.id}</Link>
                {i.sku && i.title && <p className="text-small text-muted">{i.title}</p>}
              </div>
            ),
          },
          { id: 'unit', header: 'Unit', cell: (i) => i.unitOfMeasure || <span className="text-muted">None</span> },
          { id: 'shipping', header: 'Ships', cell: (i) => (i.requiresShipping ? 'Yes' : 'No') },
          { id: 'updated', header: 'Updated', cell: (i) => <DateText value={i.updatedAt} /> },
        ]}
        rows={items.data?.rows ?? []}
        getRowLabel={(i) => `item ${i.sku || i.title || i.id}`}
        loading={items.isFetching}
        error={items.error}
        onRetry={() => items.refetch()}
        empty={
          <EmptyState
            title={active.length ? 'No items match these filters' : 'No inventory items yet'}
            actions={active.length ? <Button onClick={reset}>Clear filters</Button> : canCreate ? <Button onClick={() => setCreating(true)}>New inventory item</Button> : null}
          >
            <p className="text-muted">An inventory item is a stocked thing. Variants that track inventory are linked to the items they use.</p>
          </EmptyState>
        }
      />
      {items.data && items.data.total > 0 && (
        <Pagination label="Inventory item pages" page={page} limit={LIMIT} total={items.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />
      )}
      {creating && (
        <ItemDrawer
          storeId={storeId}
          item={null}
          onClose={(saved) => {
            setCreating(false);
            if (saved) navigate(`/inventory/items/${encodeURIComponent(saved.id)}`);
          }}
        />
      )}
    </div>
  );
}

/** /inventory/items (TASK-007, backend E04-T09). */
export function InventoryItemsPage() {
  return <RequireStore>{(storeId) => <ItemList key={storeId} storeId={storeId} />}</RequireStore>;
}

export default InventoryItemsPage;
