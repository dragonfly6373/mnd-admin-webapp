import { CAPTION_MAX, MAX_LIVE_PHOTOS, MAX_PHOTO_BYTES, PhotoStatus } from '../api/localmarket-api.js';

export const PHOTO_STATUS = {
  PENDING: { tone: 'warning', label: 'Waiting for review' },
  APPROVED: { tone: 'success', label: 'Approved' },
  REJECTED: { tone: 'danger', label: 'Rejected' },
};

/** A live photo counts toward the limit of six and can be ordered: pending or approved. */
export const isLive = (photo) => photo.status === PhotoStatus.PENDING || photo.status === PhotoStatus.APPROVED;
export const liveCount = (photos) => photos.filter(isLive).length;
export const canUploadMore = (photos) => liveCount(photos) < MAX_LIVE_PHOTOS;

/** The smallest stored rendition (the 800 px one) for a thumbnail, or null when the images were erased. */
export function thumbnailSize(photo) {
  const sizes = (photo.sizes ?? []).map((s) => s.size);
  return sizes.length ? Math.min(...sizes) : null;
}

const CONTROL = /\p{Cc}/u;
const ACCEPT_TYPES = new Set(['image/jpeg', 'image/png']);

/** Checks an upload before sending: a JPEG or PNG of at most 5 MB, and an optional caption (at most 80 characters, no control characters). */
export function checkPhotoUpload({ file, caption }) {
  const errors = {};
  if (!file) errors.file = 'Choose a JPEG or PNG photo.';
  else if (!ACCEPT_TYPES.has(file.type)) errors.file = 'Only JPEG and PNG photos are accepted.';
  else if (file.size > MAX_PHOTO_BYTES) errors.file = 'The photo can be at most 5 MB.';
  else if (file.size === 0) errors.file = 'The file is empty.';
  const text = caption.trim();
  if (CONTROL.test(text)) errors.caption = 'The caption cannot contain control characters.';
  else if ([...text].length > CAPTION_MAX) errors.caption = `The caption can be at most ${CAPTION_MAX} characters.`;
  return { errors, ok: Object.keys(errors).length === 0, caption: text };
}

/** The photo IDs of the live photos after moving the one at `index` by `by` (-1 up, 1 down) among the live ones; null when it cannot move. */
export function movedOrder(photos, photoId, by) {
  const ids = photos.filter(isLive).map((p) => p.id);
  const from = ids.indexOf(photoId);
  const to = from + by;
  if (from < 0 || to < 0 || to >= ids.length) return null;
  [ids[from], ids[to]] = [ids[to], ids[from]];
  return ids;
}

export const REJECT_REASON_MAX = 500;

/** The reason a reviewer gives (1 to 500 characters, no control characters); the stall sees it. */
export function checkRejectReason(value) {
  const reason = value.trim();
  if (!reason) return { error: 'Enter a reason. The stall sees it.' };
  if (CONTROL.test(reason)) return { error: 'The reason cannot contain control characters.' };
  if ([...reason].length > REJECT_REASON_MAX) return { error: `Use at most ${REJECT_REASON_MAX} characters.` };
  return { reason };
}
