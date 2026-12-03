import { useState } from 'react';
import { PageActions } from '@common/components/layout/PageChrome.jsx';
import { Alert, Button, Card, ConfirmDialog, EmptyState, FileDrop, LinkButton, ProtectedImage, StatusBadge, TextInput, useNotify } from '@common/components/ui';
import { RequireStore } from '@features/storeconfig';
import { CAPTION_MAX, MAX_LIVE_PHOTOS, MAX_PHOTO_BYTES, stallPhotoImagePath } from '../api/localmarket-api.js';
import { StallOnlyGate, useStallReadsEnabled } from '../components/StallOnlyGate.jsx';
import { useCanManageStall, useDeleteStallPhoto, useReorderStallPhotos, useStallPhotos, useUploadStallPhoto } from '../hooks/useLocalMarket.js';
import { canUploadMore, checkPhotoUpload, isLive, liveCount, movedOrder, PHOTO_STATUS, thumbnailSize } from '../utils/photo-form.js';
import { describeStallFailure, isUnknownOutcome } from '../utils/stall-copy.js';

function describe(error) {
  if (error?.kind === 'conflict') return error.formErrors[0] ?? `A stall can have at most ${MAX_LIVE_PHOTOS} pending or approved photos. Remove one first.`;
  if (error?.status === 413) return 'The photo is larger than 5 MB.';
  return describeStallFailure(error, 'profile');
}

function UploadCard({ storeId, photos }) {
  const [file, setFile] = useState(null);
  const [caption, setCaption] = useState('');
  const [shown, setShown] = useState(false);
  const upload = useUploadStallPhoto(storeId);
  const { notify } = useNotify();
  const check = checkPhotoUpload({ file, caption });
  const unknown = isUnknownOutcome(upload.error);
  const full = !canUploadMore(photos);
  const submit = (event) => {
    event.preventDefault();
    setShown(true);
    if (!check.ok) return;
    upload.mutate(
      { file, caption: check.caption },
      {
        onSuccess: () => {
          notify({ tone: 'success', title: 'Photo uploaded', body: 'It is shown to buyers once platform staff approve it.' });
          setFile(null);
          setCaption('');
          setShown(false);
        },
      },
    );
  };
  return (
    <Card title="Add a photo">
      <form className="stack" onSubmit={submit} noValidate>
        {full && <Alert tone="info">A stall can have at most {MAX_LIVE_PHOTOS} pending or approved photos. Remove one to add another.</Alert>}
        {upload.error && !unknown && <Alert tone="danger" live="assertive">{describe(upload.error)}</Alert>}
        {unknown && (
          <Alert tone="warning" live="assertive" title="No answer from the server.">
            The photo may or may not have been uploaded. Check the list below before uploading it again, or you may add it twice.
          </Alert>
        )}
        {!full && !unknown && (
          <FileDrop label="Choose a photo" accept="image/jpeg,image/png" maxSize={MAX_PHOTO_BYTES} help="JPEG or PNG. Platform staff review each photo before buyers see it." onFiles={([chosen]) => setFile(chosen)} />
        )}
        {file && <p>Selected: <strong>{file.name}</strong></p>}
        {shown && check.errors.file && <p className="field-error" role="alert">{check.errors.file}</p>}
        <TextInput label="Caption (optional)" value={caption} maxLength={CAPTION_MAX} disabled={full || unknown} error={check.errors.caption} help={`Up to ${CAPTION_MAX} characters. It cannot be changed after upload.`} onChange={(e) => setCaption(e.target.value)} />
        <div className="inline">
          <Button type="submit" variant="primary" pending={upload.isPending} pendingLabel="Uploading…" disabled={full || unknown || !file}>Upload photo</Button>
        </div>
      </form>
    </Card>
  );
}

function PhotoCard({ storeId, photo, photos, canManage, onRemove }) {
  const reorder = useReorderStallPhotos(storeId);
  const { notify } = useNotify();
  const size = thumbnailSize(photo);
  const move = (by) => {
    const ids = movedOrder(photos, photo.id, by);
    if (!ids) return;
    reorder.mutate(ids, { onError: (error) => notify({ tone: 'warning', title: 'Order not saved', body: describe(error) }) });
  };
  const live = isLive(photo);
  const index = photos.filter(isLive).findIndex((p) => p.id === photo.id);
  return (
    <li className="card stack">
      {size ? <ProtectedImage path={stallPhotoImagePath(storeId, photo.id, size)} alt={photo.caption || 'Stall photo'} /> : <p className="text-muted">The images were erased after rejection.</p>}
      <p><StatusBadge status={photo.status} map={PHOTO_STATUS} /> {photo.caption && <span>{photo.caption}</span>}</p>
      {photo.status === 'REJECTED' && photo.reviewReason && <Alert tone="warning" title="Why it was rejected">{photo.reviewReason}</Alert>}
      {canManage && (
        <div className="inline">
          {live && <Button disabled={index <= 0 || reorder.isPending} onClick={() => move(-1)}>Move {photo.caption || 'photo'} earlier</Button>}
          {live && <Button disabled={index === liveCount(photos) - 1 || reorder.isPending} onClick={() => move(1)}>Move {photo.caption || 'photo'} later</Button>}
          <Button variant="danger" onClick={() => onRemove(photo)}>Remove {photo.caption || 'photo'}</Button>
        </div>
      )}
    </li>
  );
}

function Photos({ storeId }) {
  const canManage = useCanManageStall();
  const photos = useStallPhotos(storeId, { enabled: useStallReadsEnabled() });
  const remove = useDeleteStallPhoto(storeId);
  const [removing, setRemoving] = useState(null);
  const { notify } = useNotify();
  const list = photos.data ?? [];
  const confirm = () =>
    remove.mutate(removing.id, {
      onSuccess: () => {
        notify({ tone: 'success', title: 'Photo removed' });
        setRemoving(null);
      },
      onError: (error) => {
        if (!isUnknownOutcome(error)) {
          notify({ tone: 'warning', title: 'Photo not removed', body: describe(error) });
          setRemoving(null);
        }
      },
    });
  return (
    <StallOnlyGate error={photos.error} pending={photos.isPending} onRetry={() => photos.refetch()}>
      <div className="stack">
        <PageActions><LinkButton to="/settings/stall" icon="arrow-left">Stall profile</LinkButton></PageActions>
        <p className="text-muted">Photos of your stall. Buyers see only approved photos, first in the order below.</p>
        {canManage ? <UploadCard storeId={storeId} photos={list} /> : <Alert tone="info" title="View only.">Changing photos needs the local market manage permission in this store.</Alert>}
        {list.length === 0 ? (
          <EmptyState title="No photos yet"><p className="text-muted">Uploaded photos appear here with their review status.</p></EmptyState>
        ) : (
          <ul className="content-grid list-reset" aria-label="Stall photos">
            {list.map((photo) => <PhotoCard key={photo.id} storeId={storeId} photo={photo} photos={list} canManage={canManage} onRemove={setRemoving} />)}
          </ul>
        )}
        {removing && (
          <ConfirmDialog open title="Remove this photo?" tone="danger" confirmLabel="Remove" pendingLabel="Removing…" pending={remove.isPending} onConfirm={confirm} onCancel={() => setRemoving(null)}>
            <div className="stack">
              <p>The photo and its images are erased now and cannot be restored. You can upload it again, and it will be reviewed again.</p>
              {isUnknownOutcome(remove.error) && <Alert tone="warning" live="assertive" title="No answer from the server.">The photo may already be gone. Close this and check the list.</Alert>}
            </div>
          </ConfirmDialog>
        )}
      </div>
    </StallOnlyGate>
  );
}

/** /settings/stall/photos: the stall's photos with their review status; upload, order and remove (TASK-031 slice 3, backend E19-T15). */
export function StallPhotosPage() {
  return <RequireStore>{(storeId) => <Photos key={storeId} storeId={storeId} />}</RequireStore>;
}
