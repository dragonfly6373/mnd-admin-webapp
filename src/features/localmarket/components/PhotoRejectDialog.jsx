import { useState } from 'react';
import { Alert, Dialog, Button, TextArea, useNotify } from '@common/components/ui';
import { useReviewStallPhoto } from '../hooks/useLocalMarket.js';
import { describePhotoReviewFailure } from '../utils/stall-copy.js';
import { checkRejectReason, REJECT_REASON_MAX } from '../utils/photo-form.js';

/** Rejects a photo with a reason the stall sees. Replay-safe: repeating the rejection answers the photo unchanged, so "Send again" is safe. */
export function PhotoRejectDialog({ photo, onClose }) {
  const [reason, setReason] = useState('');
  const [shown, setShown] = useState(false);
  const review = useReviewStallPhoto();
  const { notify } = useNotify();
  const check = checkRejectReason(reason);
  const submit = (event) => {
    event.preventDefault();
    setShown(true);
    if (!check.reason) return;
    review.mutate(
      { photoId: photo.id, action: 'reject', reason: check.reason },
      {
        onSuccess: () => {
          notify({ tone: 'success', title: 'Photo rejected' });
          onClose();
        },
        onError: (error) => {
          if (error?.kind === 'conflict' || error?.kind === 'not-found') {
            notify({ tone: 'warning', title: 'Photo not rejected', body: describePhotoReviewFailure(error) });
            onClose();
          }
        },
      },
    );
  };
  const unknown = review.error && !['conflict', 'not-found', 'validation', 'forbidden'].includes(review.error.kind);
  return (
    <Dialog open title="Reject this photo" onClose={() => !review.isPending && onClose()}>
      <form className="stack" onSubmit={submit} noValidate>
        <p className="text-muted">The stall sees the reason, and the photo's images are erased after a retention period.</p>
        {review.error && !unknown && review.error.kind !== 'conflict' && review.error.kind !== 'not-found' && <Alert tone="danger" live="assertive">{describePhotoReviewFailure(review.error)}</Alert>}
        {unknown && <Alert tone="warning" live="assertive" title="No answer from the server.">The rejection may or may not have been recorded. Send it again: repeating it changes nothing.</Alert>}
        <TextArea label="Reason" required rows={4} value={reason} maxLength={REJECT_REASON_MAX} error={shown ? check.error : undefined} help={`${reason.trim().length} / ${REJECT_REASON_MAX}`} onChange={(e) => setReason(e.target.value)} data-autofocus />
        <div className="inline">
          <Button type="submit" variant="danger" pending={review.isPending} pendingLabel="Rejecting…">{unknown ? 'Send again' : 'Reject photo'}</Button>
          <Button disabled={review.isPending} onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Dialog>
  );
}
