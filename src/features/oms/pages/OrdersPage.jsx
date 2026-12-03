import { Link } from 'react-router';
import {
  Button,
  DataTable,
  DateRangeField,
  DateText,
  EmptyState,
  FilterBar,
  MoneyText,
  Pagination,
  SearchInput,
  Select,
  StatusBadge,
  SavedViewControls, useUrlFilters,
} from '@common/components/ui';
import { pickFilters, useApplySavedFilters } from '@common/hooks/useSavedFilterKeys.js';
import { createdRange } from '@common/utils/date-range.js';
import { formatDate } from '@common/utils/format.js';
import { RequireStore, useSalesChannels } from '@features/storeconfig';
import { useOrderAccess, useOrders } from '../hooks/useOrders.js';
import { currencyOf, FULFILLMENT_STATUS, normalizeSearch, ORDER_STATUS, optionsOf, orderLabel, PAYMENT_STATUS } from '../utils/order-copy.js';

const LIMIT = 20;
const SAVED_KEYS = ['status', 'fulfillmentStatus'];
// `customerId` has no control of its own: other screens link here with it (e.g. a customer's orders, TASK-010).
const DEFAULTS = { q: '', status: '', fulfillmentStatus: '', salesChannelId: '', customerId: '', from: '', to: '', page: '0' };
const dayLabel = (day) => formatDate(`${day}T00:00:00`);

function OrderList({ storeId }) {
  const { canReadContact } = useOrderAccess();
  const { filters, setFilters, reset, isDefault } = useUrlFilters(DEFAULTS);
  const applyView = useApplySavedFilters(setFilters, SAVED_KEYS);
  const page = Number(filters.page) || 0;
  const { q, status, fulfillmentStatus, salesChannelId, customerId, from, to } = filters;
  const orders = useOrders(storeId, { q, status, fulfillmentStatus, salesChannelId, customerId, ...createdRange(from, to), page, limit: LIMIT });
  const channels = useSalesChannels(storeId);
  const channelRows = channels.data ?? [];
  const channelName = (id) => channelRows.find((c) => c.id === id)?.name ?? id;

  const range = from && to ? `${dayLabel(from)} – ${dayLabel(to)}` : from ? `from ${dayLabel(from)}` : to ? `until ${dayLabel(to)}` : '';
  const active = [
    q && { key: 'q', label: `Search: ${q}`, onRemove: () => setFilters({ q: '' }) },
    status && { key: 'status', label: `Status: ${ORDER_STATUS[status]?.label ?? status}`, onRemove: () => setFilters({ status: '' }) },
    fulfillmentStatus && { key: 'fulfillmentStatus', label: `Fulfillment: ${FULFILLMENT_STATUS[fulfillmentStatus]?.label ?? fulfillmentStatus}`, onRemove: () => setFilters({ fulfillmentStatus: '' }) },
    salesChannelId && { key: 'salesChannelId', label: `Channel: ${channelName(salesChannelId)}`, onRemove: () => setFilters({ salesChannelId: '' }) },
    customerId && { key: 'customerId', label: `Customer: ${customerId}`, onRemove: () => setFilters({ customerId: '' }) },
    range && { key: 'created', label: `Placed: ${range}`, onRemove: () => setFilters({ from: '', to: '' }) },
  ].filter(Boolean);

  return (
    <div className="stack">
      <SavedViewControls entity="orders" current={pickFilters(filters, SAVED_KEYS)} isDefault={isDefault} onApply={applyView} />
      <FilterBar label="Order filters" active={active} onClearAll={reset}>
        <SearchInput
          label="Find an order"
          placeholder={canReadContact ? 'Order number, ID or email' : 'Order number or ID'}
          help="Exact match."
          value={q}
          onChange={(text) => setFilters({ q: normalizeSearch(text) }, { replace: true })}
        />
        <Select label="Status" value={status} onChange={(e) => setFilters({ status: e.target.value })} options={[{ value: '', label: 'Any status' }, ...optionsOf(ORDER_STATUS)]} />
        <Select
          label="Fulfillment"
          value={fulfillmentStatus}
          onChange={(e) => setFilters({ fulfillmentStatus: e.target.value })}
          options={[{ value: '', label: 'Any fulfillment' }, ...optionsOf(FULFILLMENT_STATUS)]}
        />
        <Select
          label="Sales channel"
          value={salesChannelId}
          onChange={(e) => setFilters({ salesChannelId: e.target.value })}
          options={[{ value: '', label: 'Any channel' }, ...channelRows.map((c) => ({ value: c.id, label: c.name }))]}
        />
        <DateRangeField legend="Placed" from={from} to={to} onChange={(next) => setFilters({ from: next.from, to: next.to })} />
      </FilterBar>
      <DataTable
        caption={`Orders for store ${storeId}`}
        columns={[
          {
            id: 'order',
            header: 'Order',
            rowHeader: true,
            cell: (o) => (
              <div className="stack stack--tight">
                <Link to={`/orders/${encodeURIComponent(o.id)}`}>{orderLabel(o)}</Link>
                <p className="text-small text-muted"><DateText value={o.createdAt} dateStyle="medium" timeStyle="short" /></p>
              </div>
            ),
          },
          { id: 'status', header: 'Status', cell: (o) => <StatusBadge status={o.status} map={ORDER_STATUS} /> },
          { id: 'fulfillment', header: 'Fulfillment', cell: (o) => <StatusBadge status={o.fulfillmentStatus} map={FULFILLMENT_STATUS} /> },
          { id: 'payment', header: 'Payment (reconciled)', cell: (o) => <StatusBadge status={o.paymentStatus} map={PAYMENT_STATUS} /> },
          { id: 'items', header: 'Lines', align: 'end', cell: (o) => o.itemCount },
          { id: 'total', header: 'Total', align: 'end', cell: (o) => <MoneyText amount={o.total} currency={currencyOf(o)} /> },
          { id: 'channel', header: 'Channel', cell: (o) => (o.salesChannelId ? channelName(o.salesChannelId) : <span className="text-muted">None</span>) },
        ]}
        rows={orders.data?.rows ?? []}
        getRowLabel={(o) => `order ${orderLabel(o)}`}
        loading={orders.isFetching}
        error={orders.error}
        onRetry={() => orders.refetch()}
        empty={
          <EmptyState title={active.length ? 'No orders match these filters' : 'No orders yet'} actions={active.length ? <Button onClick={reset}>Clear filters</Button> : null}>
            <p className="text-muted">
              {active.length ? 'The search matches whole order numbers and IDs only. Clear the filters to see every order.' : 'Orders appear here once customers place them. Draft orders are not listed.'}
            </p>
          </EmptyState>
        }
      />
      {orders.data && orders.data.total > 0 && (
        <Pagination label="Order pages" page={page} limit={LIMIT} total={orders.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />
      )}
    </div>
  );
}

/** /orders: one store's orders, newest first (TASK-011, backend E08-T06-A). Read only. */
export function OrdersPage() {
  return <RequireStore>{(storeId) => <OrderList key={storeId} storeId={storeId} />}</RequireStore>;
}

export default OrdersPage;
