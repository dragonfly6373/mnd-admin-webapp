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
/** An error envelope; `reason` is the stable refusal code some routes add to `errors[0]`. */
export const fail = (status, code, message, reason) => json(status, null, [reason ? { code, message, reason } : { code, message }]);
/** A list answer with the pagination `meta` the backend sends. */
export const paged = (rows, total = rows.length, page = 0, limit = 20) =>
  new Response(JSON.stringify({ data: rows, meta: { total, page, limit, cursor: null }, errors: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
export const LATER = new Date(Date.now() + 15 * 60 * 1000).toISOString();

/** Every store permission code the backend knows (`StorePermission` at mnd-store-api d03e7fa). */
export const ALL_STORE_PERMISSIONS = Object.freeze([
  'store.roles.manage', 'store.roles.grant', 'customer.groups.manage', 'fulfillment.warehouse',
  'fulfillment.self_delivery', 'fulfillment.risk_clearance', 'feedback.moderate', 'feedback.surveys.manage',
  'feedback.ideas.manage', 'payment.manage', 'payment.read', 'store.settings.manage', 'order.read',
  'customer.contact.read', 'store.sales_channels.manage', 'catalog.read', 'catalog.manage', 'inventory.read',
  'inventory.manage', 'customer.read', 'booking.read', 'booking.manage', 'localmarket.read', 'localmarket.manage',
  'pricing.manage', 'promotion.manage', 'order.manage', 'store.api_keys.manage',
]);

/** GET /iam/me body (backend E02-T17). By default: one store, `s1`, with every store permission. */
export const meResponse = ({ stores = [{ storeId: 's1', permissions: ALL_STORE_PERMISSIONS }], platformPermissions = [], mfaEnabled = false } = {}) => ({
  authIdentityId: 'i1',
  userId: 'u1',
  email: 'staff@example.test',
  phoneVerified: true,
  mfaEnabled,
  platformPermissions,
  stores,
});

/** GET /stores/{id} body (backend E03-T10; `kind` E03-T15: 'standard' or 'market_stall'). */
export const storeSummary = (storeId, { name = `Store ${storeId.toUpperCase()}`, kind = 'standard' } = {}) => ({ storeId, name, defaultCurrencyCode: 'VND', kind });

/**
 * A fake backend. `on(key, …responses)` queues one-shot responses for "METHOD /path"; `fallback(key, response)`
 * answers every call that has nothing queued (for background reads such as /iam/me). Anything else throws.
 */
export function stubBackend() {
  const routes = new Map();
  const fallbacks = new Map();
  const calls = [];
  const asFactory = (r) => (typeof r === 'function' ? r : () => r.clone());
  const fetchImpl = vi.fn(async (url, init) => {
    const key = `${init.method} ${url.replace(/^\/api/, '').split('?')[0]}`;
    calls.push({ key, url, headers: init.headers, body: init.body && (init.body instanceof FormData ? init.body : JSON.parse(init.body)) });
    const next = routes.get(key)?.shift() ?? fallbacks.get(key);
    if (!next) throw new Error(`unexpected ${key}`);
    return next();
  });
  return {
    fetchImpl,
    calls,
    on: (key, ...responses) => routes.set(key, [...(routes.get(key) ?? []), ...responses.map((r) => (typeof r === 'function' ? r : () => r))]),
    fallback: (key, response) => fallbacks.set(key, asFactory(response)),
    /** The latest call to "METHOD /path" (background reads make `calls.at(-1)` unreliable). */
    last: (key) => calls.findLast((c) => c.key === key),
  };
}

const manualSource = { kind: 'manual', isCallback: () => false, signOut: vi.fn(async () => {}) };

/**
 * Renders the real app (providers, router, guards) at `path`. `probe` mounts a test component on a protected
 * route at /__probe, inside the operational shell, as a feature page would be. `me` is the GET /iam/me answer
 * (null for none: the test queues its own). `storeKinds` maps a store ID to its summary `kind` (default 'standard').
 */
export function renderApp({ probe, deviceTokens, path = probe ? '/__probe' : '/', me = meResponse(), storeKinds = {} } = {}) {
  const backend = stubBackend();
  // Background reads every signed-in screen makes; a test can still queue its own answers with `on`.
  if (me) {
    backend.fallback('GET /iam/me', ok(me));
    for (const { storeId } of me.stores) backend.fallback(`GET /stores/${storeId}`, ok(storeSummary(storeId, { kind: storeKinds[storeId] })));
  }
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

