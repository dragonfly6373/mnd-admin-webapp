import { Alert, DataTable, DateText, EmptyState, FilterBar, Pagination, Select, StatusBadge, TextInput, useUrlFilters } from '@common/components/ui';
import { OpsNotice } from '../components/OpsNotice.jsx';
import { useCanReadNotifications, useNotificationProviders, useNotifications } from '../hooks/useOpsReads.js';
import { NOTIFICATION_STATUS, NOTIFICATION_STATUS_OPTIONS, dayBound, describeOpsFailure } from '../utils/ops-copy.js';

const LIMIT = 20;
const DEFAULTS = { page: '0', status: '', channel: '', providerId: '', resourceType: '', resourceId: '', from: '', to: '' };

function Providers() {
  const providers = useNotificationProviders();
  if (providers.isPending || providers.error || !providers.data?.length) return null;
  return (
    <p className="text-muted text-small">
      Providers: {providers.data.map((p) => `${p.name || p.handle} (${p.channels.join(', ') || 'no channels'}${p.isEnabled ? '' : ', disabled'})`).join('; ')}
    </p>
  );
}

function Log() {
  const { filters, setFilters, reset, isDefault } = useUrlFilters(DEFAULTS);
  const providers = useNotificationProviders();
  const page = Number(filters.page) || 0;
  const params = {
    page,
    limit: LIMIT,
    status: filters.status,
    channel: filters.channel.trim(),
    providerId: filters.providerId,
    resourceType: filters.resourceType.trim(),
    resourceId: filters.resourceId.trim(),
    from: dayBound(filters.from),
    to: dayBound(filters.to, true),
  };
  const log = useNotifications(params);
  const providerOptions = [{ value: '', label: 'Any provider' }, ...(providers.data ?? []).map((p) => ({ value: p.id, label: p.name || p.handle }))];
  const active = [
    filters.status && { key: 'status', label: `Status: ${NOTIFICATION_STATUS[filters.status]?.label ?? filters.status}`, onRemove: () => setFilters({ status: '' }) },
    filters.channel && { key: 'channel', label: `Channel: ${filters.channel}`, onRemove: () => setFilters({ channel: '' }) },
    filters.providerId && { key: 'providerId', label: `Provider: ${providerOptions.find((o) => o.value === filters.providerId)?.label ?? filters.providerId}`, onRemove: () => setFilters({ providerId: '' }) },
    filters.resourceType && { key: 'resourceType', label: `Resource type: ${filters.resourceType}`, onRemove: () => setFilters({ resourceType: '' }) },
    filters.resourceId && { key: 'resourceId', label: `Resource: ${filters.resourceId}`, onRemove: () => setFilters({ resourceId: '' }) },
    filters.from && { key: 'from', label: `From: ${filters.from}`, onRemove: () => setFilters({ from: '' }) },
    filters.to && { key: 'to', label: `To: ${filters.to}`, onRemove: () => setFilters({ to: '' }) },
  ].filter(Boolean);
  const text = (key) => ({ value: filters[key], onChange: (e) => setFilters({ [key]: e.target.value }, { replace: true }) });
  return (
    <div className="stack">
      <p className="text-muted">
        Delivery log of the store notifications, newest first. It shows what was sent and how it ended, never the recipient or the message data. Read-only: there is no retry yet.
      </p>
      <Providers />
      <FilterBar label="Notification filters" active={active} onClearAll={isDefault ? undefined : reset}>
        <Select label="Status" options={NOTIFICATION_STATUS_OPTIONS} value={filters.status} onChange={(e) => setFilters({ status: e.target.value })} />
        <TextInput label="Channel" {...text('channel')} />
        <Select label="Provider" options={providerOptions} value={filters.providerId} onChange={(e) => setFilters({ providerId: e.target.value })} />
        <TextInput label="Resource type" {...text('resourceType')} />
        <TextInput label="Resource ID" {...text('resourceId')} />
        <TextInput label="From" type="date" {...text('from')} />
        <TextInput label="To" type="date" {...text('to')} />
      </FilterBar>
      {log.error?.kind === 'validation' && <Alert tone="danger" title="Filter refused.">{describeOpsFailure(log.error)}</Alert>}
      <DataTable
        caption="Notification deliveries"
        columns={[
          { id: 'created', header: 'Created', rowHeader: true, cell: (r) => <DateText value={r.createdAt} dateStyle="medium" timeStyle="short" /> },
          { id: 'status', header: 'Status', cell: (r) => <StatusBadge status={r.status} map={NOTIFICATION_STATUS} /> },
          { id: 'channel', header: 'Channel', cell: (r) => r.channel },
          { id: 'template', header: 'Template', cell: (r) => <code className="text-mono">{r.template}</code> },
          { id: 'provider', header: 'Provider', cell: (r) => r.providerHandle ?? <span className="text-muted">-</span> },
          { id: 'resource', header: 'Resource', cell: (r) => (r.resourceType ? <span>{r.resourceType} <code className="text-mono">{r.resourceId}</code></span> : <span className="text-muted">-</span>) },
          { id: 'attempts', header: 'Attempts', align: 'end', cell: (r) => r.attemptCount },
          { id: 'failure', header: 'Failure', cell: (r) => r.failureReason ?? <span className="text-muted">-</span> },
        ]}
        rows={log.data?.rows ?? []}
        getRowId={(r) => r.id}
        getRowLabel={(r) => `notification ${r.template} at ${r.createdAt}`}
        loading={log.isFetching}
        error={log.error?.kind === 'validation' ? undefined : log.error}
        onRetry={() => log.refetch()}
        empty={<EmptyState title="No notifications"><p className="text-muted">{isDefault ? 'Nothing has been sent yet.' : 'Change or clear a filter to see more.'}</p></EmptyState>}
      />
      {log.data && log.data.total > 0 && <Pagination label="Notification pages" page={page} limit={LIMIT} total={log.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />}
    </div>
  );
}

/** /system/notifications: the platform notification delivery log (TASK-013, store E11-T07; read-only). */
export function NotificationsPage() {
  const can = useCanReadNotifications();
  return can ? <Log /> : <OpsNotice title="The notification log is not available to you" what="Viewing the notification delivery log needs the notifications read permission." />;
}

export default NotificationsPage;
