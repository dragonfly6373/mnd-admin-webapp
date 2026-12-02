import { useCallback } from 'react';
import { useNavigate, useParams } from 'react-router';
import { usePageTitle } from '@common/components/layout/PageChrome.jsx';
import { EmptyState, ErrorState, LinkButton, LoadingState, useNotify } from '@common/components/ui';
import { RequireStore } from '@features/storeconfig';
import { BlackoutsCard } from '../components/BlackoutsCard.jsx';
import { NoAccess } from '../components/NoAccess.jsx';
import { ResourceForm } from '../components/ResourceForm.jsx';
import { ScheduleCard } from '../components/ScheduleCard.jsx';
import { useBookingAccess, useCreateResource, useResource, useUpdateResource } from '../hooks/useBooking.js';

function NewResource({ storeId, canManage }) {
  const navigate = useNavigate();
  const { notify } = useNotify();
  const create = useCreateResource(storeId);
  const saved = useCallback(
    (resource) => {
      notify({ tone: 'success', title: 'Resource created', body: 'Set its weekly schedule next.' });
      navigate(`/booking/resources/${encodeURIComponent(resource.id)}`, { replace: true });
    },
    [navigate, notify],
  );
  return <ResourceForm resource={null} canEdit={canManage} mutation={create} onSaved={saved} />;
}

function EditResource({ storeId, resource, canManage }) {
  const update = useUpdateResource(storeId, resource.id);
  const { notify } = useNotify();
  usePageTitle(resource.name);
  const saved = useCallback(() => notify({ tone: 'success', title: 'Resource saved' }), [notify]);
  return (
    <div className="stack">
      <p>
        <LinkButton to={`/booking/slots?resourceId=${encodeURIComponent(resource.id)}`} icon="calendar-clock-outline">View slots</LinkButton>
      </p>
      {/* key: a saved resource has a new version, so the form restarts from it */}
      <ResourceForm key={resource.version} resource={resource} canEdit={canManage} mutation={update} onSaved={saved} />
      <ScheduleCard key={`schedule-${resource.id}`} storeId={storeId} resource={resource} canEdit={canManage} />
      <BlackoutsCard key={`blackouts-${resource.id}`} storeId={storeId} resource={resource} canEdit={canManage} />
    </div>
  );
}

function Detail({ storeId, resourceId, canManage }) {
  const resource = useResource(storeId, resourceId);
  if (resource.isPending) return <LoadingState label="Loading the resource…" />;
  if (resource.error?.kind === 'not-found') {
    return (
      <EmptyState title="Resource not found" actions={<LinkButton to="/booking/resources">Back to resources</LinkButton>}>
        <p className="text-muted">It was removed, or it belongs to another store.</p>
      </EmptyState>
    );
  }
  if (resource.error) return <ErrorState error={resource.error} onRetry={() => resource.refetch()} />;
  return <EditResource storeId={storeId} resource={resource.data} canManage={canManage} />;
}

function Gate({ storeId }) {
  const { id } = useParams();
  const { canRead, canManage } = useBookingAccess();
  if (id) return canRead ? <Detail storeId={storeId} resourceId={id} canManage={canManage} /> : <NoAccess what="Booking resources" />;
  return canManage ? <NewResource storeId={storeId} canManage /> : <NoAccess what="Booking resources" />;
}

/** /booking/resources/new and /booking/resources/:id (TASK-027, backend E17-T02). */
export function ResourcePage() {
  return <RequireStore>{(storeId) => <Gate key={storeId} storeId={storeId} />}</RequireStore>;
}

export default ResourcePage;
