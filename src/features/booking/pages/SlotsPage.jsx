import { Link } from 'react-router';
import { DataTable, EmptyState, FilterBar, Select, StatusBadge, TextInput, useUrlFilters } from '@common/components/ui';
import { RequireStore } from '@features/storeconfig';
import { NoAccess } from '../components/NoAccess.jsx';
import { useBookingAccess, useResources, useSlots } from '../hooks/useBooking.js';
import { SLOT_STATUS } from '../utils/booking-copy.js';
import { defaultSlotDays, slotWindow } from '../utils/day-window.js';
import { formatInZone } from '../utils/time-zone.js';

function SlotTable({ storeId }) {
  const defaults = defaultSlotDays();
  const { filters, setFilters } = useUrlFilters({ resourceId: '', from: '', to: '' });
  const from = filters.from || defaults.from;
  const to = filters.to || defaults.to;
  const window = slotWindow(from, to);
  const resources = useResources(storeId);
  const byId = Object.fromEntries((resources.data ?? []).map((r) => [r.id, r]));
  const slots = useSlots(storeId, { resourceId: filters.resourceId, from: window.from, to: window.to }, { enabled: !window.error });

  return (
    <div className="stack">
      <p className="text-muted">Slots are generated from each resource's weekly hours. Times are in the resource's own time zone. This list is read only.</p>
      <FilterBar label="Slot filters">
        <Select label="Resource" value={filters.resourceId} onChange={(e) => setFilters({ resourceId: e.target.value })} options={[{ value: '', label: 'All resources' }, ...(resources.data ?? []).map((r) => ({ value: r.id, label: r.name }))]} />
        <TextInput type="date" label="From day" value={from} onChange={(e) => setFilters({ from: e.target.value })} />
        <TextInput type="date" label="To day" value={to} onChange={(e) => setFilters({ to: e.target.value })} error={window.error} />
      </FilterBar>
      <DataTable
        caption="Booking slots"
        columns={[
          { id: 'start', header: 'Starts', rowHeader: true, cell: (s) => formatInZone(s.startsAt, byId[s.resourceId]?.timeZone) },
          { id: 'end', header: 'Ends', cell: (s) => formatInZone(s.endsAt, byId[s.resourceId]?.timeZone) },
          { id: 'resource', header: 'Resource', cell: (s) => (byId[s.resourceId] ? <Link to={`/booking/resources/${encodeURIComponent(s.resourceId)}`}>{byId[s.resourceId].name}</Link> : <code className="text-mono">{s.resourceId}</code>) },
          { id: 'booked', header: 'Booked', align: 'end', cell: (s) => `${s.bookedQuantity} / ${s.capacity}` },
          { id: 'held', header: 'On hold', align: 'end', cell: (s) => s.heldQuantity },
          { id: 'min', header: 'Minimum', align: 'end', cell: (s) => s.minParticipants ?? '—' },
          { id: 'status', header: 'Status', cell: (s) => <StatusBadge status={s.status} map={SLOT_STATUS} /> },
        ]}
        rows={window.error ? [] : slots.data ?? []}
        getRowLabel={(s) => `slot starting ${s.startsAt}`}
        loading={slots.isFetching}
        error={slots.error}
        onRetry={() => slots.refetch()}
        empty={
          <EmptyState title="No slots in this window">
            <p className="text-muted">Slots appear once a resource is active and has weekly hours. Closed slots stay listed with their bookings.</p>
          </EmptyState>
        }
      />
    </div>
  );
}

function Gate({ storeId }) {
  const { canRead } = useBookingAccess();
  return canRead ? <SlotTable storeId={storeId} /> : <NoAccess what="Booking slots" />;
}

/** /booking/slots: generated slots with their held and booked counts (TASK-027, backend E17-T02). */
export function SlotsPage() {
  return <RequireStore>{(storeId) => <Gate key={storeId} storeId={storeId} />}</RequireStore>;
}

export default SlotsPage;
