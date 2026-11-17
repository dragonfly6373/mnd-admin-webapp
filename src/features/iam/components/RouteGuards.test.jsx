// RequireAccess with KNOWN grants: the path that switches on once GET /iam/me exists (decision D1).
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClientProvider } from '@common/api/ApiClientProvider.jsx';
import { createHttpClient } from '@common/api/http-client.js';
import { createQueryClient } from '@common/query/query-client.js';
import { Access } from '../utils/access.js';
import { createMemoryDeviceTokenStore } from '../utils/device-token-store.js';
import { createSessionStore } from '../utils/session-store.js';
import { SessionProvider } from './SessionProvider.jsx';
import { RequireAccess, RequireSession } from './RouteGuards.jsx';

const grants = vi.hoisted(() => ({ current: null }));
vi.mock('../api/permissions-source.js', async (original) => ({
  ...(await original()),
  loadGrants: async () => grants.current,
}));
const { toGrants } = await import('../api/permissions-source.js');

afterEach(cleanup);

async function renderAt(path, me) {
  grants.current = toGrants(me);
  const fetchImpl = async () =>
    new Response(JSON.stringify({ data: { state: 'AUTHENTICATED', authIdentityId: 'i1', sessionToken: 's1', phoneVerificationRequired: false }, errors: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  let client;
  const store = createSessionStore({
    getClient: () => client,
    idTokenSource: { kind: 'manual', isCallback: () => false, signOut: async () => {} },
    deviceTokens: createMemoryDeviceTokenStore(),
  });
  client = createHttpClient({ baseUrl: '/api', getAccessToken: store.getAccessToken, fetchImpl });
  await store.signInWithIdToken('id-token');

  const page = (rule, text) => <RequireAccess rule={rule}><p>{text}</p></RequireAccess>;
  const router = createMemoryRouter(
    [{
      element: <RequireSession />,
      children: [
        { path: '/fulfillments', element: page(Access.store('fulfillment.warehouse'), 'fulfillment page') },
        { path: '/customers/groups', element: page(Access.store('customer.groups.manage'), 'groups page') },
        { path: '/platform', element: page(Access.platform('platform.roles.manage'), 'platform page') },
      ],
    }],
    { initialEntries: [path] },
  );
  render(
    <ApiClientProvider client={client}>
      <QueryClientProvider client={createQueryClient()}>
        <SessionProvider store={store}>
          <RouterProvider router={router} />
        </SessionProvider>
      </QueryClientProvider>
    </ApiClientProvider>,
  );
  return router;
}

const me = { platformPermissions: [], stores: [{ storeId: 's1', permissions: ['customer.groups.manage'] }] };

describe('RequireAccess with known grants', () => {
  it('renders the page when some store grants the permission', async () => {
    await renderAt('/customers/groups', me);
    expect(await screen.findByText('groups page')).toBeTruthy();
  });

  it('renders access denied in place (URL kept) when no store grants it', async () => {
    const router = await renderAt('/fulfillments', me);
    expect(await screen.findByRole('heading', { name: "You don't have access to this page" })).toBeTruthy();
    expect(screen.queryByText('fulfillment page')).toBeNull();
    expect(router.state.location.pathname).toBe('/fulfillments');
  });

  it('platform rules ignore store permissions', async () => {
    await renderAt('/platform', { platformPermissions: [], stores: [{ storeId: 's1', permissions: ['platform.roles.manage'] }] });
    expect(await screen.findByRole('heading', { name: "You don't have access to this page" })).toBeTruthy();
  });
});
