import { useState } from 'react';
import { DataTable, DateText, EmptyState, FilterBar, MoneyText, Pagination, Select, StatusBadge, useUrlFilters } from '@common/components/ui';
import { StallStatus } from '../api/localmarket-api.js';
import { StallReviewDialog } from '../components/StallReviewDialog.jsx';
import { StallFeeDialog } from '../components/StallFeeDialog.jsx';
import { useStallQueue } from '../hooks/useLocalMarket.js';
import { MODULE_OFF, STALL_STATUS } from '../utils/stall-copy.js';
import { fulfillmentLabel, hoursLabel, locationLabel } from '../utils/stall-form.js';

const LIMIT = 20;

// Fee actions (backend E19-T07) work on a stall that has an account, whatever its review status.
const FEE_ACTIONS = [
  { id: 'fee-topup', label: 'Record fee top-up', icon: 'plus' },
  { id: 'fee-adjust', label: 'Adjust fee balance', icon: 'receipt-text-outline' },
  { id: 'fee-setting', label: 'Set daily fee', icon: 'pencil-outline' },
];
const FEE_MODE = { 'fee-topup': 'topup', 'fee-adjust': 'adjust', 'fee-setting': 'setting' };

// The actions the backend accepts from each status (StallReviewService); anything else is a 409.
const ACTIONS = {
  [StallStatus.PENDING]: [
    { id: 'approve', label: 'Approve', icon: 'check' },
    { id: 'reject', label: 'Reject', icon: 'close' },
  ],
  [StallStatus.VERIFIED]: [{ id: 'suspend', label: 'Suspend', icon: 'pause-circle-outline' }, ...FEE_ACTIONS],
  [StallStatus.SUSPENDED]: [{ id: 'reinstate', label: 'Reinstate', icon: 'play-circle-outline' }, ...FEE_ACTIONS],
  [StallStatus.REJECTED]: [],
};

const EMPTY = {
  [StallStatus.PENDING]: ['No applications waiting', 'New stall applications appear here, oldest first.'],
  [StallStatus.VERIFIED]: ['No verified stalls', 'Stalls appear here once approved.'],
  [StallStatus.REJECTED]: ['No rejected applications', 'Rejected applications are kept here with their reason.'],
  [StallStatus.SUSPENDED]: ['No suspended stalls', 'Suspended stalls appear here until reinstated.'],
};

function StallCell({ stall }) {
  const where = locationLabel(stall);
  return (
    <>
      {stall.displayName}
      {where && <p className="text-small text-muted">{where}</p>}
    </>
  );
}

/** The stall's own daily fee, or the cluster's default when it has none (backend E19-T17: `null` = the cluster default). */
function DailyFeeCell({ stall }) {
  if (stall.dailyFeeOverride === undefined) return '—';
  if (stall.dailyFeeOverride === null) return <span className="text-muted">Cluster default</span>;
  return <MoneyText amount={stall.dailyFeeOverride} currency="VND" />;
}

function ReviewedCell({ stall }) {
  if (!stall.reviewedAt) return '—';
  return (
    <>
      <DateText value={stall.reviewedAt} />
      {stall.reviewReason && <p className="text-small text-muted">{stall.reviewReason}</p>}
    </>
  );
}

/** /system/local-market/stalls: the platform review queue for stall applications (TASK-022, backend E19-T03). */
export function StallReviewPage() {
  const { filters, setFilters } = useUrlFilters({ status: StallStatus.PENDING, page: '0' });
  const status = STALL_STATUS[filters.status] ? filters.status : StallStatus.PENDING;
  const page = Number(filters.page) || 0;
  const queue = useStallQueue({ status, page, limit: LIMIT });
  const [open, setOpen] = useState(null); // { stall, action }
  const rows = queue.data?.rows ?? [];
  const off = queue.error?.kind === 'not-found';
  const [emptyTitle, emptyBody] = EMPTY[status];

  const columns = [
    { id: 'stall', header: 'Stall', rowHeader: true, cell: (s) => <StallCell stall={s} /> },
    { id: 'fulfillment', header: 'Fulfillment', cell: fulfillmentLabel },
    { id: 'hours', header: 'Default hours', cell: hoursLabel },
    { id: 'cluster', header: 'Cluster', cell: (s) => <code className="text-mono">{s.clusterId}</code> },
    { id: 'status', header: 'Status', cell: (s) => <StatusBadge status={s.verificationStatus} map={STALL_STATUS} /> },
    { id: 'fee', header: 'Daily fee', cell: (s) => <DailyFeeCell stall={s} /> },
    { id: 'applied', header: 'Applied', cell: (s) => <DateText value={s.createdAt} /> },
    status === StallStatus.PENDING
      ? { id: 'applicant', header: 'Applicant', cell: (s) => <code className="text-mono">{s.applicantAuthIdentityId}</code> }
      : { id: 'reviewed', header: 'Reviewed', cell: (s) => <ReviewedCell stall={s} /> },
    ...(status === StallStatus.VERIFIED || status === StallStatus.SUSPENDED
      ? [{ id: 'store', header: 'Store', cell: (s) => <code className="text-mono">{s.storeId}</code> }]
      : []),
  ];
  const actions = ACTIONS[status];

  return (
    <div className="stack">
      <FilterBar label="Stall filters">
        <Select
          label="Status"
          value={status}
          onChange={(e) => setFilters({ status: e.target.value })}
          options={Object.entries(STALL_STATUS).map(([value, { label }]) => ({ value, label }))}
        />
      </FilterBar>
      {off ? (
        <EmptyState title="Local market is not available">
          <p className="text-muted">{MODULE_OFF}</p>
        </EmptyState>
      ) : (
        <DataTable
          caption={`${STALL_STATUS[status].label} stalls`}
          columns={columns}
          rows={rows}
          getRowLabel={(s) => `stall ${s.displayName}`}
          loading={queue.isFetching}
          error={queue.error}
          onRetry={() => queue.refetch()}
          rowActions={actions.length ? (s) => actions.map((a) => ({ ...a, onSelect: () => setOpen({ stall: s, action: a.id }) })) : undefined}
          empty={
            <EmptyState title={emptyTitle}>
              <p className="text-muted">{emptyBody}</p>
            </EmptyState>
          }
        />
      )}
      {queue.data && queue.data.total > 0 && (
        <Pagination label="Stall pages" page={page} limit={LIMIT} total={queue.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />
      )}
      <p className="text-small text-muted">
        Before approving, link the stall’s stock location to its cluster’s sales channel. Approval creates the stall’s store and gives the applicant the owner role.
      </p>
      {open && FEE_MODE[open.action] && <StallFeeDialog stall={open.stall} mode={FEE_MODE[open.action]} onClose={() => setOpen(null)} />}
      {open && !FEE_MODE[open.action] && <StallReviewDialog stall={open.stall} action={open.action} onClose={() => setOpen(null)} />}
    </div>
  );
}

export default StallReviewPage;
