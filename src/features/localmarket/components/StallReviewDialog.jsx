import { useState } from 'react';
import { Alert, Button, ConfirmDialog, Dialog, KeyValueList, TextArea, TextInput, useNotify } from '@common/components/ui';
import { useApproveStall, useReviewStall } from '../hooks/useLocalMarket.js';
import { describeStallFailure, isUnknownOutcome } from '../utils/stall-copy.js';
import { checkApproval, checkReason, fulfillmentLabel, hoursLabel, locationLabel, REASON_MAX } from '../utils/stall-form.js';

const STALE = new Set(['conflict', 'not-found']);

function StallSummary({ stall }) {
  return (
    <KeyValueList
      items={[
        { term: 'Stall', value: stall.displayName },
        { term: 'Location', value: locationLabel(stall) ?? 'Not given' },
        { term: 'Fulfillment', value: fulfillmentLabel(stall) },
        { term: 'Default hours', value: hoursLabel(stall) },
        { term: 'Cluster', value: <code className="text-mono">{stall.clusterId}</code> },
        { term: 'Applicant', value: <code className="text-mono">{stall.applicantAuthIdentityId}</code> },
      ]}
    />
  );
}

/** A stale-screen failure closes the dialog with a warning toast; anything else stays in the dialog. */
function useOutcome(onClose) {
  const { notify } = useNotify();
  return {
    succeeded: (title, body) => {
      notify({ tone: 'success', title, body });
      onClose();
    },
    failed: (error) => {
      if (STALE.has(error?.kind)) {
        notify({ tone: 'warning', title: 'Stall not updated', body: describeStallFailure(error) });
        onClose();
      }
    },
  };
}

function FailureAlert({ error }) {
  if (!error || STALE.has(error.kind)) return null;
  return (
    <Alert tone="danger" live="assertive" title={isUnknownOutcome(error) ? 'No answer from the server.' : undefined}>
      {isUnknownOutcome(error)
        ? 'The change may or may not have been made. Send it again: the server applies it only once.'
        : describeStallFailure(error)}
    </Alert>
  );
}

function ApproveDialog({ stall, onClose }) {
  const [values, setValues] = useState({ documentLast4: '', stockLocationId: '', dailyFeeOverride: '' });
  const [errors, setErrors] = useState({});
  const approve = useApproveStall();
  const outcome = useOutcome(onClose);
  // Retrying an unknown outcome must send the same body: lock the inputs until there is a definite answer.
  const locked = approve.isPending || isUnknownOutcome(approve.error);
  const set = (key) => (event) => setValues((v) => ({ ...v, [key]: event.target.value }));

  const submit = (event) => {
    event.preventDefault();
    const checked = checkApproval(values);
    setErrors(checked.errors ?? {});
    if (!checked.body) return;
    approve.mutate(
      { stallId: stall.id, ...checked.body },
      {
        onSuccess: (saved) => outcome.succeeded('Stall approved', `${saved.displayName} now has store ${saved.storeId}.`),
        onError: outcome.failed,
      },
    );
  };

  const fieldError = (key) => errors[key] ?? approve.error?.fieldErrors?.[key]?.[0];

  return (
    <Dialog
      open
      title="Approve this stall?"
      description="Approval creates the stall's store and makes the applicant its owner."
      onClose={() => !approve.isPending && onClose()}
    >
      <form className="stack" onSubmit={submit} noValidate>
        <StallSummary stall={stall} />
        <FailureAlert error={approve.error} />
        <TextInput
          label="Last four characters of the ID document"
          help="Check the document out of band. Only these four characters are stored."
          required
          maxLength={4}
          autoComplete="off"
          value={values.documentLast4}
          onChange={set('documentLast4')}
          error={fieldError('documentLast4')}
          readOnly={locked}
          data-autofocus
        />
        <TextInput
          label="Stock location ID"
          help="The stall's stock location, already linked to the cluster's sales channel."
          required
          autoComplete="off"
          value={values.stockLocationId}
          onChange={set('stockLocationId')}
          error={fieldError('stockLocationId')}
          readOnly={locked}
        />
        <TextInput
          label="Daily fee override (VND, optional)"
          help="Whole VND. Stored now, charged once daily fees start."
          inputMode="numeric"
          autoComplete="off"
          value={values.dailyFeeOverride}
          onChange={set('dailyFeeOverride')}
          error={fieldError('dailyFeeOverride')}
          readOnly={locked}
        />
        <div className="inline">
          <Button type="submit" variant="primary" icon="check" pending={approve.isPending} pendingLabel="Approving…">
            {isUnknownOutcome(approve.error) ? 'Send again' : 'Approve stall'}
          </Button>
          <Button disabled={approve.isPending} onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Dialog>
  );
}

const REASON_COPY = {
  reject: {
    title: 'Reject this application?',
    description: 'The applicant sees the reason. A rejected application cannot be approved later.',
    submit: 'Reject application',
    pending: 'Rejecting…',
    done: 'Application rejected',
    icon: 'close',
  },
  suspend: {
    title: 'Suspend this stall?',
    description: 'Buyers stop seeing the stall until it is reinstated. The stall staff see the reason.',
    submit: 'Suspend stall',
    pending: 'Suspending…',
    done: 'Stall suspended',
    icon: 'pause-circle-outline',
  },
};

function ReasonDialog({ stall, action, onClose }) {
  const copy = REASON_COPY[action];
  const [reason, setReason] = useState('');
  const [error, setError] = useState(null);
  const review = useReviewStall();
  const outcome = useOutcome(onClose);

  const submit = (event) => {
    event.preventDefault();
    const checked = checkReason(reason);
    setError(checked.error ?? null);
    if (!checked.reason) return;
    review.mutate(
      { stallId: stall.id, action, reason: checked.reason },
      { onSuccess: () => outcome.succeeded(copy.done, stall.displayName), onError: outcome.failed },
    );
  };

  return (
    <Dialog open title={copy.title} description={copy.description} onClose={() => !review.isPending && onClose()}>
      <form className="stack" onSubmit={submit} noValidate>
        <StallSummary stall={stall} />
        <FailureAlert error={review.error} />
        <TextArea
          label="Reason"
          required
          maxLength={REASON_MAX}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          error={error ?? review.error?.fieldErrors?.reason?.[0]}
          help={`${reason.length} / ${REASON_MAX}`}
          readOnly={review.isPending}
          data-autofocus
        />
        <div className="inline">
          <Button type="submit" variant="danger" icon={copy.icon} pending={review.isPending} pendingLabel={copy.pending}>
            {copy.submit}
          </Button>
          <Button disabled={review.isPending} onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Dialog>
  );
}

function ReinstateDialog({ stall, onClose }) {
  const review = useReviewStall();
  const outcome = useOutcome(onClose);
  return (
    <ConfirmDialog
      open
      tone="primary"
      title="Reinstate this stall?"
      confirmLabel="Reinstate stall"
      pendingLabel="Reinstating…"
      pending={review.isPending}
      onCancel={() => !review.isPending && onClose()}
      onConfirm={() =>
        review.mutate({ stallId: stall.id, action: 'reinstate' }, { onSuccess: () => outcome.succeeded('Stall reinstated', stall.displayName), onError: outcome.failed })
      }
    >
      <div className="stack">
        <p>Buyers can see {stall.displayName} again, within its operating hours.</p>
        {stall.reviewReason && <p className="text-small text-muted">Suspended for: {stall.reviewReason}</p>}
        <FailureAlert error={review.error} />
      </div>
    </ConfirmDialog>
  );
}

/** The dialog for one review action: 'approve' | 'reject' | 'suspend' | 'reinstate'. */
export function StallReviewDialog({ stall, action, onClose }) {
  if (action === 'approve') return <ApproveDialog stall={stall} onClose={onClose} />;
  if (action === 'reinstate') return <ReinstateDialog stall={stall} onClose={onClose} />;
  return <ReasonDialog stall={stall} action={action} onClose={onClose} />;
}
