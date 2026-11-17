import { describe, expect, it } from 'vitest';
import { ApiRequestError, ErrorKind } from '../api/api-error.js';
import { createQueryKeys } from './query-keys.js';
import { createQueryClient, MAX_QUERY_RETRIES, shouldRetryQuery } from './query-client.js';

const apiError = (kind) => new ApiRequestError({ kind });

describe('shouldRetryQuery', () => {
  it.each([ErrorKind.NETWORK, ErrorKind.SERVER])('retries transient "%s" failures up to the limit', (kind) => {
    expect(shouldRetryQuery(0, apiError(kind))).toBe(true);
    expect(shouldRetryQuery(MAX_QUERY_RETRIES - 1, apiError(kind))).toBe(true);
    expect(shouldRetryQuery(MAX_QUERY_RETRIES, apiError(kind))).toBe(false);
  });

  it.each([
    ErrorKind.VALIDATION, ErrorKind.UNAUTHORIZED, ErrorKind.FORBIDDEN, ErrorKind.NOT_FOUND,
    ErrorKind.CONFLICT, ErrorKind.UNPROCESSABLE, ErrorKind.RATE_LIMITED, ErrorKind.HTTP,
  ])('never retries "%s"', (kind) => {
    expect(shouldRetryQuery(0, apiError(kind))).toBe(false);
  });

  it('never retries non-API errors (programming bugs)', () => {
    expect(shouldRetryQuery(0, new TypeError('x is undefined'))).toBe(false);
  });
});

describe('createQueryClient', () => {
  it('applies the shared defaults and never retries mutations', () => {
    const client = createQueryClient();
    const defaults = client.getDefaultOptions();
    expect(defaults.queries.retry).toBe(shouldRetryQuery);
    expect(defaults.mutations.retry).toBe(false);
  });
});

describe('createQueryKeys', () => {
  it('builds hierarchical keys so prefixes invalidate whole families', () => {
    const keys = createQueryKeys('catalog');
    expect(keys.all).toEqual(['catalog']);
    expect(keys.lists()).toEqual(['catalog', 'list']);
    expect(keys.list({ page: 1 })).toEqual(['catalog', 'list', { page: 1 }]);
    expect(keys.details()).toEqual(['catalog', 'detail']);
    expect(keys.detail('p1')).toEqual(['catalog', 'detail', 'p1']);
    expect(keys.list({ page: 1 }).slice(0, 2)).toEqual(keys.lists());
  });

  it('requires a feature name', () => {
    expect(() => createQueryKeys('')).toThrow(TypeError);
  });
});
