// Admin session state machine (TASK-004). Plain JS: the HTTP client reads the token from here without React,
// and React subscribes through useSyncExternalStore.
//
//   anonymous | expired | logged-out --signIn--> signing-in --/auth/login-->
//       mfa-pending    --/auth/mfa----------------------------------\
//       device-pending --/auth/device-verification(/completion)-----+--> authenticated | invite-pending
//       AUTHENTICATED (session token, or raw ID token when the phone is unverified) --/
//   invite-pending --accept/dismiss--> authenticated
//   authenticated --timer or 401 with the current token--> expired;  --logout--> logged-out
//
// Tokens (session, challenge, raw ID token) live in closure variables only and are never part of the snapshot.
// Only the trusted-device token is persisted (decision D2, see device-token-store.js).
import { isApiRequestError, ErrorKind } from '@common/api/api-error.js';
import * as authApi from '../api/auth-api.js';
import { safeReturnPath } from './return-path.js';

export const SessionStatus = Object.freeze({
  ANONYMOUS: 'anonymous',
  SIGNING_IN: 'signing-in',
  MFA_PENDING: 'mfa-pending',
  DEVICE_PENDING: 'device-pending',
  INVITE_PENDING: 'invite-pending',
  AUTHENTICATED: 'authenticated',
  EXPIRED: 'expired',
  LOGGED_OUT: 'logged-out',
});

const HAS_SESSION = new Set([SessionStatus.AUTHENTICATED, SessionStatus.INVITE_PENDING]);
const MAX_TIMER_MS = 2_147_483_647; // setTimeout overflows past ~24.8 days
const INVITE_PATH = '/accept-invite';

/** One claim of a JWT payload (not verified: display and timers only); null when it cannot be read. */
export function jwtClaim(token, name) {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(payload.padEnd(payload.length + ((4 - (payload.length % 4)) % 4), '=')))[name] ?? null;
  } catch {
    return null;
  }
}

/** Expiry of a JWT from its `exp` claim, as an ISO string; null when it cannot be read. */
export function jwtExpiry(token) {
  const exp = jwtClaim(token, 'exp');
  return Number.isFinite(exp) ? new Date(exp * 1000).toISOString() : null;
}

const initialState = Object.freeze({
  status: SessionStatus.ANONYMOUS,
  busy: false,
  authIdentityId: null,
  expiresAt: null,
  phoneVerificationRequired: false,
  hasPendingInvite: false,
  /** Device OTP sent: { challengeId, maskedPhone, expiresAt } */
  device: null,
  /** Last failure, with the step it happened in, e.g. { step: 'mfa', error } */
  failure: null,
});

/**
 * @param {object} deps
 * @param {() => ReturnType<import('@common/api/http-client.js').createHttpClient>} deps.getClient
 * @param {ReturnType<import('../api/id-token-sources.js').createIdTokenSource>} deps.idTokenSource
 * @param {{ get(): string|null, set(t: string): void, clear(): void }} deps.deviceTokens
 * @param {string} [deps.deviceLabel]  Shown in the backend's trusted-device list.
 * @param {() => number} [deps.now]
 * @param {{ set: typeof setTimeout, clear: typeof clearTimeout }} [deps.timers]
 * @param {number} [deps.expirySkewMs]  End the session this much before the server does.
 */
export function createSessionStore({
  getClient,
  idTokenSource,
  deviceTokens,
  deviceLabel = 'MND Admin (web)',
  now = () => Date.now(),
  timers = { set: (...a) => globalThis.setTimeout(...a), clear: (id) => globalThis.clearTimeout(id) },
  expirySkewMs = 5_000,
}) {
  let state = initialState;
  let accessToken = null;
  let idTokenHint = null; // IAM path only: the ID token IAM issued, kept in memory for end-session
  let challengeToken = null;
  let inviteToken = null;
  let returnTo = '/';
  let expiryTimer = null;
  let started = false;
  const listeners = new Set();

  function set(patch) {
    state = { ...state, ...patch };
    for (const listener of listeners) listener();
  }

  function setInvite(token) {
    inviteToken = token || null;
    return { hasPendingInvite: Boolean(inviteToken) };
  }

  function fail(step, error, patch = {}) {
    set({ busy: false, failure: { step, error }, ...patch });
  }

  function clearSession() {
    accessToken = null;
    idTokenHint = null;
    challengeToken = null;
    if (expiryTimer !== null) timers.clear(expiryTimer);
    expiryTimer = null;
  }

  /** Back to a signed-out status, keeping a pending invite so it survives re-authentication. */
  function signedOut(status, failure = null) {
    clearSession();
    set({ ...initialState, status, failure, ...setInvite(inviteToken) });
  }

  function establish({ authIdentityId, token, expiresAt, phoneVerificationRequired = false }) {
    clearSession();
    accessToken = token;
    const expiresAtMs = expiresAt ? Date.parse(expiresAt) : NaN;
    if (Number.isFinite(expiresAtMs)) {
      const delay = Math.min(Math.max(0, expiresAtMs - expirySkewMs - now()), MAX_TIMER_MS);
      expiryTimer = timers.set(() => {
        expiryTimer = null;
        expire();
      }, delay);
    }
    set({
      ...initialState,
      status: inviteToken ? SessionStatus.INVITE_PENDING : SessionStatus.AUTHENTICATED,
      authIdentityId,
      expiresAt: Number.isFinite(expiresAtMs) ? new Date(expiresAtMs).toISOString() : null,
      phoneVerificationRequired,
      hasPendingInvite: Boolean(inviteToken),
    });
  }

  function expire() {
    if (!HAS_SESSION.has(state.status)) return;
    signedOut(SessionStatus.EXPIRED);
  }

  /** A 401 for the challenge itself means the login step timed out: restart sign-in, explaining why. */
  const challengeRejected = (error) => isApiRequestError(error) && error.kind === ErrorKind.UNAUTHORIZED;

  async function loginWithIdToken(idToken) {
    clearSession();
    set({ ...initialState, status: SessionStatus.SIGNING_IN, busy: true, ...setInvite(inviteToken) });
    let result;
    try {
      result = await authApi.login(getClient(), { idToken, deviceToken: deviceTokens.get(), deviceLabel });
    } catch (error) {
      signedOut(SessionStatus.ANONYMOUS, { step: 'login', error });
      return;
    }
    if (result.deviceToken) deviceTokens.set(result.deviceToken);

    if (result.state === 'MFA_PENDING' && result.challengeToken) {
      challengeToken = result.challengeToken;
      set({ status: SessionStatus.MFA_PENDING, busy: false, authIdentityId: result.authIdentityId });
    } else if (result.state === 'DEVICE_VERIFICATION_PENDING' && result.challengeToken) {
      challengeToken = result.challengeToken;
      set({ status: SessionStatus.DEVICE_PENDING, busy: false, authIdentityId: result.authIdentityId, device: null });
    } else if (result.state === 'AUTHENTICATED' && result.sessionToken) {
      establish({ authIdentityId: result.authIdentityId, token: result.sessionToken, expiresAt: result.sessionExpiresAt });
    } else if (result.state === 'AUTHENTICATED' && result.phoneVerificationRequired) {
      // No verified account phone yet: the backend accepts the raw ID token as the bearer until it expires.
      establish({
        authIdentityId: result.authIdentityId,
        token: idToken,
        expiresAt: jwtExpiry(idToken),
        phoneVerificationRequired: true,
      });
    } else {
      signedOut(SessionStatus.ANONYMOUS, { step: 'login', error: new Error(`Unexpected sign-in state: ${result.state}`) });
    }
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => state,
    /** For the HTTP client. Only a live session yields a token; pending steps send their challenge explicitly. */
    getAccessToken: () => (HAS_SESSION.has(state.status) ? accessToken : null),
    /** Which sign-in UI applies: 'redirect' | 'manual' (dev only) | 'unavailable'. */
    signInKind: idTokenSource.kind,

    /**
     * Run once on app load (idempotent, so StrictMode's double effects are harmless).
     * Handles the IdP callback and picks up an invite token from /accept-invite?token=…
     * @param {{ url: URL, replaceUrl: (path: string) => void }} location
     */
    async start({ url, replaceUrl }) {
      if (started) return;
      started = true;
      if (idTokenSource.isCallback(url)) {
        set({ status: SessionStatus.SIGNING_IN, busy: true });
        let result;
        try {
          result = await idTokenSource.completeSignIn(url);
        } catch (error) {
          replaceUrl('/');
          signedOut(SessionStatus.ANONYMOUS, { step: 'idp', error });
          return;
        }
        returnTo = safeReturnPath(result.state?.returnTo);
        setInvite(result.state?.inviteToken);
        replaceUrl(returnTo);
        if (result.accessToken) {
          // IAM path (TASK-059): the IAM access token is the session bearer; no POST /auth/login, no MFA/device steps here
          // (IAM runs them inside its own authorization flow).
          clearSession();
          establish({
            authIdentityId: jwtClaim(result.accessToken, 'sub'),
            token: result.accessToken,
            expiresAt: result.expiresAt ?? jwtExpiry(result.accessToken),
          });
          idTokenHint = result.idTokenHint ?? null;
          return;
        }
        await loginWithIdToken(result.idToken);
        return;
      }
      if (url.pathname === INVITE_PATH && url.searchParams.get('token')) {
        set(setInvite(url.searchParams.get('token')));
        replaceUrl(INVITE_PATH); // keep the invite token out of browser history
        return;
      }
      returnTo = safeReturnPath(`${url.pathname}${url.search}`);
    },

    /**
     * Redirect sources: go to the IdP, coming back to `returnTo` (sanitized). Manual (dev) sources pass the
     * pasted token to signInWithIdToken instead.
     */
    async signIn({ returnTo: requested } = {}) {
      if (idTokenSource.kind !== 'redirect') return;
      if (requested !== undefined) returnTo = safeReturnPath(requested);
      set({ busy: true, failure: null });
      try {
        await idTokenSource.beginSignIn({ returnTo, inviteToken });
      } catch (error) {
        fail('idp', error);
      }
    },

    signInWithIdToken: (idToken) => loginWithIdToken(idToken.trim()),

    /** @param {{ code?: string, recoveryCode?: string }} input */
    async submitMfa(input) {
      if (state.status !== SessionStatus.MFA_PENDING || state.busy) return;
      set({ busy: true, failure: null });
      try {
        const result = await authApi.completeMfa(getClient(), challengeToken, input);
        establish({ authIdentityId: result.authIdentityId, token: result.accessToken, expiresAt: result.expiresAt });
      } catch (error) {
        // 401 covers a wrong code, a lock-out and an expired challenge alike, so stay here and offer "start over".
        fail('mfa', error);
      }
    },

    async requestDeviceCode() {
      if (state.status !== SessionStatus.DEVICE_PENDING || state.busy) return;
      set({ busy: true, failure: null });
      try {
        const device = await authApi.requestDeviceVerification(getClient(), challengeToken);
        set({ busy: false, device });
      } catch (error) {
        if (challengeRejected(error)) signedOut(SessionStatus.ANONYMOUS, { step: 'challenge', error });
        else fail('device-request', error);
      }
    },

    async submitDeviceCode(code) {
      if (state.status !== SessionStatus.DEVICE_PENDING || !state.device || state.busy) return;
      set({ busy: true, failure: null });
      try {
        const result = await authApi.completeDeviceVerification(getClient(), challengeToken, {
          challengeId: state.device.challengeId,
          code,
          deviceLabel,
        });
        deviceTokens.set(result.deviceToken);
        establish({ authIdentityId: result.authIdentityId, token: result.accessToken, expiresAt: result.expiresAt });
      } catch (error) {
        if (challengeRejected(error)) signedOut(SessionStatus.ANONYMOUS, { step: 'challenge', error });
        else fail('device-code', error);
      }
    },

    /** @returns {Promise<boolean>} true when the invitation was accepted */
    async acceptInvite() {
      if (state.status !== SessionStatus.INVITE_PENDING || state.busy) return false;
      set({ busy: true, failure: null });
      try {
        await authApi.acceptInvite(getClient(), inviteToken);
        setInvite(null);
        set({ status: SessionStatus.AUTHENTICATED, busy: false, hasPendingInvite: false });
        return true;
      } catch (error) {
        // A 401 has already expired the session through handleUnauthorized; the invite is kept for re-login.
        if (HAS_SESSION.has(state.status)) fail('invite', error);
        return false;
      }
    },

    dismissInvite() {
      if (state.status !== SessionStatus.INVITE_PENDING) return;
      setInvite(null);
      set({ status: SessionStatus.AUTHENTICATED, hasPendingInvite: false, failure: null });
    },

    /** Abandon a pending MFA/device step. */
    restart() {
      signedOut(SessionStatus.ANONYMOUS);
    },

    /**
     * Always signs out locally first. Store-api has no logout endpoint (stateless sessions); on the IAM path the source
     * also revokes the access token at IAM and sends the browser to the end-session endpoint (user decision 2026-12-05).
     */
    async logout() {
      const context = idTokenSource.flow === 'iam-access-token' ? { accessToken, idTokenHint } : undefined;
      setInvite(null);
      signedOut(SessionStatus.LOGGED_OUT);
      try {
        await idTokenSource.signOut(context);
      } catch {
        // nothing held locally
      }
    },

    /**
     * HTTP client `onUnauthorized`. Expires the session only when the rejected request carried the CURRENT
     * session token, so a late 401 from an older session or a challenge step cannot sign out a new session.
     */
    handleUnauthorized(_error, { accessToken: usedToken } = {}) {
      if (HAS_SESSION.has(state.status) && usedToken && usedToken === accessToken) expire();
    },
  };
}
