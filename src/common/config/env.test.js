import { describe, expect, it } from 'vitest';
import { readApiConfig, readOidcConfig } from './env.js';

describe('readApiConfig', () => {
  it('defaults to the same-origin /api path', () => {
    expect(readApiConfig({})).toEqual({ baseUrl: '/api' });
    expect(readApiConfig({ VITE_API_BASE_URL: '  ' })).toEqual({ baseUrl: '/api' });
  });

  it('uses VITE_API_BASE_URL without trailing slashes', () => {
    expect(readApiConfig({ VITE_API_BASE_URL: 'https://gateway.example.test/v1/' })).toEqual({
      baseUrl: 'https://gateway.example.test/v1',
    });
  });
});

describe('readOidcConfig', () => {
  it('is disabled until both issuer and client id are set', () => {
    expect(readOidcConfig({}, 'https://admin.test').enabled).toBe(false);
    expect(readOidcConfig({ VITE_OIDC_ISSUER: 'https://idp.test' }, 'https://admin.test').enabled).toBe(false);
  });

  it('builds the callback URL from the origin and defaults the scope', () => {
    const config = readOidcConfig(
      { VITE_OIDC_ISSUER: ' https://idp.test/realms/mnd/ ', VITE_OIDC_CLIENT_ID: 'mnd-admin' },
      'https://admin.test',
    );
    expect(config).toEqual({
      enabled: true,
      issuer: 'https://idp.test/realms/mnd',
      clientId: 'mnd-admin',
      scope: 'openid email profile',
      redirectUri: 'https://admin.test/auth/callback',
      devMode: false,
      iamAccessToken: false,
    });
  });
});

describe('readOidcConfig iamAccessToken (TASK-059)', () => {
  const base = { VITE_OIDC_ISSUER: 'https://iam.test', VITE_OIDC_CLIENT_ID: 'admin-web' };
  it('is on only with the IAM switch and a configured issuer', () => {
    expect(readOidcConfig({ ...base, VITE_IAM_ROUTES_LIVE: 'true' }, 'https://admin.test').iamAccessToken).toBe(true);
    expect(readOidcConfig(base, 'https://admin.test').iamAccessToken).toBe(false);
    expect(readOidcConfig({ VITE_IAM_ROUTES_LIVE: 'true' }, 'https://admin.test').iamAccessToken).toBe(false);
  });
});
