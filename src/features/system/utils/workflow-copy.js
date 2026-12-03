// Labels and wording for the workflow screens (TASK-013, backend E13-T06 slice B).
import { ErrorKind, isApiRequestError } from '@common/api/api-error.js';
import { describeError } from '@common/components/feedback/ErrorState.jsx';

// Follow-up 5 (decided by user decision 2026-12-04 (follow-up 5)): `read` shows the list, the run and the dashboard section;
// `operate` alone resumes or cancels. The screens admit a holder of either code.
export const READ = 'platform.workflows.read';
export const OPERATE = 'platform.workflows.operate';
export const READ_CODES = [READ, OPERATE];

/** Run states of the backend (`WorkflowExecution`). The list shows `failed` unless another state is picked. */
export const WORKFLOW_STATE = {
  not_started: { tone: 'neutral', label: 'Not started' },
  invoking: { tone: 'info', label: 'Running' },
  waiting_to_compensate: { tone: 'warning', label: 'Waiting to compensate' },
  compensating: { tone: 'warning', label: 'Compensating' },
  done: { tone: 'success', label: 'Done' },
  reverted: { tone: 'neutral', label: 'Reverted' },
  failed: { tone: 'danger', label: 'Failed' },
};
export const STATE_OPTIONS = Object.entries(WORKFLOW_STATE).map(([value, { label }]) => ({ value, label }));

/** The state the server lists when none is sent. */
export const DEFAULT_STATE = 'failed';

/** Resume only reopens a failed run; cancel only an unfinished one (done, reverted and failed refuse it). */
export const canResume = (run) => run?.state === 'failed';
export const canCancel = (run) => !!run && !['done', 'reverted', 'failed'].includes(run.state);

export const RESUME_TEXT = 'The run is reopened from its last saved step and starts again. Steps that already finished are not run twice by the platform, but check the flow if it touches money or stock.';
export const CANCEL_TEXT = 'The run is marked as failed and stops. This does NOT undo the steps that already completed: the flow owns any compensation, so check it by hand afterwards.';

export const ACTIONS = {
  resume: { label: 'Resume run', done: 'Run reopened', title: 'Resume this run?', text: RESUME_TEXT, tone: 'primary', pending: 'Resuming…' },
  cancel: { label: 'Cancel run', done: 'Run canceled', title: 'Cancel this run?', text: CANCEL_TEXT, tone: 'danger', pending: 'Canceling…' },
};

const BY_KIND = {
  [ErrorKind.FORBIDDEN]: 'Operating workflows needs the workflow operations permission, and a sign-in with two-step verification.',
  [ErrorKind.NOT_FOUND]: 'This run was not found. It may have been cleaned up.',
  [ErrorKind.CONFLICT]: 'The run is not in a state that allows this (resume needs a failed run, cancel an unfinished one). It was reloaded: check its state.',
  [ErrorKind.VALIDATION]: 'The filter was refused: pick a known state.',
};

/** One sentence for a failed workflow read or action. */
export function describeWorkflowFailure(error) {
  if (!isApiRequestError(error)) return describeError(error).body;
  return BY_KIND[error.kind] ?? describeError(error).body;
}

export { isUnknownOutcome } from '@common/api/api-error.js';

/** The client route of one run. */
export const runPath = ({ workflowId, transactionId, runId }) =>
  `/system/workflows/${encodeURIComponent(workflowId)}/${encodeURIComponent(transactionId)}/${encodeURIComponent(runId)}`;

/** `retentionTime` is in SECONDS (store SAD §13.2); `null` means the run is kept. Whole units only: "1 day", "90 minutes". */
export function formatRetention(seconds) {
  if (seconds == null || !Number.isFinite(Number(seconds))) return null;
  const n = Number(seconds);
  if (n <= 0) return '0 seconds';
  const units = [['day', 86400], ['hour', 3600], ['minute', 60]];
  for (const [name, size] of units) {
    if (n % size === 0) {
      const count = n / size;
      return `${count} ${name}${count === 1 ? '' : 's'}`;
    }
  }
  return `${n} second${n === 1 ? '' : 's'}`;
}
