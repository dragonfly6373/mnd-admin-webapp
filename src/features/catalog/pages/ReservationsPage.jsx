import { Link } from 'react-router';
import { Badge, Button, DataTable, DateText, EmptyState, FilterBar, Pagination, QuantityText, SearchInput, Select, StatusBadge, useUrlFilters } from '@common/components/ui';
import { RequireStore } from '@features/storeconfig';
import { RESERVATION_STATUSES } from '../api/inventory-api.js';
import { useLocationLookup, useReservations } from '../hooks/useInventory.js';
import { RESERVATION_STATUS } from '../utils/catalog-copy.js';

const LIMIT = 20;
const STATUS_OPTIONS = RESERVATION_STATUSES.map((value) => ({ value, label: RESERVATION_STATUS[value.toUpperCase()].label }));

function ReservationList({ storeId }) {
  const { filters, setFilters, reset } = useUrlFilters({ status: 'active', locationId: '', inventoryItemId: '', lineItemId: '', page: '0' });
  const page = Number(filters.page) || 0;
  const { status, locationId, inventoryItemId, lineItemId } = filters;
  const reservations = useReservations(storeId, { status, locationId, inventoryItemId, lineItemId, page, limit: LIMIT });
  const locations = useLocationLookup(storeId);

  const active = [
    status !== 'active' && { key: 'status', label: `Status: ${RESERVATION_STATUS[status.toUpperCase()]?.label ?? status}`, onRemove: () => setFilters({ status: 'active' }) },
    locationId && { key: 'locationId', label: `Location: ${locations.nameOf(locationId)}`, onRemove: () => setFilters({ locationId: '' }) },
    inventoryItemId && { key: 'inventoryItemId', label: `Item: ${inventoryItemId}`, onRemove: () => setFilters({ inventoryItemId: '' }) },
    lineItemId && { key: 'lineItemId', label: `Line item: ${lineItemId}`, onRemove: () => setFilters({ lineItemId: '' }) },
  ].filter(Boolean);

  return (
    <div className="stack">
      <p className="text-muted">Stock held for this store's checkouts and orders. Holds are created, released and used by checkout and fulfilment; they cannot be changed here.</p>
      <FilterBar label="Reservation filters" active={active} onClearAll={reset}>
        <Select label="Status" value={status} onChange={(e) => setFilters({ status: e.target.value })} options={STATUS_OPTIONS} />
        <Select label="Location" value={locationId} onChange={(e) => setFilters({ locationId: e.target.value })} options={[{ value: '', label: 'Any location' }, ...locations.options]} />
        <SearchInput label="Inventory item ID" value={inventoryItemId} onChange={(text) => setFilters({ inventoryItemId: text.trim() }, { replace: true })} />
        <SearchInput label="Line item ID" value={lineItemId} onChange={(text) => setFilters({ lineItemId: text.trim() }, { replace: true })} />
      </FilterBar>
      <DataTable
        caption={`Reservations for store ${storeId}`}
        columns={[
          {
            id: 'item',
            header: 'Item',
            rowHeader: true,
            cell: (r) => <Link to={`/inventory/items/${encodeURIComponent(r.inventoryItemId)}`}><code className="text-mono">{r.inventoryItemId}</code></Link>,
          },
          { id: 'location', header: 'Location', cell: (r) => locations.nameOf(r.locationId) },
          { id: 'quantity', header: 'Quantity', align: 'end', cell: (r) => <QuantityText value={Number(r.quantity)} /> },
          {
            id: 'status',
            header: 'Status',
            cell: (r) => (
              <span className="inline">
                <StatusBadge status={r.status} map={RESERVATION_STATUS} />
                {r.overdue && <Badge tone="warning">Past expiry</Badge>}
                {r.allowBackorder && <Badge>Backorder</Badge>}
              </span>
            ),
          },
          { id: 'expires', header: 'Expires', cell: (r) => (r.expiresAt ? <DateText value={r.expiresAt} timeStyle="short" /> : <span className="text-muted">Never</span>) },
          { id: 'line', header: 'Line item', cell: (r) => <code className="text-mono">{r.lineItemId}</code> },
        ]}
        rows={reservations.data?.rows ?? []}
        getRowLabel={(r) => `reservation ${r.id}`}
        loading={reservations.isFetching}
        error={reservations.error}
        onRetry={() => reservations.refetch()}
        empty={
          <EmptyState title="No reservations match" actions={active.length ? <Button onClick={reset}>Clear filters</Button> : null}>
            <p className="text-muted">{status === 'active' ? 'Nothing is held for this store right now.' : 'Try another status or clear the filters.'}</p>
          </EmptyState>
        }
      />
      {reservations.data && reservations.data.total > 0 && (
        <Pagination label="Reservation pages" page={page} limit={LIMIT} total={reservations.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />
      )}
      <p className="field-help">A hold past its expiry is released the next time its stock is read or changed, for example by opening the item.</p>
    </div>
  );
}

/** /inventory/reservations: the current store's stock holds, read-only (TASK-007, backend E04-T09 OD9). */
export function ReservationsPage() {
  return <RequireStore>{(storeId) => <ReservationList key={storeId} storeId={storeId} />}</RequireStore>;
}

export default ReservationsPage;
