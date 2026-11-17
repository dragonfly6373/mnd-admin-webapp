import {
  DataTable,
  DateText,
  EmptyState,
  FilterBar,
  LinkButton,
  Pagination,
  Select,
  StatusBadge,
  useNotify,
  useUrlFilters,
} from '@common/components/ui';
import { RequireStore } from '@features/storeconfig';
import { useReports, useResolveReport } from '../hooks/useModeration.js';
import { describeModerationFailure, reasonLabel, REPORT_STATUS } from '../utils/moderation-copy.js';

const LIMIT = 20;

function ReportsList({ storeId }) {
  const { filters, setFilters } = useUrlFilters({ status: 'open', page: '0' });
  const page = Number(filters.page) || 0;
  const reports = useReports(storeId, { status: filters.status, page, limit: LIMIT });
  const resolve = useResolveReport(storeId);
  const { notify } = useNotify();
  const rows = reports.data?.rows ?? [];

  const decide = (report, outcome) =>
    resolve.mutate(
      { reportId: report.id, outcome },
      {
        onSuccess: () => notify({ tone: 'success', title: outcome === 'RESOLVE' ? 'Report resolved' : 'Report dismissed' }),
        onError: (error) => notify({ tone: 'danger', title: 'Report not updated', body: describeModerationFailure(error, 'report') }),
      },
    );

  return (
    <div className="stack">
      <FilterBar label="Report filters">
        <Select
          label="Status"
          value={filters.status}
          onChange={(e) => setFilters({ status: e.target.value })}
          options={Object.entries(REPORT_STATUS).map(([value, { label }]) => ({ value, label }))}
        />
        <LinkButton to="/feedback/reviews?reported=true" icon="star-outline">Reported reviews</LinkButton>
      </FilterBar>
      <DataTable
        caption={`${REPORT_STATUS[filters.status]?.label ?? ''} review reports for store ${storeId}`}
        columns={[
          { id: 'reason', header: 'Reason', rowHeader: true, cell: (r) => reasonLabel(r.reasonCode) },
          { id: 'note', header: 'Reporter note', cell: (r) => r.note || <span className="text-muted">None</span> },
          { id: 'review', header: 'Review', cell: (r) => <code className="text-mono">{r.reviewId}</code> },
          { id: 'status', header: 'Status', cell: (r) => <StatusBadge status={r.status} map={REPORT_STATUS} /> },
          { id: 'created', header: 'Reported', cell: (r) => <DateText value={r.createdAt} /> },
          { id: 'resolved', header: 'Closed', cell: (r) => (r.resolvedAt ? <DateText value={r.resolvedAt} /> : '—') },
        ]}
        rows={rows}
        getRowLabel={(r) => `report ${r.id}`}
        loading={reports.isFetching}
        error={reports.error}
        onRetry={() => reports.refetch()}
        rowActions={
          filters.status === 'open'
            ? (r) => [
                { id: 'resolve', label: 'Mark resolved', icon: 'check', onSelect: () => decide(r, 'RESOLVE') },
                { id: 'dismiss', label: 'Dismiss', icon: 'close', onSelect: () => decide(r, 'DISMISS') },
              ]
            : undefined
        }
        empty={<EmptyState title={filters.status === 'open' ? 'No open reports' : 'No reports here'}><p className="text-muted">Reports from customers appear here.</p></EmptyState>}
      />
      {reports.data && reports.data.total > 0 && (
        <Pagination label="Report pages" page={page} limit={LIMIT} total={reports.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />
      )}
      <p className="text-small text-muted">Resolving or dismissing a report only closes the report. To hide the review itself, use the Reviews page.</p>
    </div>
  );
}

/** /feedback/reports: the store's review report queue (TASK-019). */
export function ReportsPage() {
  return <RequireStore>{(storeId) => <ReportsList storeId={storeId} />}</RequireStore>;
}

export default ReportsPage;
