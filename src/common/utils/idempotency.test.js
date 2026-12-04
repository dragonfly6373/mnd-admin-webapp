import { describe, expect, it } from 'vitest';
import { ApiRequestError, ErrorKind } from '../api/api-error.js';
import { createIntentKeys } from './idempotency.js';

const counter = () => {
  let n = 0;
  return () => `key-${(n += 1)}`;
};
const failure = (kind, status = null) => new ApiRequestError({ kind, status });

describe('createIntentKeys', () => {
  it('gives a fresh key to every deliberate request, also after a success', () => {
    const keys = createIntentKeys(counter());
    const body = { quantity: '-3', reason: 'damaged' };
    expect(keys.keyFor(body)).toBe('key-1');
    keys.settle();
    expect(keys.keyFor(body)).toBe('key-2');
  });

  it('reuses the key only to retry the same request after an unknown outcome', () => {
    const keys = createIntentKeys(counter());
    const body = { quantity: '5', reason: 'received' };
    expect(keys.keyFor(body)).toBe('key-1');
    keys.settle(failure(ErrorKind.NETWORK));
    expect(keys.hasPendingRetry()).toBe(true);
    expect(keys.keyFor({ ...body })).toBe('key-1');
    keys.settle(failure(ErrorKind.SERVER, 503));
    expect(keys.keyFor(body)).toBe('key-1');
  });

  it('starts a new intent after a definite refusal, so a corrected request is not a replay', () => {
    const keys = createIntentKeys(counter());
    const body = { quantity: '5', reason: 'received' };
    keys.keyFor(body);
    keys.settle(failure(ErrorKind.CONFLICT, 409));
    expect(keys.hasPendingRetry()).toBe(false);
    expect(keys.keyFor(body)).toBe('key-2');
    keys.settle(failure(ErrorKind.VALIDATION, 400));
    expect(keys.keyFor(body)).toBe('key-3');
  });

  it('never reuses a key for a different body, even after an unknown outcome', () => {
    const keys = createIntentKeys(counter());
    keys.keyFor({ quantity: '5' });
    keys.settle(failure(ErrorKind.NETWORK));
    expect(keys.keyFor({ quantity: '6' })).toBe('key-2');
  });
});
