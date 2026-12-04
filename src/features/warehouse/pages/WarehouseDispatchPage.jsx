import { Link } from 'react-router';
import { Alert, DataTable, DateText, EmptyState, Pagination, Select, StatusBadge, useUrlFilters } from '@common/components/ui';
import { POLL_LIST_MS, pollEvery } from '@common/query/polling.js';
import { FULFILLMENT_STATE, SELF_DELIVERY_PROVIDER, useFulfillments } from '@features/oms';
import { RequireStore } from '@features/storeconfig';
import { LocationGate } from '../components/LocationPicker.jsx';
import { useWarehouseLocation } from '../hooks/useWarehouse.js';
import { LOCATION_PROBLEM_COPY, locationProblem } from '../utils/warehouse-copy.js';

const LIMIT = 20;
const DISPATCH_POLL = pollEvery(POLL_LIST_MS);
/** The stages of own handling after packing. `status` is one backend filter value (the list takes one). */
export const DISPATCH_STAGES = Object.freeze([
  { value: 'PACKED', label: 'Packed: ready to hand over or ship' },
  { value: 'SHIPPED', label: 'Shipped: on the way' },
  { value: 'DELIVERED', label: 'Delivered' },
]);

function Dispatch({ storeId }) {
  const warehouse = useWarehouseLocation(storeId);
  const { locationId } = warehouse;
  // `page` is the shared page key: it returns to 0 when the stage changes (useUrlFilters).
  const { filters, setFilters } = useUrlFilters({ status: 'PACKED', page: '0' });
  const page = Number(filters.page) || 0;
  const status = DISPATCH_STAGES.some((s) => s.value === filters.status) ? filters.status : 'PACKED';
  // Phase 1: only the store's own handling (SELF_DELIVERY, which covers stall pickup). A scoped caller must pass locationId.
  const list = useFulfillments(storeId, { status, locationId, providerId: SELF_DELIVERY_PROVIDER, page, limit: LIMIT }, { enabled: Boolean(locationId), query: DISPATCH_POLL });
  const problem = locationProblem(list.error);

  return (
    <LocationGate warehouse={warehouse}>
      {(picker) => (
        <div className="stack">
          <div className="toolbar">
            {picker}
            <Select label="Stage" value={status} onChange={(e) => setFilters({ status: e.target.value })} options={DISPATCH_STAGES} />
          </div>
          {!locationId && (
            <EmptyState title="Choose a location">
              <p className="text-muted">Hand-over and delivery are per location. Choose one above.</p>
            </EmptyState>
          )}
          {problem && <Alert tone="warning">{LOCATION_PROBLEM_COPY[problem]}</Alert>}
          {locationId && !problem && (
            <>
              <DataTable
                caption={DISPATCH_STAGES.find((s) => s.value === status).label}
                columns={[
                  { id: 'order', header: 'Order', rowHeader: true, cell: (f) => <Link to={`/warehouse/fulfillments/${encodeURIComponent(f.id)}`}>{f.orderId}</Link> },
                  { id: 'status', header: 'Status', cell: (f) => <StatusBadge status={f.status} map={FULFILLMENT_STATE} /> },
                  { id: 'items', header: 'Items', align: 'end', cell: (f) => f.items?.length ?? 0 },
                  { id: 'changed', header: 'Last change', cell: (f) => <DateText value={f.deliveredAt || f.shippedAt || f.packedAt} /> },
                ]}
                rows={list.data?.rows ?? []}
                getRowLabel={(f) => `fulfillment of order ${f.orderId}`}
                loading={list.isFetching}
                error={list.error}
                onRetry={() => list.refetch()}
                empty={
                  <EmptyState title="Nothing here">
                    <p className="text-muted">No self-delivery or pickup fulfillment is at this stage at this location. Changes made at another station appear within 10 seconds.</p>
                  </EmptyState>
                }
              />
              {list.data && list.data.total > LIMIT && (
                <Pagination label="Dispatch pages" page={page} limit={LIMIT} total={list.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />
              )}
              <p className="field-help">Open a fulfillment to hand it over, ship it or mark it delivered. Carrier fulfillments are handled under Orders, Fulfillments.</p>
            </>
          )}
        </div>
      )}
    </LocationGate>
  );
}

/** /warehouse/dispatch: packed and shipped own-handling fulfillments of one location (TASK-058, backend E12-T05-A). */
export function WarehouseDispatchPage() {
  return <RequireStore>{(storeId) => <Dispatch key={storeId} storeId={storeId} />}</RequireStore>;
}

export default WarehouseDispatchPage;
