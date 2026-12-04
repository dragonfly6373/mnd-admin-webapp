import { Link } from 'react-router';
import { Alert, Badge, DataTable, EmptyState, Pagination } from '@common/components/ui';
import { RequireStore } from '@features/storeconfig';
import { LocationGate } from '../components/LocationPicker.jsx';
import { isOwnHandling, ProviderBadge } from '../components/FulfillmentSummary.jsx';
import { usePickList, useWarehouseLocation } from '../hooks/useWarehouse.js';
import { pickProgress } from '../utils/pick.js';
import { LOCATION_PROBLEM_COPY, locationProblem } from '../utils/warehouse-copy.js';

const LIMIT = 20;

function PickState({ view }) {
  const { done, items, complete } = pickProgress(view);
  if (complete) return <Badge tone="success">Ready to pack</Badge>;
  if (done === 0 && view.picks.every((p) => Number(p.pickedQuantity) === 0)) return <Badge tone="neutral">Not started</Badge>;
  return <Badge tone="warning">In progress ({done} of {items} done)</Badge>;
}

function PickList({ storeId }) {
  const warehouse = useWarehouseLocation(storeId);
  const { locationId, page, setPage } = warehouse;
  const list = usePickList(storeId, { locationId, page, limit: LIMIT });
  const problem = locationProblem(list.error);

  return (
    <LocationGate warehouse={warehouse}>
      {(picker) => (
        <div className="stack">
          {picker}
          {!locationId && (
            <EmptyState title="Choose a location">
              <p className="text-muted">The pick list is per location. Choose one above to see what is waiting to be picked there.</p>
            </EmptyState>
          )}
          {problem && <Alert tone="warning">{LOCATION_PROBLEM_COPY[problem]}</Alert>}
          {locationId && !problem && (
            <>
              <DataTable
                caption="Waiting to be picked"
                columns={[
                  {
                    id: 'order',
                    header: 'Order',
                    rowHeader: true,
                    cell: (v) => <Link to={`/warehouse/fulfillments/${encodeURIComponent(v.fulfillment.id)}`}>{v.fulfillment.orderId}</Link>,
                  },
                  { id: 'items', header: 'Items', align: 'end', cell: (v) => v.fulfillment.items.length },
                  { id: 'progress', header: 'Picking', cell: (v) => <PickState view={v} /> },
                  { id: 'provider', header: 'Handled by', cell: (v) => <ProviderBadge fulfillment={v.fulfillment} /> },
                ]}
                rows={list.data?.rows ?? []}
                getRowId={(v) => v.fulfillment.id}
                getRowLabel={(v) => `fulfillment of order ${v.fulfillment.orderId}`}
                loading={list.isFetching}
                error={list.error}
                onRetry={() => list.refetch()}
                empty={
                  <EmptyState title="Nothing to pick">
                    <p className="text-muted">No planned fulfillment is waiting at this location. New ones appear here within 10 seconds.</p>
                  </EmptyState>
                }
              />
              {list.data && list.data.total > LIMIT && (
                <Pagination label="Pick list pages" page={page} limit={LIMIT} total={list.data.total} onPageChange={setPage} />
              )}
              {(list.data?.rows ?? []).some((v) => !isOwnHandling(v.fulfillment)) && (
                <Alert tone="info">Carrier fulfillments are listed but handled under Orders, Fulfillments: labels and tracking are not part of the Warehouse area yet.</Alert>
              )}
              <p className="field-help">Updates every 10 seconds while this tab is open. Picking records progress only; stock is used up when the fulfillment ships.</p>
            </>
          )}
        </div>
      )}
    </LocationGate>
  );
}

/** /warehouse/picking: the pick list of one location (TASK-057, backend E12-T03-A). */
export function WarehousePickPage() {
  return <RequireStore>{(storeId) => <PickList key={storeId} storeId={storeId} />}</RequireStore>;
}

export default WarehousePickPage;
