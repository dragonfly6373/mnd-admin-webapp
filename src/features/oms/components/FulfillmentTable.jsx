import { Link } from 'react-router';
import { DataTable, DateText, StatusBadge } from '@common/components/ui';
import { useCurrentStore, useStockLocationNames } from '@features/storeconfig';
import { useFulfillmentAccess } from '../hooks/useFulfillments.js';
import { Codes } from '../utils/order-copy.js';
import { FULFILLMENT_STATE, lastChange } from '../utils/fulfillment-copy.js';

const code = (value) => (value ? <code className="text-mono">{value}</code> : <span className="text-muted">None</span>);

/** "2 lines": quantities stay on the detail, where each is shown exactly. */
function itemSummary(fulfillment) {
  const lines = fulfillment.items?.length ?? 0;
  return `${lines} ${lines === 1 ? 'line' : 'lines'}`;
}

/**
 * Fulfillment rows (rendering only; the caller's query supplies them). Location names need inventory.read; without
 * it, or until they load, the ID is shown. `showOrder` adds the order column (left out on the order's own tab).
 */
export function FulfillmentTable({ storeId, caption, rows, query, empty, showOrder = true }) {
  const { canReadLocations } = useFulfillmentAccess();
  const { permissions } = useCurrentStore();
  const canReadOrders = permissions.includes(Codes.ORDER_READ);
  const locationIds = [...new Set(rows.map((f) => f.locationId).filter(Boolean))];
  const names = useStockLocationNames(storeId, locationIds, { enabled: canReadLocations });

  const columns = [
    {
      id: 'fulfillment',
      header: 'Fulfillment',
      rowHeader: true,
      cell: (f) => (
        <div className="stack stack--tight">
          <Link to={`/fulfillments/${encodeURIComponent(f.id)}`}><code className="text-mono">{f.id}</code></Link>
          <p className="text-small text-muted">{itemSummary(f)}</p>
        </div>
      ),
    },
    ...(showOrder
      ? [{ id: 'order', header: 'Order', cell: (f) => (canReadOrders ? <Link to={`/orders/${encodeURIComponent(f.orderId)}`}>{code(f.orderId)}</Link> : code(f.orderId)) }]
      : []),
    { id: 'status', header: 'Status', cell: (f) => <StatusBadge status={f.status} map={FULFILLMENT_STATE} /> },
    { id: 'location', header: 'Location', cell: (f) => (f.locationId ? names.get(f.locationId) ?? f.locationId : code(null)) },
    { id: 'provider', header: 'Provider', cell: (f) => code(f.providerId) },
    {
      id: 'changed',
      header: 'Last change',
      cell: (f) => {
        const at = lastChange(f);
        return at ? <DateText value={at} dateStyle="medium" timeStyle="short" /> : <span className="text-muted">Not packed yet</span>;
      },
    },
  ];

  return (
    <DataTable
      caption={caption}
      columns={columns}
      rows={rows}
      getRowLabel={(f) => `fulfillment ${f.id}`}
      loading={query?.isFetching}
      error={query?.error}
      onRetry={query ? () => query.refetch() : undefined}
      empty={empty}
    />
  );
}
