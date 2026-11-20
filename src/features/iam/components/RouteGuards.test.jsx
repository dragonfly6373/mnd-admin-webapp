// RequireAccess against GET /iam/me (TASK-020): known grants decide; loading waits; a failed /iam/me lets the
// backend decide (TASK-005 D1).
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { ApiClientProvider } from '@common/api/ApiClientProvider.jsx';
import { createHttpClient } from '@common/api/http-client.js';
import { createQueryClient } from '@common/query/query-client.js';
import { Access } from '../utils/access.js';
import { createMemoryDeviceTokenStore } from '../utils/device-token-store.js';
import { createSessionStore } from '../utils/session-store.js';
import { SessionProvider } from './SessionProvider.jsx';
import { RequireAccess, RequireSession } from './RouteGuards.jsx';

afterEach(cleanup);

const reply = (status, data, errors = []) =>
  new Response(JSON.stringify({ data, meta: null, errors }), { status, headers: { 'Content-Type': 'application/json' } });

/** `me`: a /iam/me body, a Response, or a Promise of one (to hold it pending). */
async function renderAt(path, me) {
  const fetchImpl = async (url) => {
    if (url.endsWith('/iam/me')) return me instanceof Response || me instanceof Promise ? me : reply(200, me);
    return reply(200, { state: 'AUTHENTICATED', authIdentityId: 'i1', sessionToken: 's1', phoneVerificationRequired: false });
  };
  let client;
  const store = createSessionStore({
    getClient: () => client,
    idTokenSource: { kind: 'manual', isCallback: () => false, signOut: async () => {} },
    deviceTokens: createMemoryDeviceTokenStore(),
  });
  client = createHttpClient({ baseUrl: '/api', getAccessToken: store.getAccessToken, fetchImpl });
  await store.signInWithIdToken('id-token');
  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({ queries: { retry: false } });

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
      <QueryClientProvider client={queryClient}>
        <SessionProvider store={store}>
          <RouterProvider router={router} />
        </SessionProvider>
      </QueryClientProvider>
    </ApiClientProvider>,
  );
  return router;
}

const me = { platformPermissions: [], stores: [{ storeId: 's1', permissions: ['customer.groups.manage'] }] };

describe('RequireAccess with grants from /iam/me', () => {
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

  it('waits while /iam/me loads, then decides', async () => {
    let release;
    const pending = new Promise((resolve) => { release = () => resolve(reply(200, me)); });
    await renderAt('/fulfillments', pending);
    expect(await screen.findByText('Checking your access…')).toBeTruthy();
    expect(screen.queryByText('fulfillment page')).toBeNull();
    release();
    expect(await screen.findByRole('heading', { name: "You don't have access to this page" })).toBeTruthy();
  });

  it('a failed /iam/me renders the page and leaves the decision to the backend', async () => {
    await renderAt('/fulfillments', reply(500, null, [{ code: 'INTERNAL_ERROR', message: 'boom' }]));
    expect(await screen.findByText('fulfillment page')).toBeTruthy();
  });
});
