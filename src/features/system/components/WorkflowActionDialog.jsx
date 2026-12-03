import { Alert, ConfirmDialog, useNotify } from '@common/components/ui';
import { useWorkflowAction } from '../hooks/useWorkflows.js';
import { ACTIONS, describeWorkflowFailure, isUnknownOutcome } from '../utils/workflow-copy.js';

/**
 * Confirms a resume or a cancel of one run (backend E13-T06 slice B) and waits for the server's answer. A replay of an
 * applied resume or cancel is a 409, so after an unknown outcome (network or 5xx) the person is told to check the run's
 * state before sending it again.
 */
export function WorkflowActionDialog({ kind, run, onClose }) {
  const action = ACTIONS[kind];
  const mutation = useWorkflowAction(kind, run);
  const { notify } = useNotify();
  const unknown = isUnknownOutcome(mutation.error);
  const send = () =>
    mutation.mutate(undefined, {
      onSuccess: () => {
        notify({ tone: 'success', title: action.done });
        onClose();
      },
      onError: (error) => {
        if (!isUnknownOutcome(error)) {
          notify({ tone: 'warning', title: 'Run not changed', body: describeWorkflowFailure(error) });
          onClose();
        }
      },
    });
  return (
    <ConfirmDialog open title={action.title} tone={action.tone} confirmLabel={unknown ? 'Send again' : action.label} pendingLabel={action.pending} pending={mutation.isPending} onConfirm={send} onCancel={onClose}>
      <div className="stack">
        <p>{action.text}</p>
        <p className="text-muted text-small"><code className="text-mono">{run.workflowId}</code> · run <code className="text-mono">{run.runId}</code></p>
        {unknown && (
          <Alert tone="warning" live="assertive" title="No answer from the server.">
            The change may or may not have been made. Check the state of the run first: if it was already applied, sending it again is refused.
          </Alert>
        )}
      </div>
    </ConfirmDialog>
  );
}
