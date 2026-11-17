import { useState } from 'react';
import { Alert, Button, DateText, Drawer, TextArea, useNotify } from '@common/components/ui';
import { usePutReply } from '../hooks/useModeration.js';
import { describeModerationFailure } from '../utils/moderation-copy.js';

const MAX = 1000;

/**
 * Create or edit the store's public reply. Edits send the reply's current `version`; if someone else changed it
 * (409), the lists refresh and the drawer keeps the draft so the user can save again against the new version.
 * `review` is read from the refreshed list on every render, so the version is always the latest one shown.
 */
export function ReplyDrawer({ storeId, review, onClose }) {
  const existing = review.reply;
  const [body, setBody] = useState(existing?.body ?? '');
  const put = usePutReply(storeId);
  const { notify } = useNotify();
  const trimmed = body.trim();

  const submit = (event) => {
    event.preventDefault();
    put.mutate(
      { reviewId: review.id, body: trimmed, version: existing?.version },
      {
        onSuccess: () => {
          notify({ tone: 'success', title: existing ? 'Reply updated' : 'Reply published' });
          onClose();
        },
      },
    );
  };

  return (
    <Drawer open title={existing ? 'Edit store reply' : 'Reply to review'} onClose={() => !put.isPending && onClose()}>
      <form className="stack" onSubmit={submit}>
        <blockquote className="card stack">
          <p><strong>{review.title || 'Untitled review'}</strong> · {review.rating} / 5</p>
          {review.body && <p className="text-small">{review.body}</p>}
          <p className="text-small text-muted">Posted <DateText value={review.createdAt} /></p>
        </blockquote>
        {put.error && <Alert tone="danger" live="assertive">{describeModerationFailure(put.error, 'reply')}</Alert>}
        <TextArea
          label="Public reply"
          required
          rows={6}
          value={body}
          maxLength={MAX}
          onChange={(e) => setBody(e.target.value)}
          help={`${body.length} / ${MAX}. Customers see this under the review.`}
          data-autofocus
        />
        <div className="inline">
          <Button type="submit" variant="primary" pending={put.isPending} pendingLabel="Saving…" disabled={!trimmed || trimmed === existing?.body}>
            {existing ? 'Save reply' : 'Publish reply'}
          </Button>
          <Button disabled={put.isPending} onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Drawer>
  );
}
