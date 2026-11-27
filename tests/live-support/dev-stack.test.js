// @vitest-environment node
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ADMIN_TOTP_FILE_ENV,
  BACKEND_URL,
  MAILPIT_URL,
  OIDC_CLIENT_ID,
  OIDC_ISSUER,
  PASSWORD_ENV,
  TOKEN_ENDPOINT,
  USERS,
  adminTotpSecret,
  checkDevStack,
  idTokenFor,
  mailpitCode,
  otpAddress,
  phoneCodeWait,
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
// A throwaway TOTP secret file (the RFC 6238 test key, base32), as step 6 reads it.
const TOTP_DIR = mkdtempSync(join(tmpdir(), 'live-totp-'));
const TOTP_FILE = join(TOTP_DIR, 'admin.totp');
writeFileSync(TOTP_FILE, 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ\n');
const SEEDED_ENV = { ...ENV, [ADMIN_TOTP_FILE_ENV]: TOTP_FILE };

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
    await expect(checkDevStack({ fetchImpl: probe.fetchImpl, env: SEEDED_ENV })).resolves.toEqual({ seeded: true });
  });

  it('once seeded, stops when the platform admin\'s TOTP secret is missing or not base32, naming only the file', async () => {
    const missing = join(TOTP_DIR, 'nothing-here.totp');
    let probe = stack({ ...ALL_UP, [LOGIN]: 200 });
    await expect(checkDevStack({ fetchImpl: probe.fetchImpl, env: { ...ENV, [ADMIN_TOTP_FILE_ENV]: missing } })).rejects.toThrow(`not readable at ${missing}`);

    const bad = join(TOTP_DIR, 'bad.totp');
    writeFileSync(bad, 'not-base32-secret-1890');
    probe = stack({ ...ALL_UP, [LOGIN]: 200 });
    const error = await checkDevStack({ fetchImpl: probe.fetchImpl, env: { ...ENV, [ADMIN_TOTP_FILE_ENV]: bad } }).catch((e) => e);
    expect(error.message).toBe(`${bad} does not hold a base32 TOTP secret.`);
    expect(adminTotpSecret(SEEDED_ENV)).toBe('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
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

describe('mailpitCode', () => {
  const user = USERS.manager;
  const mailpit = (pages) => {
    const urls = [];
    let searches = 0;
    const fetchImpl = async (url) => {
      urls.push(url);
      if (url.includes('/api/v1/search')) {
        const messages = pages[Math.min(searches++, pages.length - 1)];
        return new Response(JSON.stringify({ messages }), { status: 200 });
      }
      return new Response(JSON.stringify({ Text: 'Your NEW_DEVICE_LOGIN code is 482913.\r\nIt expires in 5 minutes.' }), { status: 200 });
    };
    return { fetchImpl, urls };
  };

  it('searches for the challenge\'s message to the phone\'s sink address and reads the code from its body', async () => {
    const { fetchImpl, urls } = mailpit([[], [{ ID: 'm 1' }]]);
    await expect(mailpitCode(user, 'ch-7', { fetchImpl, intervalMs: 1 })).resolves.toBe('482913');
    expect(otpAddress(user)).toBe('84900000002@otp.localhost');
    const search = new URL(urls[0]);
    expect(`${search.origin}${search.pathname}`).toBe(`${MAILPIT_URL}/api/v1/search`);
    expect(search.searchParams.get('query')).toBe('to:84900000002@otp.localhost subject:"challenge ch-7"');
    expect(urls.at(-1)).toBe(`${MAILPIT_URL}/api/v1/message/m%201`);
  });

  it('times out naming the address and the challenge, never a code', async () => {
    const { fetchImpl } = mailpit([[]]);
    await expect(mailpitCode(user, 'ch-8', { fetchImpl, timeoutMs: 5, intervalMs: 1 })).rejects.toThrow(/No Mailpit message to 84900000002@otp\.localhost for challenge ch-8/);
  });
});

describe('phoneCodeWait', () => {
  const user = USERS.owner;
  const NOW = Date.parse('2026-11-27T16:00:00Z');
  const ago = (ms) => new Date(NOW - ms).toISOString();
  const sent = (msAgo, purpose = 'STEP_UP') => ({ Created: ago(msAgo), Subject: `[dev OTP] ${purpose} challenge c-${msAgo}` });
  const inbox = (messages, { status = 200 } = {}) => {
    const urls = [];
    const fetchImpl = async (url) => {
      urls.push(url);
      return new Response(JSON.stringify({ messages }), { status });
    };
    return { fetchImpl, urls };
  };
  const MIN = 60_000;

  it('is 0 with nothing sent recently, and asks Mailpit for the phone\'s sink address only', async () => {
    const { fetchImpl, urls } = inbox([sent(25 * 60 * MIN)]);
    await expect(phoneCodeWait(user, 'STEP_UP', { fetchImpl, now: NOW })).resolves.toBe(0);
    const search = new URL(urls[0]);
    expect(`${search.origin}${search.pathname}`).toBe(`${MAILPIT_URL}/api/v1/search`);
    expect(search.searchParams.get('query')).toBe('to:84900000001@otp.localhost');
  });

  it('waits out the 60-second cooldown of the same purpose only', async () => {
    await expect(phoneCodeWait(user, 'STEP_UP', { fetchImpl: inbox([sent(20_000)]).fetchImpl, now: NOW })).resolves.toBe(42_000);
    await expect(phoneCodeWait(user, 'STEP_UP', { fetchImpl: inbox([sent(20_000, 'NEW_DEVICE_LOGIN')]).fetchImpl, now: NOW })).resolves.toBe(0);
  });

  it('waits until the older of two codes in 5 minutes leaves the window', async () => {
    const { fetchImpl } = inbox([sent(2 * MIN), sent(4 * MIN, 'NEW_DEVICE_LOGIN')]);
    await expect(phoneCodeWait(user, 'STEP_UP', { fetchImpl, now: NOW })).resolves.toBe(MIN + 2_000);
  });

  it('refuses at once when the 24-hour budget is spent, naming when it frees and no code', async () => {
    const { fetchImpl } = inbox([1, 2, 3, 4, 5].map((h) => sent(h * 60 * MIN)));
    await expect(phoneCodeWait(user, 'STEP_UP', { fetchImpl, now: NOW })).rejects.toThrow(
      '84900000001@otp.localhost has had 5 codes in 24 hours (limit 5); the next one frees at 2026-11-28T11:00:00.000Z.',
    );
  });

  it('refuses when Mailpit does not answer, instead of guessing', async () => {
    const { fetchImpl } = inbox([], { status: 500 });
    await expect(phoneCodeWait(user, 'STEP_UP', { fetchImpl, now: NOW })).rejects.toThrow(/budget is unknown/);
  });
});
