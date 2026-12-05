import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createHttpClient } from '@common/api/http-client.js';
import { ErrorKind } from '@common/api/api-error.js';
import { createMemoryDeviceTokenStore } from './device-token-store.js';
import { createSessionStore, jwtExpiry, SessionStatus } from './session-store.js';

// Envelopes shaped like mnd-store-api ApiResponse (see TASK-004 "Contract discovery").
const ok = (data) =>
  new Response(JSON.stringify({ data, meta: null, errors: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
const fail = (status, message) =>
  new Response(JSON.stringify({ data: null, meta: null, errors: [{ code: 'VALIDATION_ERROR', message }] }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const NOW = Date.parse('2026-11-17T10:00:00Z');
const IN_15_MIN = '2026-11-17T10:15:00Z';

function fakeJwt(payload) {
  const encode = (value) => btoa(JSON.stringify(value)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${encode({ alg: 'RS256' })}.${encode(payload)}.signature`;
}

/** Routes `METHOD /path` to queued responses and records every call. */
function backend() {
  const routes = new Map();
  const calls = [];
  const fetchImpl = vi.fn(async (url, init) => {
    const key = `${init.method} ${new URL(url, 'http://x').pathname.replace(/^\/api/, '')}`;
    calls.push({ key, auth: init.headers.get('Authorization'), body: init.body ? JSON.parse(init.body) : undefined });
    const queue = routes.get(key);
    if (!queue?.length) throw new Error(`unexpected request ${key}`);
    return queue.shift()();
  });
  return {
    fetchImpl,
    calls,
    on(key, ...responses) {
      routes.set(key, [...(routes.get(key) ?? []), ...responses.map((r) => () => r)]);
    },
  };
}

function setup({ deviceToken = null, source } = {}) {
  const api = backend();
  const timers = { set: vi.fn((fn, ms) => ({ fn, ms })), clear: vi.fn() };
  const deviceTokens = createMemoryDeviceTokenStore(deviceToken);
  const idTokenSource = source ?? {
    kind: 'redirect',
    isCallback: (url) => url.pathname === '/auth/callback',
    beginSignIn: vi.fn(async () => {}),
    completeSignIn: vi.fn(async () => ({ idToken: 'id-token', state: { returnTo: '/orders?page=2' } })),
    signOut: vi.fn(async () => {}),
  };
  let client;
  const store = createSessionStore({
    getClient: () => client,
    idTokenSource,
    deviceTokens,
    timers,
    now: () => NOW,
    expirySkewMs: 0,
  });
  client = createHttpClient({
    baseUrl: '/api',
    getAccessToken: store.getAccessToken,
    onUnauthorized: store.handleUnauthorized,
    fetchImpl: api.fetchImpl,
    createRequestId: () => 'req',
  });
  const replaceUrl = vi.fn();
  const start = (href) => store.start({ url: new URL(href, 'https://admin.test'), replaceUrl });
  return { api, store, client, timers, deviceTokens, idTokenSource, replaceUrl, start, status: () => store.getSnapshot().status };
}

const authenticatedLogin = {
  state: 'AUTHENTICATED',
  authIdentityId: 'ident-1',
  provider: 'oidc',
  sessionToken: 'session-1',
  sessionExpiresAt: IN_15_MIN,
  phoneVerificationRequired: false,
};

describe('session store: anonymous -> authenticated', () => {
  it('starts anonymous with no token, and redirects to the IdP carrying the return location', async () => {
    const t = setup();
    await t.start('/orders?page=2');
    expect(t.status()).toBe(SessionStatus.ANONYMOUS);
    expect(t.store.getAccessToken()).toBeNull();
    await t.store.signIn();
    expect(t.idTokenSource.beginSignIn).toHaveBeenCalledWith({ returnTo: '/orders?page=2', inviteToken: null });
  });

  it('IdP callback: exchanges the code, restores the URL, logs in, and schedules expiry at sessionExpiresAt', async () => {
    const t = setup({ deviceToken: 'device-1' });
    t.api.on('POST /auth/login', ok(authenticatedLogin));
    await t.start('/auth/callback?code=abc&state=xyz');

    expect(t.replaceUrl).toHaveBeenCalledWith('/orders?page=2');
    expect(t.api.calls[0]).toMatchObject({ auth: null, body: { idToken: 'id-token', deviceToken: 'device-1' } });
    expect(t.store.getSnapshot()).toMatchObject({ status: SessionStatus.AUTHENTICATED, authIdentityId: 'ident-1', expiresAt: '2026-11-17T10:15:00.000Z' });
    expect(t.store.getAccessToken()).toBe('session-1');
    expect(t.timers.set).toHaveBeenLastCalledWith(expect.any(Function), 15 * 60 * 1000);
  });

  it('start() is idempotent (React StrictMode runs effects twice)', async () => {
    const t = setup();
    t.api.on('POST /auth/login', ok(authenticatedLogin));
    await Promise.all([t.start('/auth/callback?code=a'), t.start('/auth/callback?code=a')]);
    expect(t.idTokenSource.completeSignIn).toHaveBeenCalledTimes(1);
  });

  it('a failed IdP callback returns to anonymous with the error and a clean URL', async () => {
    const t = setup();
    t.idTokenSource.completeSignIn.mockRejectedValueOnce(new Error('access_denied'));
    await t.start('/auth/callback?error=access_denied');
    expect(t.replaceUrl).toHaveBeenCalledWith('/');
    expect(t.store.getSnapshot()).toMatchObject({ status: SessionStatus.ANONYMOUS, failure: { step: 'idp' } });
  });

  it('a rejected login (unknown identity -> 401) stays anonymous and does not loop through the expiry flow', async () => {
    const t = setup();
    t.api.on('POST /auth/login', fail(401, 'Invalid credentials'));
    await t.store.signInWithIdToken('id-token');
    const { status, failure } = t.store.getSnapshot();
    expect(status).toBe(SessionStatus.ANONYMOUS);
    expect(failure.step).toBe('login');
    expect(failure.error.kind).toBe(ErrorKind.UNAUTHORIZED);
  });

  it('no verified phone: the raw ID token is the bearer until its exp, flagged phoneVerificationRequired; a new device token is kept', async () => {
    const t = setup();
    const idToken = fakeJwt({ sub: 's', exp: NOW / 1000 + 600 });
    t.api.on('POST /auth/login', ok({ ...authenticatedLogin, sessionToken: null, sessionExpiresAt: null, phoneVerificationRequired: true, deviceToken: 'device-new' }));
    await t.store.signInWithIdToken(idToken);
    expect(t.store.getSnapshot()).toMatchObject({ status: SessionStatus.AUTHENTICATED, phoneVerificationRequired: true, expiresAt: '2026-11-17T10:10:00.000Z' });
    expect(t.store.getAccessToken()).toBe(idToken);
    expect(t.deviceTokens.get()).toBe('device-new');
  });
});

describe('session store: MFA-pending', () => {
  let t;
  beforeEach(async () => {
    t = setup();
    t.api.on('POST /auth/login', ok({ state: 'MFA_PENDING', authIdentityId: 'ident-1', challengeToken: 'mfa-challenge' }));
    await t.store.signInWithIdToken('id-token');
  });

  it('holds the challenge without exposing a session token', () => {
    expect(t.status()).toBe(SessionStatus.MFA_PENDING);
    expect(t.store.getAccessToken()).toBeNull();
    expect(JSON.stringify(t.store.getSnapshot())).not.toContain('mfa-challenge');
  });

  it('a wrong code (401) stays MFA-pending with the error, and does not count as session expiry', async () => {
    t.api.on('POST /auth/mfa', fail(401, 'MFA verification failed'));
    await t.store.submitMfa({ code: '000000' });
    expect(t.api.calls.at(-1)).toMatchObject({ auth: 'Bearer mfa-challenge', body: { code: '000000' } });
    expect(t.store.getSnapshot()).toMatchObject({ status: SessionStatus.MFA_PENDING, busy: false, failure: { step: 'mfa' } });
  });

  it('a correct code (or a recovery code) establishes the session', async () => {
    t.api.on('POST /auth/mfa', ok({ authIdentityId: 'ident-1', accessToken: 'session-mfa', expiresAt: IN_15_MIN }));
    await t.store.submitMfa({ recoveryCode: 'abcd-efgh-ijkl-mnop' });
    expect(t.api.calls.at(-1).body).toEqual({ recoveryCode: 'abcd-efgh-ijkl-mnop' });
    expect(t.status()).toBe(SessionStatus.AUTHENTICATED);
    expect(t.store.getAccessToken()).toBe('session-mfa');
  });

  it('start over abandons the challenge', () => {
    t.store.restart();
    expect(t.status()).toBe(SessionStatus.ANONYMOUS);
  });
});

describe('session store: device-pending', () => {
  let t;
  beforeEach(async () => {
    t = setup();
    t.api.on('POST /auth/login', ok({ state: 'DEVICE_VERIFICATION_PENDING', authIdentityId: 'ident-1', challengeToken: 'device-challenge' }));
    await t.store.signInWithIdToken('id-token');
  });

  it('sends the code with the challenge token, then completes and stores the trusted-device token', async () => {
    t.api.on('POST /auth/device-verification', ok({ challengeId: 'ch-1', maskedPhone: '*******678', expiresAt: IN_15_MIN }));
    await t.store.requestDeviceCode();
    expect(t.api.calls.at(-1).auth).toBe('Bearer device-challenge');
    expect(t.store.getSnapshot().device).toMatchObject({ challengeId: 'ch-1', maskedPhone: '*******678' });

    t.api.on('POST /auth/device-verification/completion', ok({ authIdentityId: 'ident-1', accessToken: 'session-dev', expiresAt: IN_15_MIN, deviceId: 'd1', deviceToken: 'device-trusted' }));
    await t.store.submitDeviceCode('123456');
    expect(t.api.calls.at(-1).body).toMatchObject({ challengeId: 'ch-1', code: '123456' });
    expect(t.status()).toBe(SessionStatus.AUTHENTICATED);
    expect(t.deviceTokens.get()).toBe('device-trusted');
  });

  it('a wrong (400) or expired (410) code stays pending so the user can retry or resend', async () => {
    t.api.on('POST /auth/device-verification', ok({ challengeId: 'ch-1', maskedPhone: '***', expiresAt: IN_15_MIN }));
    await t.store.requestDeviceCode();
    t.api.on('POST /auth/device-verification/completion', fail(400, 'Invalid code'), fail(410, 'This code has expired'));
    await t.store.submitDeviceCode('111111');
    expect(t.store.getSnapshot()).toMatchObject({ status: SessionStatus.DEVICE_PENDING, failure: { step: 'device-code' } });
    await t.store.submitDeviceCode('222222');
    expect(t.store.getSnapshot().failure.error.kind).toBe(ErrorKind.CONFLICT);
    expect(t.status()).toBe(SessionStatus.DEVICE_PENDING);
  });

  it('an expired login challenge (401) restarts sign-in with an explanation', async () => {
    t.api.on('POST /auth/device-verification', fail(401, 'A valid device verification challenge is required'));
    await t.store.requestDeviceCode();
    expect(t.store.getSnapshot()).toMatchObject({ status: SessionStatus.ANONYMOUS, failure: { step: 'challenge' } });
  });
});

describe('session store: expiry, logout and 401s', () => {
  async function signedIn() {
    const t = setup();
    t.api.on('POST /auth/login', ok(authenticatedLogin));
    await t.store.signInWithIdToken('id-token');
    return t;
  }

  it('the expiry timer moves the session to expired and drops the token', async () => {
    const t = await signedIn();
    t.timers.set.mock.results.at(-1).value.fn();
    expect(t.status()).toBe(SessionStatus.EXPIRED);
    expect(t.store.getAccessToken()).toBeNull();
  });

  it('a 401 for the current session token expires the session exactly once (no redirect loop)', async () => {
    const t = await signedIn();
    const listener = vi.fn();
    t.store.subscribe(listener);
    t.api.on('GET /orders', fail(401, 'expired'), fail(401, 'expired'));
    await expect(t.client.get('/orders')).rejects.toMatchObject({ kind: ErrorKind.UNAUTHORIZED });
    expect(t.status()).toBe(SessionStatus.EXPIRED);
    // Signed out now: the next request carries no token, so its 401 cannot re-trigger anything.
    await expect(t.client.get('/orders')).rejects.toMatchObject({ kind: ErrorKind.UNAUTHORIZED });
    expect(t.api.calls.at(-1).auth).toBeNull();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('a late 401 from a previous session token does not sign out the new session', async () => {
    const t = await signedIn();
    t.store.handleUnauthorized(new Error('late'), { accessToken: 'session-OLD' });
    expect(t.status()).toBe(SessionStatus.AUTHENTICATED);
  });

  it('logout is client-side: drops the token, cancels the timer, and clears the IdP source', async () => {
    const t = await signedIn();
    await t.store.logout();
    expect(t.status()).toBe(SessionStatus.LOGGED_OUT);
    expect(t.store.getAccessToken()).toBeNull();
    expect(t.timers.clear).toHaveBeenCalled();
    expect(t.idTokenSource.signOut).toHaveBeenCalled();
    expect(t.api.calls.map((c) => c.key)).toEqual(['POST /auth/login']); // no logout endpoint exists
  });

  it('logout still completes when the IdP source fails to clear', async () => {
    const t = await signedIn();
    t.idTokenSource.signOut.mockRejectedValueOnce(new Error('boom'));
    await t.store.logout();
    expect(t.status()).toBe(SessionStatus.LOGGED_OUT);
  });

  it('signing in again after expiry establishes a fresh session', async () => {
    const t = await signedIn();
    t.store.handleUnauthorized(new Error('401'), { accessToken: 'session-1' });
    t.api.on('POST /auth/login', ok({ ...authenticatedLogin, sessionToken: 'session-2' }));
    await t.store.signInWithIdToken('id-token-2');
    expect(t.status()).toBe(SessionStatus.AUTHENTICATED);
    expect(t.store.getAccessToken()).toBe('session-2');
  });
});

describe('session store: invite-pending', () => {
  it('picks the invite token from /accept-invite, strips it from the URL, and carries it through the IdP redirect', async () => {
    const t = setup();
    await t.start('/accept-invite?token=inv-1');
    expect(t.replaceUrl).toHaveBeenCalledWith('/accept-invite');
    expect(t.store.getSnapshot().hasPendingInvite).toBe(true);
    await t.store.signIn();
    // /accept-invite is never a return location; the guard sends an invite-pending session there anyway.
    expect(t.idTokenSource.beginSignIn).toHaveBeenCalledWith({ returnTo: '/', inviteToken: 'inv-1' });
  });

  it('after login the user is restricted to the invite step until they accept or dismiss it', async () => {
    const t = setup();
    t.idTokenSource.completeSignIn.mockResolvedValueOnce({ idToken: 'id-token', state: { returnTo: '/accept-invite', inviteToken: 'inv-1' } });
    t.api.on('POST /auth/login', ok(authenticatedLogin));
    await t.start('/auth/callback?code=a');
    expect(t.status()).toBe(SessionStatus.INVITE_PENDING);

    t.api.on('POST /invites/accept', fail(409, 'Invite already used'), ok({ userId: 'u1', activeRoleIds: ['r1'] }));
    await t.store.acceptInvite();
    expect(t.store.getSnapshot()).toMatchObject({ status: SessionStatus.INVITE_PENDING, failure: { step: 'invite' } });

    await t.store.acceptInvite();
    expect(t.api.calls.at(-1)).toMatchObject({ auth: 'Bearer session-1', body: { token: 'inv-1' } });
    expect(t.store.getSnapshot()).toMatchObject({ status: SessionStatus.AUTHENTICATED, hasPendingInvite: false });
  });

  it('a 401 while accepting expires the session but keeps the invite for the next sign-in', async () => {
    const t = setup();
    await t.start('/accept-invite?token=inv-1');
    t.api.on('POST /auth/login', ok(authenticatedLogin), ok(authenticatedLogin));
    await t.store.signInWithIdToken('id-token');
    t.api.on('POST /invites/accept', fail(401, 'Invalid credentials'));
    await t.store.acceptInvite();
    expect(t.store.getSnapshot()).toMatchObject({ status: SessionStatus.EXPIRED, hasPendingInvite: true });
    await t.store.signInWithIdToken('id-token');
    expect(t.status()).toBe(SessionStatus.INVITE_PENDING);
  });

  it('dismissing the invite continues to the app; logout forgets it', async () => {
    const t = setup();
    await t.start('/accept-invite?token=inv-1');
    t.api.on('POST /auth/login', ok(authenticatedLogin));
    await t.store.signInWithIdToken('id-token');
    t.store.dismissInvite();
    expect(t.status()).toBe(SessionStatus.AUTHENTICATED);
    await t.store.logout();
    expect(t.store.getSnapshot().hasPendingInvite).toBe(false);
  });
});

describe('jwtExpiry', () => {
  it('reads exp from a base64url payload, and returns null for anything else', () => {
    expect(jwtExpiry(fakeJwt({ exp: 1_800_000_000 }))).toBe('2027-01-15T08:00:00.000Z');
    expect(jwtExpiry('not-a-jwt')).toBeNull();
    expect(jwtExpiry(fakeJwt({ sub: 'no-exp' }))).toBeNull();
  });
});

describe('session store: IAM access-token sign-in (TASK-059, switch ON)', () => {
  const accessToken = fakeJwt({ sub: 'iam-user-1', aud: ['store-api', 'admin-web'], exp: Date.parse(IN_15_MIN) / 1000 });
  const iamSource = (extra = {}) => ({
    kind: 'redirect',
    flow: 'iam-access-token',
    isCallback: (url) => url.pathname === '/auth/callback',
    beginSignIn: vi.fn(async () => {}),
    completeSignIn: vi.fn(async () => ({ accessToken, idTokenHint: 'iam-id-token', expiresAt: IN_15_MIN, state: { returnTo: '/warehouse' }, ...extra })),
    signOut: vi.fn(async () => {}),
  });

  it('uses the IAM access token as the bearer, without calling POST /auth/login', async () => {
    const t = setup({ source: iamSource() });
    await t.start('/auth/callback?code=abc&state=xyz');

    expect(t.api.calls).toEqual([]);
    expect(t.replaceUrl).toHaveBeenCalledWith('/warehouse');
    expect(t.store.getSnapshot()).toMatchObject({ status: SessionStatus.AUTHENTICATED, authIdentityId: 'iam-user-1', expiresAt: '2026-11-17T10:15:00.000Z' });
    expect(t.store.getAccessToken()).toBe(accessToken);
    expect(t.timers.set).toHaveBeenLastCalledWith(expect.any(Function), 15 * 60 * 1000);
    expect(JSON.stringify(t.store.getSnapshot())).not.toContain(accessToken);
  });

  it('falls back to the token exp claim when the source gives no expiry', async () => {
    const t = setup({ source: iamSource({ expiresAt: null }) });
    await t.start('/auth/callback?code=abc');
    expect(t.store.getSnapshot().expiresAt).toBe('2026-11-17T10:15:00.000Z');
  });

  it('signs out locally and clears the token', async () => {
    const t = setup({ source: iamSource() });
    await t.start('/auth/callback?code=abc');
    await t.store.logout();
    expect(t.status()).toBe(SessionStatus.LOGGED_OUT);
    expect(t.store.getAccessToken()).toBeNull();
  });

  it('hands the access token and the ID token hint to the source on sign-out, after the local sign-out', async () => {
    const source = iamSource();
    const t = setup({ source });
    await t.start('/auth/callback?code=abc');
    let statusAtSignOut;
    source.signOut.mockImplementationOnce(async () => { statusAtSignOut = t.status(); });
    await t.store.logout();
    expect(source.signOut).toHaveBeenCalledWith({ accessToken, idTokenHint: 'iam-id-token' });
    expect(statusAtSignOut).toBe(SessionStatus.LOGGED_OUT);
    expect(JSON.stringify(t.store.getSnapshot())).not.toContain('iam-id-token');
  });

  it('signs out locally even when the source throws (revoke or redirect failure)', async () => {
    const source = iamSource();
    source.signOut.mockRejectedValueOnce(new Error('IAM unreachable'));
    const t = setup({ source });
    await t.start('/auth/callback?code=abc');
    await t.store.logout();
    expect(t.status()).toBe(SessionStatus.LOGGED_OUT);
    expect(t.store.getAccessToken()).toBeNull();
  });

  it('switch OFF (ID-token flow): the source gets no tokens, sign-out stays local', async () => {
    const t = setup();
    t.api.on('POST /auth/login', ok(authenticatedLogin));
    await t.store.signInWithIdToken('id-token');
    await t.store.logout();
    expect(t.idTokenSource.signOut).toHaveBeenCalledWith(undefined);
  });
});
