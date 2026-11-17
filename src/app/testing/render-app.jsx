// Test helpers: the real app (providers, router, guards) over a stubbed backend and the dev ID-token source.
import { fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { vi } from 'vitest';
import App from '../App.jsx';
import { bootstrapApp } from '../bootstrap.js';
import { AppProviders, createAppServices } from '../providers/AppProviders.jsx';
import { buildRoutes } from '../routes/router.jsx';

export const json = (status, data, errors = []) =>
  new Response(JSON.stringify({ data, meta: null, errors }), { status, headers: { 'Content-Type': 'application/json' } });
export const ok = (data) => json(200, data);
export const fail = (status, code, message) => json(status, null, [{ code, message }]);
export const LATER = new Date(Date.now() + 15 * 60 * 1000).toISOString();

export function stubBackend() {
  const routes = new Map();
  const calls = [];
  const fetchImpl = vi.fn(async (url, init) => {
    const key = `${init.method} ${url.replace(/^\/api/, '').split('?')[0]}`;
    calls.push({ key, url, headers: init.headers, body: init.body && JSON.parse(init.body) });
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

/**
 * Renders the real app (providers, router, guards) at `path`. `probe` mounts a test component on a protected
 * route at /__probe, inside the operational shell, as a feature page would be.
 */
export function renderApp({ probe, deviceTokens, path = probe ? '/__probe' : '/' } = {}) {
  const backend = stubBackend();
  const services = createAppServices({
    apiConfig: { baseUrl: '/api' },
    idTokenSource: manualSource,
    deviceTokens: deviceTokens ?? { get: () => null, set: vi.fn(), clear: vi.fn() },
    fetchImpl: backend.fetchImpl,
  });
  const extraProtected = probe ? [{ path: '__probe', element: probe }] : [];
  const router = createMemoryRouter(buildRoutes({ extraProtected }), { initialEntries: [path] });
  bootstrapApp({ services, router });
  const view = render(
    <AppProviders services={services}>
      <App router={router} />
    </AppProviders>,
  );
  return { ...view, backend, services, router };
}

export const dashboard = () => screen.findByRole('heading', { name: 'Dashboard' });

export async function pasteIdToken(token = 'id-token') {
  fireEvent.change(await screen.findByLabelText(/^OIDC ID token/), { target: { value: token } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in with token' }));
}

/** Login response for a ready session (trusted device, verified phone). */
export const sessionLogin = (token = 's1') =>
  ok({ state: 'AUTHENTICATED', authIdentityId: 'i1', sessionToken: token, sessionExpiresAt: LATER, phoneVerificationRequired: false });

/** Signs out through the header's Account menu. */
export function signOut() {
  fireEvent.click(screen.getByRole('button', { name: 'Account' }));
  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
}

