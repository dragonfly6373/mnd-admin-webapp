import { Link } from 'react-router';
import { DataTable, DateText, EmptyState, FilterBar, Pagination, Select, StatusBadge, SavedViewControls, useUrlFilters } from '@common/components/ui';
import { pickFilters, useApplySavedFilters } from '@common/hooks/useSavedFilterKeys.js';
import { ChatNotice } from '../components/ChatNotice.jsx';
import { useCanModerateChat, useChatReports } from '../hooks/useChatReports.js';
import { DEFAULT_STATUS, REPORT_STATUS, STATUS_OPTIONS, excerpt, reasonLabel, reportPath, senderLabel } from '../utils/chat-copy.js';

const LIMIT = 20;
const SAVED_KEYS = ['status'];

function Queue() {
  const { filters, setFilters, reset, isDefault } = useUrlFilters({ page: '0', status: DEFAULT_STATUS });
  const applyView = useApplySavedFilters(setFilters, SAVED_KEYS);
  const page = Number(filters.page) || 0;
  const reports = useChatReports({ page, limit: LIMIT, status: filters.status });
  const active = [filters.status !== DEFAULT_STATUS && { key: 'status', label: `Status: ${REPORT_STATUS[filters.status]?.label ?? filters.status}`, onRemove: () => setFilters({ status: DEFAULT_STATUS }) }].filter(Boolean);
  const shown = REPORT_STATUS[filters.status]?.label.toLowerCase() ?? filters.status;
  return (
    <div className="stack">
      <p className="text-muted">Chat messages that buyers reported, oldest first so the longest-waiting report comes first. Open one to read the conversation and decide.</p>
      <SavedViewControls entity="chat-reports" current={pickFilters(filters, SAVED_KEYS)} isDefault={isDefault} onApply={applyView} />
      <FilterBar label="Chat report filters" active={active} onClearAll={isDefault ? undefined : reset}>
        <Select label="Status" options={STATUS_OPTIONS} value={filters.status} onChange={(e) => setFilters({ status: e.target.value })} />
      </FilterBar>
      <DataTable
        caption="Chat reports"
        columns={[
          { id: 'message', header: 'Reported message', rowHeader: true, cell: (r) => <Link to={reportPath(r.id)}>{excerpt(r.message?.text) || 'Open report'}</Link> },
          { id: 'reason', header: 'Reason', cell: (r) => reasonLabel(r.reason) },
          { id: 'sender', header: 'Sent by', cell: (r) => senderLabel(r.message?.sender) },
          { id: 'status', header: 'Status', cell: (r) => <StatusBadge status={r.status} map={REPORT_STATUS} /> },
          { id: 'order', header: 'Order', cell: (r) => <code className="text-mono">{r.orderId}</code> },
          { id: 'reported', header: 'Reported', cell: (r) => <DateText value={r.reportedAt} /> },
        ]}
        rows={reports.data?.rows ?? []}
        getRowId={(r) => r.id}
        getRowLabel={(r) => `report ${r.id}`}
        loading={reports.isFetching}
        error={reports.error}
        onRetry={() => reports.refetch()}
        empty={
          <EmptyState title={`No ${shown} reports`}>
            <p className="text-muted">{isDefault ? 'Nothing is waiting for review.' : 'Pick another status to see more.'}</p>
          </EmptyState>
        }
      />
      {reports.data && reports.data.total > 0 && <Pagination label="Chat report pages" page={page} limit={LIMIT} total={reports.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />}
    </div>
  );
}

/** /system/chat-reports: the platform review queue of reported chat messages (TASK-039, backend E21-T03). */
export function ChatReportsPage() {
  const canModerate = useCanModerateChat();
  return canModerate ? <Queue /> : <ChatNotice />;
}

export default ChatReportsPage;
