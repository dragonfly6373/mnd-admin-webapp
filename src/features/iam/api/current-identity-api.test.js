import { describe, expect, it, vi } from 'vitest';
import { ApiRequestError, ErrorKind } from '@common/api/api-error.js';
import { CURRENT_IDENTITY_PATH, fetchCurrentIdentity, invalidateIdentityOnForbidden, toGrants } from './current-identity-api.js';
import { currentIdentityKey } from './identity-keys.js';

const forbidden = (code = 'VALIDATION_ERROR') => new ApiRequestError({ kind: ErrorKind.FORBIDDEN, status: 403, errors: [{ code, message: 'denied' }] });

describe('current identity (GET /iam/me, TASK-020)', () => {
  it('reads /iam/me and returns its data', async () => {
    const me = { authIdentityId: 'i1', platformPermissions: [], stores: [] };
    const client = { get: vi.fn(async () => ({ data: me, meta: null })) };
    const signal = new AbortController().signal;
    expect(await fetchCurrentIdentity(client, { signal })).toBe(me);
    expect(client.get).toHaveBeenCalledWith('/iam/me', { signal });
  });

  it('maps permissions into grants per store and platform', () => {
    const grants = toGrants({ platformPermissions: ['platform.roles.manage'], stores: [{ storeId: 's1', permissions: ['feedback.moderate'] }] });
    expect(grants.known).toBe(true);
    expect([...grants.platform]).toEqual(['platform.roles.manage']);
    expect([...grants.stores.get('s1')]).toEqual(['feedback.moderate']);
  });

  it('a 403 invalidates the identity, except a step-up challenge or a 403 from /iam/me itself', () => {
    const queryClient = { invalidateQueries: vi.fn() };
    const onForbidden = invalidateIdentityOnForbidden(queryClient);
    onForbidden(forbidden(), { method: 'GET', path: '/stores/s1/reviews' });
    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({ queryKey: currentIdentityKey() });
    queryClient.invalidateQueries.mockClear();
    onForbidden(forbidden('STEP_UP_REQUIRED'), { method: 'PATCH', path: '/stores/s1/settings' });
    onForbidden(forbidden(), { method: 'GET', path: CURRENT_IDENTITY_PATH });
    expect(queryClient.invalidateQueries).not.toHaveBeenCalled();
  });
});
