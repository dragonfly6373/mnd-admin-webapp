import { Alert, Button, EmptyState, FilterBar, Pagination, SavedViewControls, SearchInput, Select, useUrlFilters } from '@common/components/ui';
import { pickFilters, useApplySavedFilters } from '@common/hooks/useSavedFilterKeys.js';
import { RequireStore, useStockLocationList } from '@features/storeconfig';
import { FulfillmentTable } from '../components/FulfillmentTable.jsx';
import { useFulfillmentAccess, useFulfillments } from '../hooks/useFulfillments.js';
import { optionsOf } from '../utils/order-copy.js';
import { FULFILLMENT_STATE } from '../utils/fulfillment-copy.js';

const LIMIT = 20;
// Saved with a view (TASK-051): the status only. A location belongs to one store and the saved view is per person, and an
// order ID is a deep link (TASK-037, decision 2026-12-03 H).
const SAVED_KEYS = ['status'];
const DEFAULTS = { status: '', locationId: '', orderId: '', page: '0' };

function FulfillmentList({ storeId }) {
  const { canReadLocations, selfDeliveryOnly } = useFulfillmentAccess();
  const { filters, setFilters, reset, isDefault } = useUrlFilters(DEFAULTS);
  const applyView = useApplySavedFilters(setFilters, SAVED_KEYS);
  const page = Number(filters.page) || 0;
  const status = FULFILLMENT_STATE[filters.status] ? filters.status : '';
  const { locationId, orderId } = filters;
  const fulfillments = useFulfillments(storeId, { status, locationId, orderId, page, limit: LIMIT });
  const locations = useStockLocationList(storeId, { enabled: canReadLocations });
  const locationRows = locations.data?.rows ?? [];
  const locationName = (id) => locationRows.find((l) => l.id === id)?.name ?? id;

  const active = [
    status && { key: 'status', label: `Status: ${FULFILLMENT_STATE[status].label}`, onRemove: () => setFilters({ status: '' }) },
    locationId && { key: 'locationId', label: `Location: ${locationName(locationId)}`, onRemove: () => setFilters({ locationId: '' }) },
    orderId && { key: 'orderId', label: `Order: ${orderId}`, onRemove: () => setFilters({ orderId: '' }) },
  ].filter(Boolean);

  return (
    <div className="stack">
      {selfDeliveryOnly && <Alert tone="info">You see self-delivery fulfillments only: your permission in this store is for delivering orders yourself.</Alert>}
      <SavedViewControls entity="fulfillments" current={pickFilters(filters, SAVED_KEYS)} isDefault={isDefault} onApply={applyView} />
      <FilterBar label="Fulfillment filters" active={active} onClearAll={reset}>
        <SearchInput
          label="Order ID"
          help="Exact match."
          value={orderId}
          onChange={(text) => setFilters({ orderId: text.trim().slice(0, 255) }, { replace: true })}
        />
        <Select label="Status" value={status} onChange={(e) => setFilters({ status: e.target.value })} options={[{ value: '', label: 'Any status' }, ...optionsOf(FULFILLMENT_STATE)]} />
        {canReadLocations && (
          <Select
            label="Location"
            value={locationId}
            onChange={(e) => setFilters({ locationId: e.target.value })}
            options={[{ value: '', label: 'Any location' }, ...locationRows.map((l) => ({ value: l.id, label: l.name || l.id }))]}
          />
        )}
      </FilterBar>
      <FulfillmentTable
        storeId={storeId}
        caption={`Fulfillments for store ${storeId}`}
        rows={fulfillments.data?.rows ?? []}
        query={fulfillments}
        empty={
          <EmptyState title={active.length ? 'No fulfillments match these filters' : 'No fulfillments yet'} actions={active.length ? <Button onClick={reset}>Clear filters</Button> : null}>
            <p className="text-muted">{active.length ? 'Clear the filters to see every fulfillment.' : 'Plan a fulfillment from an order’s Fulfillments tab.'}</p>
          </EmptyState>
        }
      />
      {fulfillments.data && fulfillments.data.total > 0 && (
        <Pagination label="Fulfillment pages" page={page} limit={LIMIT} total={fulfillments.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />
      )}
    </div>
  );
}

/** /fulfillments: one store's fulfillments (TASK-011, backend E09-T06). Actions are on each fulfillment's page. */
export function FulfillmentsPage() {
  return <RequireStore>{(storeId) => <FulfillmentList key={storeId} storeId={storeId} />}</RequireStore>;
}

export default FulfillmentsPage;
