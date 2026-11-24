// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { BACKEND_URL, MAILPIT_URL, OIDC_ISSUER, PASSWORD_ENV, checkDevStack } from '../../e2e/live/support/dev-stack.js';

const DISCOVERY = `${OIDC_ISSUER}/.well-known/openid-configuration`;
const READINESS = `${BACKEND_URL}/health/readiness`;
const INBOX = `${MAILPIT_URL}/api/v1/messages`;
const PASSWORD = 'not-a-real-password';

// Answers each probed URL from `answers` (a status, or 'down' for no answer) and records the order of calls.
function stack(answers, { issuer = OIDC_ISSUER } = {}) {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    const status = answers[url] ?? 'down';
    if (status === 'down') throw new TypeError('fetch failed');
    return new Response(JSON.stringify(url === DISCOVERY ? { issuer } : {}), { status });
  };
  return { fetchImpl, calls };
}

const ALL_UP = { [DISCOVERY]: 200, [READINESS]: 200, [INBOX]: 200 };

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

    await expect(checkDevStack({ fetchImpl, env: { [PASSWORD_ENV]: PASSWORD } })).resolves.toBeUndefined();
  });

  it('never puts the password in a message', async () => {
    const { fetchImpl } = stack({ [DISCOVERY]: 200 });
    const error = await checkDevStack({ fetchImpl, env: { [PASSWORD_ENV]: PASSWORD } }).catch((e) => e);
    expect(error.message).not.toContain(PASSWORD);
  });
});
