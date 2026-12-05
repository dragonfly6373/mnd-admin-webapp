// Where the OIDC ID token for POST /auth/login comes from (TASK-004 decision D1).
//
// Every source has the same shape:
//   kind:            'redirect' (real IdP), 'manual' (dev-only paste form) or 'unavailable' (not configured)
//   isCallback(url): true when `url` is the IdP redirect back to this app
//   beginSignIn(state)      redirect sources: navigate to the IdP; `state` comes back on the callback
//   completeSignIn(url)     redirect sources: exchange the code -> { idToken, state }
//   signOut(context)        forget anything the source holds locally; the IAM source also revokes and ends the IAM session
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
 * yields `{ accessToken, idTokenHint, expiresAt, state }`. No refresh token is used: when the access token ends, the person signs in again
 * (confirmed by user decision 2026-12-05, batch item 12).
 *
 * Sign-out (user decision 2026-12-05, batch item 12): `signOut({ accessToken, idTokenHint })` revokes the access token at
 * IAM (`/oauth2/revoke`, public client: `client_id`, `token`, `token_type_hint=access_token`; no secret), then sends the browser
 * to the end-session endpoint (`/connect/logout`) with `id_token_hint` and `post_logout_redirect_uri` = this origin + `/` (it
 * must equal the post-logout URI registered for `admin-web`). Both endpoints come from discovery, with the issuer paths as
 * fallback. A failed revoke never blocks the redirect (the caller has already signed out locally).
 */
export function createIamAccessTokenSource(config, { userManager, fetchImpl, navigate } = {}) {
  const manager = userManager ?? createOidcUserManager(config);
  const send = fetchImpl ?? ((...args) => globalThis.fetch(...args));
  const go = navigate ?? ((url) => globalThis.location.assign(url));
  const endpoint = async (read, fallbackPath) => {
    try {
      const found = await read();
      if (found) return found;
    } catch {
      // discovery unavailable: use the standard path under the issuer
    }
    return `${config.issuer}${fallbackPath}`;
  };
  const callbackPath = new URL(config.redirectUri).pathname;

  return {
    kind: 'redirect',
    flow: 'iam-access-token',
    isCallback: (url) => url.pathname === callbackPath,
    beginSignIn: (state) => manager.signinRedirect({ state }),
    async completeSignIn(url) {
      const user = await manager.signinCallback(url.href);
      if (!user?.access_token) throw new Error('The identity provider did not return an access token.');
      const { access_token: accessToken, id_token: idTokenHint, expires_at: expiresAtSeconds } = user;
      const state = user.state ?? {};
      await manager.removeUser(); // nothing stays in the library's store; the session store holds the token in memory
      const expiresAt = Number.isFinite(expiresAtSeconds) ? new Date(expiresAtSeconds * 1000).toISOString() : null;
      return { accessToken, idTokenHint, expiresAt, state };
    },
    async signOut({ accessToken, idTokenHint } = {}) {
      try {
        await manager.removeUser();
      } catch {
        // nothing held locally
      }
      if (accessToken) {
        try {
          const revoke = await endpoint(() => manager.metadataService?.getRevocationEndpoint(false), '/oauth2/revoke');
          await send(revoke, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ client_id: config.clientId, token: accessToken, token_type_hint: 'access_token' }),
            signal: globalThis.AbortSignal?.timeout?.(5000),
          });
        } catch {
          // a revoke failure must not block the sign-out; the token ends on its own
        }
      }
      const endSession = new URL(await endpoint(() => manager.metadataService?.getEndSessionEndpoint(), '/connect/logout'));
      if (idTokenHint) endSession.searchParams.set('id_token_hint', idTokenHint);
      endSession.searchParams.set('post_logout_redirect_uri', `${new URL(config.redirectUri).origin}/`);
      go(endSession.href);
    },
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
