import { useState } from 'react';
import { DataTable, DateText, EmptyState, FilterBar, Pagination, ProtectedImage, Select, StatusBadge, TextInput, useNotify, useUrlFilters } from '@common/components/ui';
import { PhotoStatus, reviewPhotoImagePath } from '../api/localmarket-api.js';
import { PhotoRejectDialog } from '../components/PhotoRejectDialog.jsx';
import { useReviewStallPhoto, usePhotoReviews } from '../hooks/useLocalMarket.js';
import { PHOTO_STATUS, thumbnailSize } from '../utils/photo-form.js';
import { describePhotoReviewFailure, MODULE_OFF } from '../utils/stall-copy.js';

const LIMIT = 20;
const STATUS_OPTIONS = [{ value: '', label: 'Any status' }, ...Object.entries(PHOTO_STATUS).map(([value, { label }]) => ({ value, label }))];

// The decisions the backend accepts: approve a pending photo (or re-approve a rejected one whose images still exist), reject a pending or approved one.
function actionsOf(photo, { approve, reject }) {
  const hasImages = thumbnailSize(photo) !== null;
  return [
    ...(photo.status === PhotoStatus.PENDING || (photo.status === PhotoStatus.REJECTED && hasImages) ? [{ id: 'approve', label: 'Approve', icon: 'check', onSelect: () => approve(photo) }] : []),
    ...(photo.status !== PhotoStatus.REJECTED ? [{ id: 'reject', label: 'Reject', icon: 'close', tone: 'danger', onSelect: () => reject(photo) }] : []),
  ];
}

/** /system/local-market/stall-photos: the platform photo review queue, oldest first (TASK-031 slice 3, backend E19-T16). */
export function StallPhotoReviewPage() {
  const { filters, setFilters } = useUrlFilters({ status: PhotoStatus.PENDING, stallId: '', page: '0' });
  const page = Number(filters.page) || 0;
  const queue = usePhotoReviews({ status: filters.status, stallId: filters.stallId.trim(), page, limit: LIMIT });
  const review = useReviewStallPhoto();
  const { notify } = useNotify();
  const [rejecting, setRejecting] = useState(null);
  const off = queue.error?.kind === 'not-found' && !filters.stallId;
  const approve = (photo) =>
    review.mutate(
      { photoId: photo.id, action: 'approve' },
      {
        onSuccess: () => notify({ tone: 'success', title: 'Photo approved' }),
        onError: (error) => notify({ tone: 'warning', title: 'Photo not approved', body: describePhotoReviewFailure(error) }),
      },
    );
  return (
    <div className="stack">
      <p className="text-muted">Photos stalls uploaded, oldest first. Buyers see a photo only after you approve it.</p>
      {off ? (
        <EmptyState title="Not available"><p className="text-muted">{MODULE_OFF}</p></EmptyState>
      ) : (
        <>
          <FilterBar label="Photo filters">
            <Select label="Status" options={STATUS_OPTIONS} value={filters.status} onChange={(e) => setFilters({ status: e.target.value })} />
            <TextInput label="Stall ID" value={filters.stallId} onChange={(e) => setFilters({ stallId: e.target.value }, { replace: true })} />
          </FilterBar>
          <DataTable
            caption="Stall photos"
            columns={[
              { id: 'image', header: 'Photo', rowHeader: true, cell: (p) => (thumbnailSize(p) ? <ProtectedImage path={reviewPhotoImagePath(p.id, thumbnailSize(p))} alt={p.caption || `Photo ${p.id}`} /> : <span className="text-muted">Images erased</span>) },
              { id: 'stall', header: 'Stall', cell: (p) => <code className="text-mono">{p.stallId}</code> },
              { id: 'caption', header: 'Caption', cell: (p) => p.caption || <span className="text-muted">None</span> },
              { id: 'status', header: 'Status', cell: (p) => <StatusBadge status={p.status} map={PHOTO_STATUS} /> },
              { id: 'reviewed', header: 'Reviewed', cell: (p) => (p.reviewedAt ? (<><DateText value={p.reviewedAt} />{p.reviewReason && <p className="text-small text-muted">{p.reviewReason}</p>}</>) : '—') },
              { id: 'uploaded', header: 'Uploaded', cell: (p) => <DateText value={p.createdAt} /> },
            ]}
            rows={queue.data?.rows ?? []}
            getRowLabel={(p) => `photo ${p.caption || p.id}`}
            loading={queue.isFetching}
            error={queue.error}
            onRetry={() => queue.refetch()}
            rowActions={(p) => actionsOf(p, { approve, reject: setRejecting })}
            empty={<EmptyState title="No photos here"><p className="text-muted">Photos matching the filters appear here.</p></EmptyState>}
          />
          {queue.data && queue.data.total > 0 && <Pagination label="Photo pages" page={page} limit={LIMIT} total={queue.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />}
        </>
      )}
      {rejecting && <PhotoRejectDialog photo={rejecting} onClose={() => setRejecting(null)} />}
    </div>
  );
}
