import { useState } from 'react';
import { Link } from 'react-router';
import { DataTable, DateText, EmptyState, FilterBar, Pagination, SavedViewControls, Select, StatusBadge, TextInput, useUrlFilters } from '@common/components/ui';
import { pickFilters, useApplySavedFilters } from '@common/hooks/useSavedFilterKeys.js';
import { RequireStore, useCurrentStore } from '@features/storeconfig';
import { NoAccess } from '../components/NoAccess.jsx';
import { TransitionDialog } from '../components/TransitionDialog.jsx';
import { useBookingAccess, useResources, useRoster } from '../hooks/useBooking.js';
import { BOOKING_STATUS } from '../utils/booking-copy.js';
import { rosterWindow } from '../utils/day-window.js';
import { formatInZone } from '../utils/time-zone.js';
import { ACTIONS, actionsFor } from '../utils/transition.js';

const LIMIT = 20;
// Saved with a view (TASK-051): the status only. Days move on, and a slot ID is a deep link (TASK-037, decision 2026-12-03 H).
const SAVED_KEYS = ['status'];
const DEFAULTS = { status: '', from: '', to: '', slotId: '', page: '0' };

function Roster({ storeId, canManage }) {
  const { permissions } = useCurrentStore();
  const canSeeOrders = permissions.includes('order.read');
  const { filters, setFilters, isDefault } = useUrlFilters(DEFAULTS);
  const applyView = useApplySavedFilters(setFilters, SAVED_KEYS);
  const page = Number(filters.page) || 0;
  const window = rosterWindow(filters.from, filters.to);
  const roster = useRoster(storeId, { status: filters.status, slotId: filters.slotId, from: window.from, to: window.to, page, limit: LIMIT }, { enabled: !window.error });
  const resources = useResources(storeId);
  const byId = Object.fromEntries((resources.data ?? []).map((r) => [r.id, r]));
  const [open, setOpen] = useState(null); // { booking, action }

  const columns = [
    { id: 'start', header: 'Starts', rowHeader: true, cell: (b) => formatInZone(b.startsAt, byId[b.resourceId]?.timeZone) },
    { id: 'resource', header: 'Resource', cell: (b) => byId[b.resourceId]?.name ?? <code className="text-mono">{b.resourceId}</code> },
    { id: 'qty', header: 'Places', align: 'end', cell: (b) => b.quantity },
    { id: 'customer', header: 'Customer ID', cell: (b) => <code className="text-mono">{b.customerId}</code> },
    { id: 'order', header: 'Order', cell: (b) => (canSeeOrders ? <Link to={`/orders/${encodeURIComponent(b.orderId)}`}>{b.orderId}</Link> : <code className="text-mono">{b.orderId}</code>) },
    { id: 'status', header: 'Status', cell: (b) => <StatusBadge status={b.status} map={BOOKING_STATUS} /> },
    { id: 'note', header: 'Details', cell: (b) => <Details booking={b} /> },
  ];
  const rowActions = canManage
    ? (b) => actionsFor(b.status).map((id) => ({ id, label: ACTIONS[id].label, icon: ACTIONS[id].icon, onSelect: () => setOpen({ booking: b, action: id }) }))
    : undefined;

  return (
    <div className="stack">
      <p className="text-muted">
        Bookings for this store, soonest first. Buyers are shown only by an opaque customer ID. {canManage ? 'Choose a row action to check in, complete, mark a no-show or cancel; a cancellation does not refund.' : 'Changing a booking needs the booking manage permission.'}
      </p>
      <SavedViewControls entity="bookings" current={pickFilters(filters, SAVED_KEYS)} isDefault={isDefault} onApply={applyView} />
      <FilterBar label="Booking filters">
        <Select label="Status" value={filters.status} onChange={(e) => setFilters({ status: e.target.value })} options={[{ value: '', label: 'Any status' }, ...Object.entries(BOOKING_STATUS).map(([value, { label }]) => ({ value, label }))]} />
        <TextInput type="date" label="From day" value={filters.from} onChange={(e) => setFilters({ from: e.target.value })} />
        <TextInput type="date" label="To day" value={filters.to} onChange={(e) => setFilters({ to: e.target.value })} error={window.error} />
        <TextInput label="Slot ID" value={filters.slotId} onChange={(e) => setFilters({ slotId: e.target.value.trim() }, { replace: true })} />
      </FilterBar>
      <DataTable
        caption="Bookings"
        columns={columns}
        rows={window.error ? [] : roster.data?.rows ?? []}
        getRowId={(b) => b.instanceId}
        getRowLabel={(b) => `booking at ${b.startsAt}`}
        loading={roster.isFetching}
        error={roster.error}
        onRetry={() => roster.refetch()}
        rowActions={rowActions}
        empty={
          <EmptyState title="No bookings match">
            <p className="text-muted">Bookings appear here once a buyer pays for a booked slot.</p>
          </EmptyState>
        }
      />
      {roster.data && roster.data.total > 0 && <Pagination label="Booking pages" page={page} limit={LIMIT} total={roster.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />}
      {open && <TransitionDialog storeId={storeId} booking={open.booking} action={open.action} resource={byId[open.booking.resourceId]} onClose={() => setOpen(null)} />}
    </div>
  );
}

function Details({ booking }) {
  if (booking.status === 'CANCELED') return <span>{booking.cancelReasonCode ?? 'Canceled'}{booking.canceledAt && <> · <DateText value={booking.canceledAt} dateStyle="short" timeStyle="short" /></>}</span>;
  if (booking.status === 'COMPLETED' && booking.completedAt) return <DateText value={booking.completedAt} dateStyle="short" timeStyle="short" />;
  if (booking.status === 'CHECKED_IN' && booking.checkedInAt) return <DateText value={booking.checkedInAt} dateStyle="short" timeStyle="short" />;
  return <span className="text-muted">—</span>;
}

function Gate({ storeId }) {
  const { canRead, canManage } = useBookingAccess();
  return canRead ? <Roster storeId={storeId} canManage={canManage} /> : <NoAccess what="Bookings" />;
}

/** /booking/bookings: the store's roster with the four staff transitions (TASK-027, backend E17-T06). */
export function BookingsPage() {
  return <RequireStore>{(storeId) => <Gate key={storeId} storeId={storeId} />}</RequireStore>;
}

export default BookingsPage;
