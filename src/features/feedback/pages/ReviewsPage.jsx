import { useState } from 'react';
import {
  Badge,
  Button,
  Checkbox,
  ConfirmDialog,
  DataTable,
  DateText,
  EmptyState,
  FilterBar,
  Pagination,
  Select,
  StatusBadge,
  useNotify,
  useUrlFilters,
  VisuallyHidden,
} from '@common/components/ui';
import { RequireStore } from '@features/storeconfig';
import { ModerateDialog } from '../components/ModerateDialog.jsx';
import { ReplyDrawer } from '../components/ReplyDrawer.jsx';
import { useDeleteReply, useReviews } from '../hooks/useModeration.js';
import { describeModerationFailure, REVIEW_STATUS } from '../utils/moderation-copy.js';

const LIMIT = 20;
const excerpt = (text, max = 140) => (text && text.length > max ? `${text.slice(0, max - 1)}…` : text);

function ReviewsList({ storeId }) {
  const { filters, setFilters, reset } = useUrlFilters({ status: '', reported: '', page: '0' });
  const page = Number(filters.page) || 0;
  const reviews = useReviews(storeId, { status: filters.status || undefined, reported: filters.reported === 'true', page, limit: LIMIT });
  const [moderating, setModerating] = useState(null); // { id, action }
  const [replyingId, setReplyingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const deleteReply = useDeleteReply(storeId);
  const { notify } = useNotify();

  const rows = reviews.data?.rows ?? [];
  // Dialogs read the row from the latest list, so a refresh (e.g. after a 409) updates what they act on.
  const find = (id) => rows.find((r) => r.id === id);
  const moderatingReview = moderating && find(moderating.id);
  const replyingReview = replyingId && find(replyingId);
  const deletingReview = deletingId && find(deletingId);

  const active = [
    filters.status && { key: 'status', label: `Status: ${REVIEW_STATUS[filters.status]?.label ?? filters.status}`, onRemove: () => setFilters({ status: '' }) },
    filters.reported === 'true' && { key: 'reported', label: 'With open reports', onRemove: () => setFilters({ reported: '' }) },
  ].filter(Boolean);

  return (
    <div className="stack">
      <FilterBar label="Review filters" active={active} onClearAll={reset}>
        <Select
          label="Status"
          value={filters.status}
          onChange={(e) => setFilters({ status: e.target.value })}
          options={[{ value: '', label: 'Published and hidden' }, { value: 'published', label: 'Published' }, { value: 'hidden', label: 'Hidden' }]}
        />
        <Checkbox label="Only reviews with open reports" checked={filters.reported === 'true'} onChange={(e) => setFilters({ reported: e.target.checked ? 'true' : '' })} />
      </FilterBar>
      <DataTable
        caption={`Reviews for store ${storeId}`}
        columns={[
          {
            id: 'review',
            header: 'Review',
            rowHeader: true,
            cell: (r) => (
              <div className="stack stack--tight">
                <strong>{r.title || 'Untitled review'}</strong>
                {r.body && <p className="text-small text-muted">{excerpt(r.body)}</p>}
                {r.verifiedPurchase && <p><Badge tone="info">Verified purchase</Badge></p>}
              </div>
            ),
          },
          { id: 'rating', header: 'Rating', cell: (r) => <>{r.rating}<VisuallyHidden> out of</VisuallyHidden> / 5</> },
          { id: 'product', header: 'Product', cell: (r) => <code className="text-mono">{r.productId}</code> },
          { id: 'status', header: 'Status', cell: (r) => <StatusBadge status={r.status} map={REVIEW_STATUS} /> },
          { id: 'reports', header: 'Open reports', align: 'end', cell: (r) => (r.openReportCount > 0 ? <Badge tone="warning">{r.openReportCount}</Badge> : '0') },
          { id: 'reply', header: 'Store reply', cell: (r) => (r.reply ? 'Yes' : 'No') },
          { id: 'created', header: 'Posted', cell: (r) => <DateText value={r.createdAt} /> },
        ]}
        rows={rows}
        getRowLabel={(r) => `review "${r.title || r.id}"`}
        loading={reviews.isFetching}
        error={reviews.error}
        onRetry={() => reviews.refetch()}
        rowActions={(r) => [
          r.status === 'hidden'
            ? { id: 'restore', label: 'Restore review', icon: 'eye-outline', onSelect: () => setModerating({ id: r.id, action: 'RESTORE' }) }
            : { id: 'hide', label: 'Hide review', icon: 'eye-off', tone: 'danger', onSelect: () => setModerating({ id: r.id, action: 'HIDE' }) },
          { id: 'reply', label: r.reply ? 'Edit reply' : 'Reply', icon: 'message-reply-text-outline', onSelect: () => setReplyingId(r.id) },
          ...(r.reply ? [{ id: 'delete-reply', label: 'Delete reply', icon: 'delete-outline', tone: 'danger', onSelect: () => setDeletingId(r.id) }] : []),
        ]}
        empty={
          <EmptyState title={active.length ? 'No reviews match these filters' : 'No reviews yet'} actions={active.length ? <Button onClick={reset}>Clear filters</Button> : null}>
            <p className="text-muted">{active.length ? 'Clear the filters to see every review.' : 'Reviews appear here when customers post them.'}</p>
          </EmptyState>
        }
      />
      {reviews.data && reviews.data.total > 0 && (
        <Pagination label="Review pages" page={page} limit={LIMIT} total={reviews.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />
      )}

      {moderatingReview && <ModerateDialog storeId={storeId} review={moderatingReview} action={moderating.action} onClose={() => setModerating(null)} />}
      {replyingReview && <ReplyDrawer storeId={storeId} review={replyingReview} onClose={() => setReplyingId(null)} />}
      <ConfirmDialog
        open={Boolean(deletingReview)}
        title="Delete the store reply?"
        confirmLabel="Delete reply"
        pendingLabel="Deleting…"
        pending={deleteReply.isPending}
        onCancel={() => setDeletingId(null)}
        onConfirm={() =>
          deleteReply.mutate(
            { reviewId: deletingId },
            {
              onSuccess: () => {
                notify({ tone: 'success', title: 'Reply deleted' });
                setDeletingId(null);
              },
              onError: (error) => {
                notify({ tone: 'danger', title: 'Reply not deleted', body: describeModerationFailure(error, 'reply') });
                setDeletingId(null);
              },
            },
          )
        }
      >
        Customers will no longer see the store's reply under this review.
      </ConfirmDialog>
    </div>
  );
}

/** /feedback/reviews: moderate one store's product reviews (TASK-019). */
export function ReviewsPage() {
  return <RequireStore>{(storeId) => <ReviewsList storeId={storeId} />}</RequireStore>;
}

export default ReviewsPage;
