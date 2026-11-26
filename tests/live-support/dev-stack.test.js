// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  BACKEND_URL,
  MAILPIT_URL,
  OIDC_CLIENT_ID,
  OIDC_ISSUER,
  PASSWORD_ENV,
  TOKEN_ENDPOINT,
  USERS,
  checkDevStack,
  idTokenFor,
} from '../../e2e/live/support/dev-stack.js';

const DISCOVERY = `${OIDC_ISSUER}/.well-known/openid-configuration`;
const READINESS = `${BACKEND_URL}/health/readiness`;
const INBOX = `${MAILPIT_URL}/api/v1/messages`;
const LOGIN = `${BACKEND_URL}/auth/login`;
const ID_TOKEN = 'header.payload.signature';
const PASSWORD = 'not-a-real-password';

// Answers each probed URL from `answers` (a status, or 'down' for no answer) and records the calls in order.
function stack(answers, { issuer = OIDC_ISSUER, idToken = ID_TOKEN } = {}) {
  const calls = [];
  const requests = [];
  const fetchImpl = async (url, init = {}) => {
    calls.push(url);
    requests.push({ url, init });
    const status = answers[url] ?? 'down';
    if (status === 'down') throw new TypeError('fetch failed');
    const body = url === DISCOVERY ? { issuer } : url === TOKEN_ENDPOINT && status === 200 ? { id_token: idToken } : {};
    return new Response(JSON.stringify(body), { status });
  };
  return { fetchImpl, calls, requests };
}

const ALL_UP = { [DISCOVERY]: 200, [READINESS]: 200, [INBOX]: 200, [TOKEN_ENDPOINT]: 200, [LOGIN]: 401 };
const ENV = { [PASSWORD_ENV]: PASSWORD };

describe('checkDevStack', () => {
  it('stops at Keycloak first and names the command that starts the stack', async () => {
    const { fetchImpl, calls } = stack({});
    await expect(checkDevStack({ fetchImpl, env: {} })).rejects.toThrow(/local Keycloak realm.*no answer.*\.\/run\.sh dev-stack/);
    expect(calls).toEqual([DISCOVERY]);
  });

  it('stops when the realm names another issuer', async () => {
    const { fetchImpl, calls } = stack(ALL_UP, { issuer: 'http://keycloak:8080/realms/mnd-store' });
    await expect(checkDevStack({ fetchImpl, env: {} })).rejects.toThrow(/does not name .* as its issuer/);
    expect(calls).toEqual([DISCOVERY]);
  });

  it('stops at the backend, then at Mailpit, in that order', async () => {
    let probe = stack({ [DISCOVERY]: 200, [READINESS]: 503 });
    await expect(checkDevStack({ fetchImpl: probe.fetchImpl, env: {} })).rejects.toThrow(/backend on the host.*HTTP 503/);
    expect(probe.calls).toEqual([DISCOVERY, READINESS]);

    probe = stack({ [DISCOVERY]: 200, [READINESS]: 200 });
    await expect(checkDevStack({ fetchImpl: probe.fetchImpl, env: {} })).rejects.toThrow(/Mailpit.*no answer/);
    expect(probe.calls).toEqual([DISCOVERY, READINESS, INBOX]);
  });

  it('says only whether the password is set, and passes once everything is up', async () => {
    const { fetchImpl } = stack(ALL_UP);
    await expect(checkDevStack({ fetchImpl, env: {} })).rejects.toThrow(`${PASSWORD_ENV} is not set`);

    await expect(checkDevStack({ fetchImpl, env: ENV })).resolves.toEqual({ seeded: false });
  });

  it('sends the owner\'s realm token to POST /auth/login and reports whether the seed has run', async () => {
    let probe = stack(ALL_UP);
    await expect(checkDevStack({ fetchImpl: probe.fetchImpl, env: ENV })).resolves.toEqual({ seeded: false });
    expect(probe.calls).toEqual([DISCOVERY, READINESS, INBOX, TOKEN_ENDPOINT, LOGIN]);
    const login = probe.requests.at(-1).init;
    expect(login.method).toBe('POST');
    expect(JSON.parse(login.body)).toEqual({ idToken: ID_TOKEN });

    probe = stack({ ...ALL_UP, [LOGIN]: 200 });
    await expect(checkDevStack({ fetchImpl: probe.fetchImpl, env: ENV })).resolves.toEqual({ seeded: true });
  });

  it('names an unconfigured issuer (503) and any other login answer', async () => {
    let probe = stack({ ...ALL_UP, [LOGIN]: 503 });
    await expect(checkDevStack({ fetchImpl: probe.fetchImpl, env: ENV })).rejects.toThrow(/HTTP 503: the backend has no OIDC issuer configured/);

    probe = stack({ ...ALL_UP, [LOGIN]: 'down' });
    await expect(checkDevStack({ fetchImpl: probe.fetchImpl, env: ENV })).rejects.toThrow(/auth\/login .*no answer/);
  });

  it('never puts the password in a message', async () => {
    const { fetchImpl } = stack({ [DISCOVERY]: 200 });
    const error = await checkDevStack({ fetchImpl, env: ENV }).catch((e) => e);
    expect(error.message).not.toContain(PASSWORD);
  });
});

describe('idTokenFor', () => {
  it('asks Keycloak for a direct grant on the public client and returns the ID token', async () => {
    const { fetchImpl, requests } = stack({ [TOKEN_ENDPOINT]: 200 });
    await expect(idTokenFor(USERS.owner, { fetchImpl, env: ENV })).resolves.toBe(ID_TOKEN);
    const { url, init } = requests[0];
    expect(url).toBe(TOKEN_ENDPOINT);
    expect(init.method).toBe('POST');
    expect(Object.fromEntries(init.body)).toEqual({
      grant_type: 'password',
      client_id: OIDC_CLIENT_ID,
      username: 'dev-owner',
      password: PASSWORD,
      scope: 'openid',
    });
  });

  it('explains a refused password and a missing token without the password or the body', async () => {
    let probe = stack({ [TOKEN_ENDPOINT]: 401 });
    let error = await idTokenFor(USERS.invitee, { fetchImpl: probe.fetchImpl, env: ENV }).catch((e) => e);
    expect(error.message).toMatch(/refused the password for dev-invitee/);
    expect(error.message).not.toContain(PASSWORD);

    probe = stack({ [TOKEN_ENDPOINT]: 400 });
    error = await idTokenFor(USERS.invitee, { fetchImpl: probe.fetchImpl, env: ENV }).catch((e) => e);
    expect(error.message).toMatch(/HTTP 400 without an ID token for dev-invitee/);
    expect(error.message).not.toContain(PASSWORD);

    await expect(idTokenFor(USERS.owner, { fetchImpl: probe.fetchImpl, env: {} })).rejects.toThrow(`${PASSWORD_ENV} is not set`);
  });

  it('lists the four realm users with their fixed Keycloak IDs', () => {
    expect(Object.values(USERS).map((u) => u.username)).toEqual(['dev-owner', 'dev-manager', 'dev-platform-admin', 'dev-invitee']);
    expect(Object.values(USERS).map((u) => u.sub.at(-1))).toEqual(['1', '2', '3', '4']);
  });
});
