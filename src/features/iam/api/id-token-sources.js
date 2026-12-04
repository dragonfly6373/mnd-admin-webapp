// Where the OIDC ID token for POST /auth/login comes from (TASK-004 decision D1).
//
// Every source has the same shape:
//   kind:            'redirect' (real IdP), 'manual' (dev-only paste form) or 'unavailable' (not configured)
//   isCallback(url): true when `url` is the IdP redirect back to this app
//   beginSignIn(state)      redirect sources: navigate to the IdP; `state` comes back on the callback
//   completeSignIn(url)     redirect sources: exchange the code -> { idToken, state }
//   signOut()               forget anything the source holds locally
import { InMemoryWebStorage, UserManager, WebStorageStateStore } from 'oidc-client-ts';

/**
 * OIDC Authorization Code + PKCE against any standard issuer.
 * - The signed-in user (ID/access/refresh tokens) is kept in memory only, never in browser storage.
 * - The PKCE verifier and our `state` sit in sessionStorage only for the round trip to the IdP;
 *   oidc-client-ts removes them when the callback is processed.
 * - No silent renew or session monitoring: the backend session is separate and has no refresh (15 min TTL).
 */
export function createOidcUserManager(config) {
  return new UserManager({
    authority: config.issuer,
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: 'code',
    scope: config.scope,
    userStore: new WebStorageStateStore({ store: new InMemoryWebStorage() }),
    stateStore: new WebStorageStateStore({ store: globalThis.sessionStorage }),
    automaticSilentRenew: false,
    monitorSession: false,
    loadUserInfo: false,
  });
}

export function createOidcIdTokenSource(config, { userManager } = {}) {
  const manager = userManager ?? createOidcUserManager(config);
  const callbackPath = new URL(config.redirectUri).pathname;

  return {
    kind: 'redirect',
    isCallback: (url) => url.pathname === callbackPath,
    beginSignIn: (state) => manager.signinRedirect({ state }),
    async completeSignIn(url) {
      const user = await manager.signinCallback(url.href);
      if (!user?.id_token) throw new Error('The identity provider did not return an ID token.');
      const idToken = user.id_token;
      const state = user.state ?? {};
      await manager.removeUser(); // the backend session replaces the IdP tokens; keep nothing around
      return { idToken, state };
    },
    signOut: () => manager.removeUser(),
  };
}

/**
 * IAM cutover sign-in (TASK-059, user decision 2026-12-04 cutover Q3b): Authorization Code + PKCE with the `admin-web`
 * client at the IAM issuer. The IAM ACCESS token is the bearer for store-api and the IAM routes; there is no
 * POST /auth/login. Same redirect round trip and in-memory storage as the ID-token source; a completed sign-in
 * yields `{ accessToken, expiresAt, state }`. No refresh token is used: when the access token ends, the person signs in again.
 */
export function createIamAccessTokenSource(config, { userManager } = {}) {
  const manager = userManager ?? createOidcUserManager(config);
  const callbackPath = new URL(config.redirectUri).pathname;

  return {
    kind: 'redirect',
    flow: 'iam-access-token',
    isCallback: (url) => url.pathname === callbackPath,
    beginSignIn: (state) => manager.signinRedirect({ state }),
    async completeSignIn(url) {
      const user = await manager.signinCallback(url.href);
      if (!user?.access_token) throw new Error('The identity provider did not return an access token.');
      const { access_token: accessToken, expires_at: expiresAtSeconds } = user;
      const state = user.state ?? {};
      await manager.removeUser(); // nothing stays in the library's store; the session store holds the token in memory
      const expiresAt = Number.isFinite(expiresAtSeconds) ? new Date(expiresAtSeconds * 1000).toISOString() : null;
      return { accessToken, expiresAt, state };
    },
    signOut: () => manager.removeUser(),
  };
}

/**
 * DEV ONLY. Used when no IdP is configured in a dev build: the developer pastes an ID token obtained from
 * the backend's configured issuer. The backend still verifies it, so this bypasses nothing server-side.
 */
export function createDevIdTokenSource() {
  return { kind: 'manual', isCallback: () => false, signOut: async () => {} };
}

/** Production build without OIDC configuration: sign-in is impossible and the UI says so. */
export function createUnavailableIdTokenSource() {
  return { kind: 'unavailable', isCallback: () => false, signOut: async () => {} };
}

/** @param {ReturnType<import('@common/config/env.js').readOidcConfig>} config */
export function createIdTokenSource(config) {
  if (config.enabled && config.iamAccessToken) return createIamAccessTokenSource(config);
  if (config.enabled) return createOidcIdTokenSource(config);
  if (config.devMode) return createDevIdTokenSource();
  return createUnavailableIdTokenSource();
}
