import { useCallback } from 'react';
import { Link } from 'react-router';
import { DataTable, DateText, EmptyState, FilterBar, Pagination, SavedViewControls, Select, StatusBadge, TextInput, useUrlFilters } from '@common/components/ui';
import { WorkflowsNotice } from '../components/WorkflowsNotice.jsx';
import { useCanOperateWorkflows, useWorkflowRuns } from '../hooks/useWorkflows.js';
import { DEFAULT_STATE, STATE_OPTIONS, WORKFLOW_STATE, runPath } from '../utils/workflow-copy.js';

const LIMIT = 20;

function RunTable() {
  const { filters, setFilters, reset, isDefault } = useUrlFilters({ page: '0', state: DEFAULT_STATE, workflowId: '' });
  const page = Number(filters.page) || 0;
  const current = { state: filters.state, workflowId: filters.workflowId.trim() };
  // A saved view restores only the two known filters, as strings (E11-T04 first slice).
  const applyView = useCallback((saved) => {
    const patch = {};
    for (const name of ['state', 'workflowId']) if (typeof saved[name] === 'string') patch[name] = saved[name];
    setFilters(patch, { replace: true });
  }, [setFilters]);
  const runs = useWorkflowRuns({ page, limit: LIMIT, state: filters.state, workflowId: filters.workflowId.trim() });
  const active = [
    filters.state !== DEFAULT_STATE && { key: 'state', label: `State: ${WORKFLOW_STATE[filters.state]?.label ?? filters.state}`, onRemove: () => setFilters({ state: DEFAULT_STATE }) },
    filters.workflowId && { key: 'workflowId', label: `Workflow: ${filters.workflowId}`, onRemove: () => setFilters({ workflowId: '' }) },
  ].filter(Boolean);
  const shown = WORKFLOW_STATE[filters.state]?.label.toLowerCase() ?? filters.state;
  return (
    <div className="stack">
      <p className="text-muted">
        Workflow runs of the store platform, newest update first. Failed runs are listed first: open one to see where it stopped and to resume or cancel it.
      </p>
      <SavedViewControls entity="workflow-runs" current={current} isDefault={isDefault} onApply={applyView} />
      <FilterBar label="Workflow filters" active={active} onClearAll={isDefault ? undefined : reset}>
        <Select label="State" options={STATE_OPTIONS} value={filters.state} onChange={(e) => setFilters({ state: e.target.value })} />
        <TextInput label="Workflow ID" value={filters.workflowId} onChange={(e) => setFilters({ workflowId: e.target.value }, { replace: true })} />
      </FilterBar>
      <DataTable
        caption="Workflow runs"
        columns={[
          { id: 'workflow', header: 'Workflow', rowHeader: true, cell: (r) => <Link to={runPath(r)}>{r.workflowId}</Link> },
          { id: 'state', header: 'State', cell: (r) => <StatusBadge status={r.state} map={WORKFLOW_STATE} /> },
          { id: 'step', header: 'Last step', cell: (r) => (r.lastStep ? <code className="text-mono">{r.lastStep}</code> : <span className="text-muted">None</span>) },
          { id: 'stepStatus', header: 'Step status', cell: (r) => (r.lastStepStatus ? <code className="text-mono">{r.lastStepStatus}</code> : <span className="text-muted">-</span>) },
          { id: 'checkpoints', header: 'Checkpoints', align: 'end', cell: (r) => r.checkpointCount },
          { id: 'run', header: 'Run', cell: (r) => <code className="text-mono">{r.runId}</code> },
          { id: 'updated', header: 'Updated', cell: (r) => <DateText value={r.updatedAt} /> },
          { id: 'purge', header: 'Purge after', cell: (r) => (r.purgeAfter ? <DateText value={r.purgeAfter} /> : <span className="text-muted">-</span>) },
        ]}
        rows={runs.data?.rows ?? []}
        getRowId={(r) => `${r.workflowId}/${r.transactionId}/${r.runId}`}
        getRowLabel={(r) => `run ${r.runId} of ${r.workflowId}`}
        loading={runs.isFetching}
        error={runs.error}
        onRetry={() => runs.refetch()}
        empty={
          <EmptyState title={`No ${shown} runs`}>
            <p className="text-muted">{isDefault ? 'Nothing has failed. Pick another state to see other runs.' : 'Change or clear a filter to see more.'}</p>
          </EmptyState>
        }
      />
      {runs.data && runs.data.total > 0 && <Pagination label="Workflow run pages" page={page} limit={LIMIT} total={runs.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />}
    </div>
  );
}

/** /system/workflows: the platform list of workflow runs (TASK-013, backend E13-T06 slice B). */
export function WorkflowsPage() {
  const canOperate = useCanOperateWorkflows();
  return canOperate ? <RunTable /> : <WorkflowsNotice />;
}

export default WorkflowsPage;
