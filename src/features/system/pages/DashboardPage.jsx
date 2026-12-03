import { useId } from 'react';
import { Link } from 'react-router';
import { Card, DateText, ErrorState, LoadingState, MetricCard, StatusBadge } from '@common/components/ui';
import { useDashboardSummary, useHasDashboardSections } from '../hooks/useDashboard.js';
import { INDEX_STATUS } from '../utils/ops-copy.js';

// Each block is a region named by its heading. Names must stay unique among the page landmarks: the toast region is
// already called "Notifications", so the notification block says "Notification delivery".
function Section({ title, to, linkLabel, children }) {
  const headingId = useId();
  return (
    <section className="stack" aria-labelledby={headingId}>
      <h2 id={headingId}>{title}</h2>
      <div className="content-grid">{children}</div>
      <p><Link to={to}>{linkLabel}</Link></p>
    </section>
  );
}

function Summary() {
  const summary = useDashboardSummary();
  if (summary.isPending) return <LoadingState label="Loading the platform summary…" />;
  if (summary.error) return <ErrorState error={summary.error} onRetry={() => summary.refetch()} />;
  const { workflows, notifications, search, generatedAt } = summary.data;
  return (
    <div className="stack">
      {workflows && (
        <Section title="Workflows" to="/system/workflows" linkLabel="Open workflow runs">
          <MetricCard label="Failed runs" value={workflows.failed} hint={workflows.oldestFailedAt ? <>Waiting since <DateText value={workflows.oldestFailedAt} dateStyle="medium" timeStyle="short" /></> : 'None waiting'} />
          <MetricCard label="Running now" value={workflows.running} />
        </Section>
      )}
      {notifications && (
        <Section title="Notification delivery" to="/system/notifications" linkLabel="Open the delivery log">
          <MetricCard label="Failed in the last 24 hours" value={notifications.failedLast24h} />
          <MetricCard label="Pending for over 1 hour" value={notifications.pendingOlderThan1h} />
        </Section>
      )}
      {search && (
        <Section title="Search" to="/system/search-indexes" linkLabel="Open the search indexes">
          <MetricCard label="Active index status" value={search.activeVersionStatus ? <StatusBadge status={search.activeVersionStatus} map={INDEX_STATUS} /> : 'No active index'} />
          <MetricCard
            label="Latest sync"
            value={search.lastSyncError ? 'Failed' : search.lastSyncAt ? 'Ok' : 'Never ran'}
            hint={search.lastSyncAt ? <>Last at <DateText value={search.lastSyncAt} dateStyle="medium" timeStyle="short" /></> : undefined}
          />
        </Section>
      )}
      <p className="text-muted text-small">
        Counts for the whole platform, as of <DateText value={generatedAt} dateStyle="medium" timeStyle="short" />. They refresh when you return to this tab, at most every 30 seconds. Each block shows only with its own permission.
      </p>
    </div>
  );
}

/** `/`: the home page. Platform staff with a read permission see the summary; everyone else sees the stand-in (TASK-013). */
export function DashboardPage({ fallback }) {
  const has = useHasDashboardSections();
  return has ? <Summary /> : fallback ?? <Card><p className="text-muted">This page is planned and not built yet.</p></Card>;
}

export default DashboardPage;
