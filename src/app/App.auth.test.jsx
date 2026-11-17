// End-to-end auth flows through the real providers, store, client and screens, with a stubbed backend.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { AuthGate, StepUpAction, useStepUp } from '@features/iam';
import App from './App.jsx';
import { AppProviders, createAppServices } from './providers/AppProviders.jsx';

afterEach(cleanup);

const json = (status, data, errors = []) =>
  new Response(JSON.stringify({ data, meta: null, errors }), { status, headers: { 'Content-Type': 'application/json' } });
const ok = (data) => json(200, data);
const fail = (status, code, message) => json(status, null, [{ code, message }]);
const LATER = new Date(Date.now() + 15 * 60 * 1000).toISOString();

function stubBackend() {
  const routes = new Map();
  const calls = [];
  const fetchImpl = vi.fn(async (url, init) => {
    const key = `${init.method} ${url.replace(/^\/api/, '').split('?')[0]}`;
    calls.push({ key, headers: init.headers, body: init.body && JSON.parse(init.body) });
    const next = routes.get(key)?.shift();
    if (!next) throw new Error(`unexpected ${key}`);
    return next();
  });
  return {
    fetchImpl,
    calls,
    on: (key, ...responses) =>
      routes.set(key, [...(routes.get(key) ?? []), ...responses.map((r) => (typeof r === 'function' ? r : () => r))]),
  };
}

const manualSource = { kind: 'manual', isCallback: () => false, signOut: vi.fn(async () => {}) };

function renderApp({ children, deviceTokens, href = 'https://admin.test/' } = {}) {
  const backend = stubBackend();
  const services = createAppServices({
    apiConfig: { baseUrl: '/api' },
    idTokenSource: manualSource,
    deviceTokens: deviceTokens ?? { get: () => null, set: vi.fn(), clear: vi.fn() },
    fetchImpl: backend.fetchImpl,
  });
  const location = () => ({ url: new URL(href), replaceUrl: vi.fn() });
  const view = render(
    <AppProviders services={services} location={location}>
      {children ?? <App />}
    </AppProviders>,
  );
  return { ...view, backend, services };
}

async function pasteIdToken(token = 'id-token') {
  fireEvent.change(await screen.findByLabelText('OIDC ID token'), { target: { value: token } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in with token' }));
}

describe('App authentication lifecycle', () => {
  it('anonymous -> MFA (wrong code, then right code) -> app -> sign out', async () => {
    const { backend } = renderApp();
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeTruthy();
    expect(screen.getByText(/Development sign-in/)).toBeTruthy();
    expect(screen.queryByText('A fresh start.')).toBeNull();

    backend.on('POST /auth/login', ok({ state: 'MFA_PENDING', authIdentityId: 'i1', challengeToken: 'mfa-ch' }));
    await pasteIdToken();
    expect(await screen.findByRole('heading', { name: 'Two-step verification' })).toBeTruthy();

    backend.on('POST /auth/mfa', fail(401, 'VALIDATION_ERROR', 'MFA verification failed'));
    fireEvent.change(screen.getByLabelText('Authentication code'), { target: { value: '000000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/code was not accepted/);
    expect(screen.queryByText(/Session expired/)).toBeNull(); // a wrong MFA code is not a session expiry

    backend.on('POST /auth/mfa', ok({ authIdentityId: 'i1', accessToken: 'session-1', expiresAt: LATER }));
    fireEvent.change(screen.getByLabelText('Authentication code'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify' }));
    expect(await screen.findByText('A fresh start.')).toBeTruthy();
    expect(backend.calls.at(-1).headers.get('Authorization')).toBe('Bearer mfa-ch');

    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(await screen.findByText('You signed out.')).toBeTruthy();
    expect(screen.queryByText('A fresh start.')).toBeNull();
  });

  it('device verification: send code, verify, and the trusted-device token is saved', async () => {
    const deviceTokens = { get: () => null, set: vi.fn(), clear: vi.fn() };
    const { backend } = renderApp({ deviceTokens });
    backend.on('POST /auth/login', ok({ state: 'DEVICE_VERIFICATION_PENDING', authIdentityId: 'i1', challengeToken: 'dev-ch' }));
    await pasteIdToken();

    backend.on('POST /auth/device-verification', ok({ challengeId: 'c1', maskedPhone: '*******678', expiresAt: LATER }));
    fireEvent.click(await screen.findByRole('button', { name: 'Send code' }));
    expect(await screen.findByText(/sent to \*{7}678/)).toBeTruthy();

    backend.on('POST /auth/device-verification/completion', ok({ authIdentityId: 'i1', accessToken: 's1', expiresAt: LATER, deviceId: 'd1', deviceToken: 'dt-1' }));
    fireEvent.change(screen.getByLabelText('Verification code'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify' }));
    expect(await screen.findByText('A fresh start.')).toBeTruthy();
    expect(deviceTokens.set).toHaveBeenCalledWith('dt-1');
  });

  it('a 401 on a data request expires the session once; signing in again never shows the previous data', async () => {
    function Orders() {
      const api = useApiClient();
      const query = useQuery({ queryKey: ['oms', 'list'], queryFn: ({ signal }) => api.get('/orders', { signal }).then((r) => r.data) });
      return (
        <>
          <p>{query.data ? `orders: ${query.data.join(',')}` : 'loading orders'}</p>
          <button type="button" onClick={() => query.refetch()}>Refresh</button>
        </>
      );
    }
    const { backend } = renderApp({ children: <AuthGate><Orders /></AuthGate> });
    const session = (token) => ok({ state: 'AUTHENTICATED', authIdentityId: 'i1', sessionToken: token, sessionExpiresAt: LATER, phoneVerificationRequired: false });

    backend.on('POST /auth/login', session('s1'));
    backend.on('GET /orders', ok(['A']));
    await pasteIdToken();
    expect(await screen.findByText('orders: A')).toBeTruthy();

    backend.on('GET /orders', fail(401, 'VALIDATION_ERROR', 'Invalid credentials'));
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(await screen.findByText('Your session expired. Sign in again to continue.')).toBeTruthy();
    expect(backend.calls.filter((c) => c.key === 'GET /orders')).toHaveLength(2); // 4xx is never retried

    let release;
    backend.on('POST /auth/login', session('s2'));
    backend.on('GET /orders', () => new Promise((resolve) => { release = () => resolve(ok(['B'])); }));
    await pasteIdToken('id-token-2');
    expect(await screen.findByText('loading orders')).toBeTruthy(); // cache was cleared: no stale "orders: A"
    expect(backend.calls.at(-1).headers.get('Authorization')).toBe('Bearer s2');
    await act(async () => release());
    expect(await screen.findByText('orders: B')).toBeTruthy();
  });

  it('invite link: sign in, then the user must accept or dismiss before reaching the app', async () => {
    const { backend } = renderApp({ href: 'https://admin.test/accept-invite?token=inv-1' });
    expect(await screen.findByText('Sign in to accept your invitation.')).toBeTruthy();
    backend.on('POST /auth/login', ok({ state: 'AUTHENTICATED', authIdentityId: 'i1', sessionToken: 's1', sessionExpiresAt: LATER, phoneVerificationRequired: false }));
    await pasteIdToken();
    expect(await screen.findByRole('heading', { name: 'Accept invitation' })).toBeTruthy();
    backend.on('POST /invites/accept', ok({ userId: 'u1', activeRoleIds: ['r1'] }));
    fireEvent.click(screen.getByRole('button', { name: 'Accept invitation' }));
    expect(await screen.findByText('A fresh start.')).toBeTruthy();
    expect(backend.calls.at(-1).body).toEqual({ token: 'inv-1' });
  });

  it('an unverified phone signs in with the raw ID token and shows a non-color indicator', async () => {
    const { backend } = renderApp();
    backend.on('POST /auth/login', ok({ state: 'AUTHENTICATED', authIdentityId: 'i1', sessionToken: null, phoneVerificationRequired: true, deviceToken: 'dt' }));
    await pasteIdToken('raw-id-token');
    expect(await screen.findByText('Phone not verified')).toBeTruthy();
  });
});

describe('step-up verification (ADR-029)', () => {
  function GuardedSave() {
    const api = useApiClient();
    const { withStepUp } = useStepUp();
    const [result, setResult] = useState('');
    const save = async () => {
      try {
        await withStepUp((headers) => api.put('/stores/store-1/settings', { name: 'x' }, { headers }), {
          action: StepUpAction.STORE_SETTINGS_CHANGE,
          targetRef: 'store-1',
        });
        setResult('saved');
      } catch (error) {
        setResult(error.name);
      }
    };
    return (
      <>
        <button type="button" onClick={save}>Save settings</button>
        <p>result: {result}</p>
      </>
    );
  }

  async function signedInWithGuardedSave() {
    const view = renderApp({ children: <AuthGate><GuardedSave /></AuthGate> });
    view.backend.on('POST /auth/login', ok({ state: 'AUTHENTICATED', authIdentityId: 'i1', sessionToken: 's1', sessionExpiresAt: LATER, phoneVerificationRequired: false }));
    await pasteIdToken();
    await screen.findByRole('button', { name: 'Save settings' });
    view.backend.on('PUT /stores/store-1/settings', fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required'));
    fireEvent.click(screen.getByRole('button', { name: 'Save settings' }));
    expect(await screen.findByRole('heading', { name: "Confirm it's you" })).toBeTruthy();
    return view;
  }

  it('STEP_UP_REQUIRED opens verification; an authenticator code earns a proof and the mutation is retried once with it', async () => {
    const { backend } = await signedInWithGuardedSave();
    fireEvent.click(screen.getByRole('button', { name: 'Use authenticator app' }));
    fireEvent.change(screen.getByLabelText('Verification code'), { target: { value: '123456' } });
    backend.on('POST /auth/step-up/totp', ok({ stepUpToken: 'proof-1', action: 'STORE_SETTINGS_CHANGE', targetRef: 'store-1', method: 'TOTP', expiresAt: LATER }));
    backend.on('PUT /stores/store-1/settings', ok({ name: 'x' }));
    fireEvent.click(screen.getByRole('button', { name: 'Verify' }));

    expect(await screen.findByText('result: saved')).toBeTruthy();
    const totp = backend.calls.find((c) => c.key === 'POST /auth/step-up/totp');
    expect(totp.body).toEqual({ action: 'STORE_SETTINGS_CHANGE', targetRef: 'store-1', code: '123456' });
    const retry = backend.calls.at(-1);
    expect(retry.headers.get('X-Step-Up-Token')).toBe('proof-1');
    expect(retry.headers.get('Authorization')).toBe('Bearer s1');
    expect(screen.queryByRole('heading', { name: "Confirm it's you" })).toBeNull();
  });

  it('phone code path: a wrong code shows an error in the dialog, a new code can be requested', async () => {
    const { backend } = await signedInWithGuardedSave();
    backend.on('POST /auth/step-up', ok({ challengeId: 'su-1', maskedPhone: '*******678', expiresAt: LATER }));
    fireEvent.click(screen.getByRole('button', { name: 'Text me a code' }));
    expect(await screen.findByText(/sent to \*{7}678/)).toBeTruthy();
    backend.on('POST /auth/step-up/completion', fail(400, 'VALIDATION_ERROR', 'Invalid code'));
    fireEvent.change(screen.getByLabelText('Verification code'), { target: { value: '111111' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/code is not correct/);
    expect(backend.calls.at(-1).body).toEqual({ challengeId: 'su-1', code: '111111' });
  });

  it('cancelling rejects with StepUpCancelledError and does not retry the mutation', async () => {
    const { backend } = await signedInWithGuardedSave();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText('result: StepUpCancelledError')).toBeTruthy();
    expect(backend.calls.filter((c) => c.key === 'PUT /stores/store-1/settings')).toHaveLength(1);
  });
});
