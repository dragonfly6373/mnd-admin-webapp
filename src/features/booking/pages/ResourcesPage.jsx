import { Link } from 'react-router';
import { PageActions } from '@common/components/layout/PageChrome.jsx';
import { Badge, DataTable, EmptyState, LinkButton } from '@common/components/ui';
import { RequireStore } from '@features/storeconfig';
import { NoAccess } from '../components/NoAccess.jsx';
import { useBookingAccess, useResources } from '../hooks/useBooking.js';
import { KIND_LABEL } from '../utils/booking-copy.js';

function ResourceTable({ storeId, canManage }) {
  const resources = useResources(storeId);
  return (
    <div className="stack">
      {canManage && (
        <PageActions>
          <LinkButton to="/booking/resources/new" variant="primary" icon="plus">New resource</LinkButton>
        </PageActions>
      )}
      <p className="text-muted">Resources are what buyers book: a room, a person or a class. Each has weekly opening hours, from which slots are generated.</p>
      <DataTable
        caption="Booking resources"
        columns={[
          { id: 'name', header: 'Resource', rowHeader: true, cell: (r) => <Link to={`/booking/resources/${encodeURIComponent(r.id)}`}>{r.name}</Link> },
          { id: 'kind', header: 'Kind', cell: (r) => KIND_LABEL[r.kind] ?? r.kind },
          { id: 'zone', header: 'Time zone', cell: (r) => r.timeZone },
          { id: 'slot', header: 'Slot', align: 'end', cell: (r) => `${r.slotMinutes} min${r.bufferMinutes ? ` + ${r.bufferMinutes}` : ''}` },
          { id: 'capacity', header: 'Capacity', align: 'end', cell: (r) => r.capacity },
          { id: 'variant', header: 'Variant', cell: (r) => (r.variantId ? <code className="text-mono">{r.variantId}</code> : <span className="text-muted">Not linked</span>) },
          { id: 'active', header: 'Status', cell: (r) => <Badge tone={r.active ? 'success' : 'neutral'}>{r.active ? 'Active' : 'Inactive'}</Badge> },
        ]}
        rows={resources.data ?? []}
        getRowLabel={(r) => `resource ${r.name}`}
        loading={resources.isFetching}
        error={resources.error}
        onRetry={() => resources.refetch()}
        empty={
          <EmptyState title="No booking resources yet" actions={canManage ? <LinkButton to="/booking/resources/new">New resource</LinkButton> : null}>
            <p className="text-muted">Create a resource, link its bookable variant and set its weekly hours.</p>
          </EmptyState>
        }
      />
    </div>
  );
}

function Gate({ storeId }) {
  const { canRead, canManage } = useBookingAccess();
  return canRead ? <ResourceTable storeId={storeId} canManage={canManage} /> : <NoAccess what="Booking resources" />;
}

/** /booking/resources: the store's booking resources (TASK-027, backend E17-T02). Needs booking.read. */
export function ResourcesPage() {
  return <RequireStore>{(storeId) => <Gate key={storeId} storeId={storeId} />}</RequireStore>;
}

export default ResourcesPage;
