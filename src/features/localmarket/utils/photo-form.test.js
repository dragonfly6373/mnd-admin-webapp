import { describe, expect, it } from 'vitest';
import { canUploadMore, checkPhotoUpload, checkRejectReason, movedOrder, thumbnailSize } from './photo-form.js';

const file = (type = 'image/jpeg', size = 100) => ({ type, size, name: 'a.jpg' });
const photo = (id, status = 'APPROVED') => ({ id, status });

describe('checkPhotoUpload', () => {
  it('accepts a small JPEG or PNG with no or a short caption', () => {
    expect(checkPhotoUpload({ file: file(), caption: '' }).ok).toBe(true);
    expect(checkPhotoUpload({ file: file('image/png'), caption: ' Front ' }).caption).toBe('Front');
  });
  it('refuses another type, a big or empty file, a long caption', () => {
    expect(checkPhotoUpload({ file: file('image/gif'), caption: '' }).errors.file).toBeTruthy();
    expect(checkPhotoUpload({ file: file('image/jpeg', 6 * 1024 * 1024), caption: '' }).errors.file).toBeTruthy();
    expect(checkPhotoUpload({ file: file('image/jpeg', 0), caption: '' }).errors.file).toBeTruthy();
    expect(checkPhotoUpload({ file: file(), caption: 'x'.repeat(81) }).errors.caption).toBeTruthy();
    expect(checkPhotoUpload({ file: null, caption: '' }).errors.file).toBeTruthy();
  });
});

describe('photo order and limit', () => {
  const photos = [photo('a'), photo('r', 'REJECTED'), photo('b', 'PENDING'), photo('c')];
  it('moves among live photos only', () => {
    expect(movedOrder(photos, 'b', -1)).toEqual(['b', 'a', 'c']);
    expect(movedOrder(photos, 'a', -1)).toBeNull();
    expect(movedOrder(photos, 'c', 1)).toBeNull();
    expect(movedOrder(photos, 'r', 1)).toBeNull();
  });
  it('counts pending and approved toward six', () => {
    expect(canUploadMore(photos)).toBe(true);
    expect(canUploadMore(Array.from({ length: 6 }, (_, i) => photo(`p${i}`)))).toBe(false);
  });
  it('picks the smallest stored size, none when erased', () => {
    expect(thumbnailSize({ sizes: [{ size: 1600 }, { size: 800 }] })).toBe(800);
    expect(thumbnailSize({ sizes: [] })).toBeNull();
  });
});

describe('checkRejectReason', () => {
  it('needs a trimmed reason of at most 500 characters', () => {
    expect(checkRejectReason('  ').error).toBeTruthy();
    expect(checkRejectReason('x'.repeat(501)).error).toBeTruthy();
    expect(checkRejectReason(' Blurry ').reason).toBe('Blurry');
  });
});
