import { describe, expect, it, vi } from 'vitest';
import { InMemoryWebStorage } from 'oidc-client-ts';
import { createIdTokenSource, createOidcIdTokenSource, createOidcUserManager } from './id-token-sources.js';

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
