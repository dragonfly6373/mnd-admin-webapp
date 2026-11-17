import { useState } from 'react';
import { Alert, Button, Dialog, Select, TextArea, useNotify } from '@common/components/ui';
import { useModerateReview } from '../hooks/useModeration.js';
import { describeModerationFailure, REPORT_REASONS, RESTORE_REASONS } from '../utils/moderation-copy.js';

/** Hide or restore one review with a reason code and an optional note (logged in the backend audit line). */
export function ModerateDialog({ storeId, review, action, onClose }) {
  const hide = action === 'HIDE';
  const reasons = hide ? REPORT_REASONS : RESTORE_REASONS;
  const [reasonCode, setReasonCode] = useState(reasons[0].value);
  const [note, setNote] = useState('');
  const moderate = useModerateReview(storeId);
  const { notify } = useNotify();
  const failure = moderate.error ? describeModerationFailure(moderate.error, 'moderate') : null;
  const stale = moderate.error && ['conflict', 'not-found'].includes(moderate.error.kind);

  const submit = (event) => {
    event.preventDefault();
    moderate.mutate(
      { reviewId: review.id, action, reasonCode, note },
      {
        onSuccess: () => {
          notify({ tone: 'success', title: hide ? 'Review hidden' : 'Review restored', body: review.title || 'Untitled review' });
          onClose();
        },
        onError: (error) => {
          if (['conflict', 'not-found'].includes(error.kind)) {
            notify({ tone: 'warning', title: 'Review changed', body: describeModerationFailure(error, 'moderate') });
            onClose();
          }
        },
      },
    );
  };

  return (
    <Dialog
      open
      title={hide ? 'Hide this review?' : 'Restore this review?'}
      description={hide ? 'Customers will no longer see it. You can restore it later.' : 'Customers will see it again.'}
      onClose={() => !moderate.isPending && onClose()}
    >
      <form className="stack" onSubmit={submit}>
        <blockquote className="card stack">
          <p><strong>{review.title || 'Untitled review'}</strong> · {review.rating} / 5</p>
          {review.body && <p className="text-small text-muted">{review.body}</p>}
        </blockquote>
        {failure && !stale && <Alert tone="danger" live="assertive">{failure}</Alert>}
        <Select label="Reason" required value={reasonCode} onChange={(e) => setReasonCode(e.target.value)} options={reasons} data-autofocus />
        <TextArea label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} help={`${note.length} / 500. Stored with the moderation record.`} />
        <div className="inline">
          <Button type="submit" variant={hide ? 'danger' : 'primary'} icon={hide ? 'eye-off' : 'eye-outline'} pending={moderate.isPending} pendingLabel={hide ? 'Hiding…' : 'Restoring…'}>
            {hide ? 'Hide review' : 'Restore review'}
          </Button>
          <Button disabled={moderate.isPending} onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Dialog>
  );
}
