import { describe, expect, it, vi } from 'vitest';
import { InMemoryWebStorage } from 'oidc-client-ts';
import { createIamAccessTokenSource, createIdTokenSource, createOidcIdTokenSource, createOidcUserManager } from './id-token-sources.js';

const config = { enabled: true, issuer: 'https://idp.test', clientId: 'mnd-admin', scope: 'openid email', redirectUri: 'https://admin.test/auth/callback', devMode: false };

describe('OIDC ID-token source', () => {
  it('redirects with our state, recognizes only its callback path, and keeps no IdP tokens after the exchange', async () => {
    const userManager = {
      signinRedirect: vi.fn(async () => {}),
      signinCallback: vi.fn(async () => ({ id_token: 'id-token', state: { returnTo: '/orders' } })),
      removeUser: vi.fn(async () => {}),
    };
    const source = createOidcIdTokenSource(config, { userManager });
    expect(source.kind).toBe('redirect');
    expect(source.isCallback(new URL('https://admin.test/auth/callback?code=1'))).toBe(true);
    expect(source.isCallback(new URL('https://admin.test/orders'))).toBe(false);

    await source.beginSignIn({ returnTo: '/orders', inviteToken: null });
    expect(userManager.signinRedirect).toHaveBeenCalledWith({ state: { returnTo: '/orders', inviteToken: null } });

    await expect(source.completeSignIn(new URL('https://admin.test/auth/callback?code=1'))).resolves.toEqual({ idToken: 'id-token', state: { returnTo: '/orders' } });
    expect(userManager.removeUser).toHaveBeenCalled();
  });

  it('fails the callback when the IdP returns no ID token (e.g. the openid scope is missing)', async () => {
    const userManager = { signinCallback: vi.fn(async () => ({ access_token: 'a' })), removeUser: vi.fn() };
    await expect(createOidcIdTokenSource(config, { userManager }).completeSignIn(new URL('https://admin.test/auth/callback'))).rejects.toThrow(/ID token/);
  });

  it('keeps the signed-in user in memory and the PKCE round-trip state in sessionStorage, never localStorage', () => {
    const { settings } = createOidcUserManager(config);
    expect(settings.userStore._store).toBeInstanceOf(InMemoryWebStorage);
    expect(settings.stateStore._store).toBe(globalThis.sessionStorage);
    expect(settings).toMatchObject({ automaticSilentRenew: false, monitorSession: false, response_type: 'code' });
  });
});

describe('createIdTokenSource', () => {
  it('uses OIDC when configured, the dev paste form only in dev builds, otherwise reports unavailable', () => {
    expect(createIdTokenSource(config).kind).toBe('redirect');
    expect(createIdTokenSource({ ...config, enabled: false, devMode: true }).kind).toBe('manual');
    expect(createIdTokenSource({ ...config, enabled: false, devMode: false }).kind).toBe('unavailable');
  });
});

describe('IAM access-token source (TASK-059)', () => {
  const iamConfig = { ...config, clientId: 'admin-web', iamAccessToken: true };

  it('is chosen only with the switch on and a configured issuer', () => {
    expect(createIdTokenSource(iamConfig).flow).toBe('iam-access-token');
    expect(createIdTokenSource({ ...iamConfig, iamAccessToken: false }).flow).toBeUndefined();
    expect(createIdTokenSource({ ...iamConfig, enabled: false, iamAccessToken: false, devMode: true }).kind).toBe('manual');
  });

  it('returns the access token and its expiry, and keeps nothing in the library store', async () => {
    const userManager = {
      signinRedirect: vi.fn(async () => {}),
      signinCallback: vi.fn(async () => ({ access_token: 'access', id_token: 'id', expires_at: 1_800_000_000, state: { returnTo: '/orders' } })),
      removeUser: vi.fn(async () => {}),
    };
    const source = createIamAccessTokenSource(iamConfig, { userManager });
    const result = await source.completeSignIn(new URL('https://admin.test/auth/callback?code=1'));
    expect(result).toEqual({ accessToken: 'access', idTokenHint: 'id', expiresAt: new Date(1_800_000_000 * 1000).toISOString(), state: { returnTo: '/orders' } });
    expect(userManager.removeUser).toHaveBeenCalled();
  });

  it('fails the callback when IAM returns no access token', async () => {
    const userManager = { signinCallback: vi.fn(async () => ({ id_token: 'id' })), removeUser: vi.fn() };
    await expect(createIamAccessTokenSource(iamConfig, { userManager }).completeSignIn(new URL('https://admin.test/auth/callback'))).rejects.toThrow(/access token/);
  });

  describe('sign-out (user decision 2026-12-05, batch item 12)', () => {
    const discovery = (extra = {}) => ({
      removeUser: vi.fn(async () => {}),
      metadataService: { getRevocationEndpoint: vi.fn(async () => 'https://idp.test/oauth2/revoke'), getEndSessionEndpoint: vi.fn(async () => 'https://idp.test/connect/logout') },
      ...extra,
    });

    it('revokes the access token as a public client, then goes to end-session with the hint and the admin origin', async () => {
      const order = [];
      const fetchImpl = vi.fn(async () => { order.push('revoke'); return { ok: true }; });
      const navigate = vi.fn(() => order.push('navigate'));
      const source = createIamAccessTokenSource(iamConfig, { userManager: discovery(), fetchImpl, navigate });
      await source.signOut({ accessToken: 'access', idTokenHint: 'id' });

      const [url, init] = fetchImpl.mock.calls[0];
      expect(url).toBe('https://idp.test/oauth2/revoke');
      expect(init.method).toBe('POST');
      expect(Object.fromEntries(init.body)).toEqual({ client_id: 'admin-web', token: 'access', token_type_hint: 'access_token' });
      const target = new URL(navigate.mock.calls[0][0]);
      expect(`${target.origin}${target.pathname}`).toBe('https://idp.test/connect/logout');
      expect(Object.fromEntries(target.searchParams)).toEqual({ id_token_hint: 'id', post_logout_redirect_uri: 'https://admin.test/' });
      expect(order).toEqual(['revoke', 'navigate']);
    });

    it('still ends the IAM session when the revoke fails (network error or refusal)', async () => {
      for (const fetchImpl of [vi.fn(async () => { throw new TypeError('network'); }), vi.fn(async () => ({ ok: false, status: 500 }))]) {
        const navigate = vi.fn();
        await createIamAccessTokenSource(iamConfig, { userManager: discovery(), fetchImpl, navigate }).signOut({ accessToken: 'access', idTokenHint: 'id' });
        expect(fetchImpl).toHaveBeenCalledTimes(1);
        expect(navigate).toHaveBeenCalledTimes(1);
      }
    });

    it('falls back to the issuer paths when discovery has no endpoints', async () => {
      const fetchImpl = vi.fn(async () => ({ ok: true }));
      const navigate = vi.fn();
      const userManager = { removeUser: vi.fn(async () => {}), metadataService: { getRevocationEndpoint: vi.fn(async () => { throw new Error('offline'); }), getEndSessionEndpoint: vi.fn(async () => undefined) } };
      await createIamAccessTokenSource(iamConfig, { userManager, fetchImpl, navigate }).signOut({ accessToken: 'access', idTokenHint: 'id' });
      expect(fetchImpl.mock.calls[0][0]).toBe('https://idp.test/oauth2/revoke');
      expect(navigate.mock.calls[0][0]).toMatch(/^https:\/\/idp\.test\/connect\/logout\?/);
    });

    it('skips the revoke when there is no access token (expired session) but still ends the session', async () => {
      const fetchImpl = vi.fn();
      const navigate = vi.fn();
      await createIamAccessTokenSource(iamConfig, { userManager: discovery(), fetchImpl, navigate }).signOut({ accessToken: null, idTokenHint: null });
      expect(fetchImpl).not.toHaveBeenCalled();
      expect(Object.fromEntries(new URL(navigate.mock.calls[0][0]).searchParams)).toEqual({ post_logout_redirect_uri: 'https://admin.test/' });
    });

    it('the switch OFF source (ID-token flow) signs out locally only', async () => {
      const userManager = { removeUser: vi.fn(async () => {}) };
      const source = createOidcIdTokenSource(config, { userManager });
      await source.signOut({ accessToken: 'x' });
      expect(userManager.removeUser).toHaveBeenCalled();
    });
  });
});
