import { describe, expect, it } from 'vitest';
import { ErrorKind } from '@common/api/api-error.js';
import { channelDiff, checkChannelCount, checkTitle, describeKeyFailure, isRevoked, linkableChannels, updateBody } from './api-key-form.js';

describe('api key form', () => {
  it('checks the title on its trimmed text', () => {
    expect(checkTitle('   ')).toMatch(/Enter a title/);
    expect(checkTitle('x'.repeat(256))).toMatch(/at most 255/);
    expect(checkTitle(' Web ')).toBeNull();
  });
  it('caps the channels of one change', () => {
    expect(checkChannelCount(Array.from({ length: 21 }, (_, i) => `c${i}`))).toMatch(/at most 20/);
    expect(checkChannelCount(['a'])).toBeNull();
  });
  it('diffs the ticked channels into sorted add and remove lists and sends only the non-empty ones', () => {
    const diff = channelDiff({ salesChannelIds: ['b', 'a'] }, ['c', 'a', 'd']);
    expect(diff).toEqual({ add: ['c', 'd'], remove: ['b'] });
    expect(updateBody(diff)).toEqual({ addSalesChannelIds: ['c', 'd'], removeSalesChannelIds: ['b'] });
    expect(updateBody({ add: [], remove: ['b'] })).toEqual({ removeSalesChannelIds: ['b'] });
    expect(updateBody({ add: [], remove: [] })).toBeNull();
  });
  it('offers enabled channels and reads revocation from revokedAt', () => {
    expect(linkableChannels([{ id: 'a', disabled: false }, { id: 'b', disabled: true }])).toEqual([{ id: 'a', disabled: false }]);
    expect(isRevoked({ revokedAt: '2026-12-01T00:00:00Z' })).toBe(true);
    expect(isRevoked({ revokedAt: null })).toBe(false);
  });
  it('words a failure by status and keeps the server reason for 409 and 400', () => {
    expect(describeKeyFailure({ kind: ErrorKind.FORBIDDEN }, 'Revoking a key').body).toMatch(/Revoking a key needs/);
    expect(describeKeyFailure({ kind: ErrorKind.CONFLICT, message: 'Opens 2 channels' }).body).toMatch(/Opens 2 channels/);
    expect(describeKeyFailure({ kind: ErrorKind.NETWORK }).title).toBe('No answer from the server');
  });
});
