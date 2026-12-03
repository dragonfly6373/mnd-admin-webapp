import { useState } from 'react';
import { useParams } from 'react-router';
import { PageActions } from '@common/components/layout/PageChrome.jsx';
import { Alert, Button, Card, DateText, EmptyState, ErrorState, KeyValueList, LinkButton, LoadingState, StatusBadge } from '@common/components/ui';
import { WorkflowActionDialog } from '../components/WorkflowActionDialog.jsx';
import { WorkflowsNotice } from '../components/WorkflowsNotice.jsx';
import { useCanOperateWorkflows, useCanReadWorkflows, useWorkflowRun } from '../hooks/useWorkflows.js';
import { WORKFLOW_STATE, canCancel, canResume, formatRetention } from '../utils/workflow-copy.js';

const LIST = '/system/workflows';

function RunDetail({ run, canOperate }) {
  const [action, setAction] = useState(null);
  const resume = canOperate && canResume(run);
  const cancel = canOperate && canCancel(run);
  return (
    <div className="stack">
      <PageActions>
        <LinkButton to={LIST}>Back to runs</LinkButton>
        {resume && <Button variant="primary" onClick={() => setAction('resume')}>Resume run</Button>}
        {cancel && <Button variant="danger" onClick={() => setAction('cancel')}>Cancel run</Button>}
      </PageActions>
      <Card title="Run">
        <KeyValueList
          items={[
            { term: 'Workflow', value: <code className="text-mono">{run.workflowId}</code> },
            { term: 'Transaction', value: <code className="text-mono">{run.transactionId}</code> },
            { term: 'Run', value: <code className="text-mono">{run.runId}</code> },
            { term: 'State', value: <StatusBadge status={run.state} map={WORKFLOW_STATE} /> },
            { term: 'Last step', value: run.lastStep ? <code className="text-mono">{run.lastStep}</code> : <span className="text-muted">None yet</span> },
            { term: 'Last step status', value: run.lastStepStatus ? <code className="text-mono">{run.lastStepStatus}</code> : <span className="text-muted">Not reported</span> },
            { term: 'Checkpoints', value: run.checkpointCount },
            { term: 'Retention time', value: formatRetention(run.retentionTime) ?? <span className="text-muted">Kept (no retention time)</span> },
            { term: 'Purge after', value: run.purgeAfter ? <DateText value={run.purgeAfter} dateStyle="medium" timeStyle="short" /> : <span className="text-muted">Not scheduled (only finished runs are purged)</span> },
            { term: 'Started', value: <DateText value={run.createdAt} dateStyle="medium" timeStyle="short" /> },
            { term: 'Updated', value: <DateText value={run.updatedAt} dateStyle="medium" timeStyle="short" /> },
          ]}
        />
        <p className="text-muted text-small">The platform shows where a run stopped (its last step and how many checkpoints it saved), not its data or the list of earlier steps.</p>
      </Card>
      {!canOperate && (
        <Alert tone="info" title="Resuming and canceling need another permission.">
          You can see this run. Resuming or canceling it needs <code className="text-mono">platform.workflows.operate</code>.
        </Alert>
      )}
      {canOperate && !resume && !cancel && <Alert tone="info" title="No action available.">A {WORKFLOW_STATE[run.state]?.label.toLowerCase() ?? run.state} run cannot be resumed or canceled.</Alert>}
      {action && <WorkflowActionDialog key={action} kind={action} run={run} onClose={() => setAction(null)} />}
    </div>
  );
}

function Detail({ workflowId, transactionId, runId, canOperate }) {
  const run = useWorkflowRun({ workflowId, transactionId, runId });
  if (run.isPending) return <LoadingState label="Loading the run…" />;
  if (run.error?.kind === 'not-found') {
    return (
      <EmptyState title="Run not found" actions={<LinkButton to={LIST}>Back to runs</LinkButton>}>
        <p className="text-muted">It does not exist, or it was cleaned up after its retention time.</p>
      </EmptyState>
    );
  }
  if (run.error) return <ErrorState error={run.error} onRetry={() => run.refetch()} />;
  return <RunDetail run={run.data} canOperate={canOperate} />;
}

/** /system/workflows/:workflowId/:transactionId/:runId: one run with Resume and Cancel (TASK-013, backend E13-T06 slice B). */
export function WorkflowRunPage() {
  const { workflowId, transactionId, runId } = useParams();
  const canRead = useCanReadWorkflows();
  const canOperate = useCanOperateWorkflows();
  if (!canRead) return <WorkflowsNotice />;
  return <Detail key={`${workflowId}/${transactionId}/${runId}`} workflowId={workflowId} transactionId={transactionId} runId={runId} canOperate={canOperate} />;
}

export default WorkflowRunPage;
