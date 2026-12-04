// Route access and navigation through the real router, guards and session (TASK-005).
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { dashboard, fail, meResponse, ok, pasteIdToken, renderApp, sessionLogin, signOut } from './testing/render-app.jsx';

afterEach(cleanup);

const heading = (name) => screen.findByRole('heading', { name });
const at = (router) => `${router.state.location.pathname}${router.state.location.search}`;

describe('direct navigation', () => {
  it('a deep link while signed out goes to sign-in, then returns to the same page and query', async () => {
    const { backend, router } = renderApp({ path: '/orders?status=open' });
    expect(await heading('Sign in')).toBeTruthy();
    expect(at(router)).toBe('/login');

    backend.on('POST /auth/login', sessionLogin());
    await pasteIdToken();
    expect(await heading('Orders')).toBeTruthy();
    expect(at(router)).toBe('/orders?status=open');
  });

  it('the return location survives the MFA step', async () => {
    const { backend, router } = renderApp({ path: '/customers' });
    backend.on('POST /auth/login', ok({ state: 'MFA_PENDING', authIdentityId: 'i1', challengeToken: 'ch' }));
    await pasteIdToken();
    expect(await heading('Two-step verification')).toBeTruthy();
    expect(at(router)).toBe('/login/mfa');

    backend.on('POST /auth/mfa', ok({ authIdentityId: 'i1', accessToken: 's1', expiresAt: new Date(Date.now() + 9e5).toISOString() }));
    fireEvent.change(screen.getByLabelText('Authentication code'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify' }));
    expect(await heading('Customers')).toBeTruthy();
    expect(at(router)).toBe('/customers');
  });

  it('auth steps cannot be opened out of order, and /login redirects a signed-in user home', async () => {
    const { backend, router } = renderApp({ path: '/login/mfa' });
    expect(await heading('Sign in')).toBeTruthy(); // anonymous at /login/mfa -> /login
    expect(at(router)).toBe('/login');

    backend.on('POST /auth/login', sessionLogin());
    await pasteIdToken();
    expect(await dashboard()).toBeTruthy();
    await act(() => router.navigate('/login'));
    expect(await dashboard()).toBeTruthy();
    expect(at(router)).toBe('/');
  });

  it('an unknown path inside the app shows "not found" in the shell', async () => {
    const { backend } = renderApp({ path: '/no/such/page' });
    backend.on('POST /auth/login', sessionLogin());
    await pasteIdToken();
    expect(await heading('Page not found')).toBeTruthy();
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeTruthy();
  });
});

describe('expired and logged-out sessions', () => {
  it('an expired session returns to sign-in with a notice, and back to the same page afterwards', async () => {
    const { backend, router, services } = renderApp({ path: '/pricing/campaigns' });
    backend.on('POST /auth/login', sessionLogin('s1'));
    await pasteIdToken();
    expect(await heading('Campaigns')).toBeTruthy();

    act(() => services.session.handleUnauthorized(new Error('401'), { accessToken: 's1' }));
    expect(await screen.findByText('Your session expired. Sign in again to continue.')).toBeTruthy();
    expect(at(router)).toBe('/login');

    backend.on('POST /auth/login', sessionLogin('s2'));
    await pasteIdToken();
    expect(await heading('Campaigns')).toBeTruthy();
  });

  it('after signing out, the next sign-in starts at the dashboard, not the previous page', async () => {
    const { backend } = renderApp({ path: '/payments/refunds' });
    backend.on('POST /auth/login', sessionLogin());
    await pasteIdToken();
    expect(await heading('Refunds')).toBeTruthy();
    signOut();
    expect(await screen.findByText('You signed out.')).toBeTruthy();

    backend.on('POST /auth/login', sessionLogin('s2'));
    await pasteIdToken();
    expect(await dashboard()).toBeTruthy();
  });
});

describe('invite-pending', () => {
  it('restricts every route to the invite step until it is accepted or dismissed', async () => {
    const { backend, router } = renderApp({ path: '/accept-invite?token=inv-1' });
    expect(at(router)).toBe('/login'); // token taken from the URL; not signed in yet
    backend.on('POST /auth/login', sessionLogin());
    await pasteIdToken();
    expect(await heading('Accept invitation')).toBeTruthy();

    await act(() => router.navigate('/orders'));
    expect(await heading('Accept invitation')).toBeTruthy();
    expect(at(router)).toBe('/accept-invite');

    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(await dashboard()).toBeTruthy();
  });
});

describe('navigation and availability', () => {
  async function signedIn(path = '/') {
    const view = renderApp({ path });
    view.backend.on('POST /auth/login', sessionLogin());
    await pasteIdToken();
    return view;
  }

  it('the main navigation lists available routes and hides unavailable ones', async () => {
    await signedIn();
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('link', { name: 'Orders' })).toBeTruthy();
    expect(within(nav).getByRole('link', { name: 'Fulfillments' })).toBeTruthy(); // backend E09-T06 (TASK-011)
    expect(within(nav).getByRole('link', { name: 'Fulfillment providers' })).toBeTruthy(); // backend E09-T11 (TASK-011)
    expect(within(nav).getByRole('link', { name: 'Stock levels' })).toBeTruthy(); // inventory.read in s1 (TASK-007)
    expect(within(nav).getByRole('link', { name: 'API keys' })).toBeTruthy(); // TASK-043: backend E02-T19
    expect(within(nav).getByRole('link', { name: 'Warehouse stock' })).toBeTruthy(); // TASK-056: any of inventory.read, fulfillment.warehouse, fulfillment.self_delivery
    expect(within(nav).getByRole('link', { name: 'Dashboard' }).getAttribute('aria-current')).toBe('page');
  });

  it('routes the caller has no permission for are left out of the navigation and denied in place (TASK-020)', async () => {
    const view = renderApp({ path: '/', me: meResponse({ stores: [{ storeId: 's1', permissions: ['customer.groups.manage'] }] }) });
    view.backend.on('POST /auth/login', sessionLogin());
    await pasteIdToken();
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    expect(await within(nav).findByRole('link', { name: 'Customer groups' })).toBeTruthy();
    expect(within(nav).queryByRole('link', { name: 'Fulfillments' })).toBeNull();
    expect(within(nav).queryByRole('link', { name: 'Warehouse stock' })).toBeNull(); // none of the three Warehouse codes (TASK-056)
    expect(within(nav).queryByRole('link', { name: 'Reviews' })).toBeNull();
    expect(within(nav).queryByRole('link', { name: 'Orders' })).toBeNull(); // needs order.read (TASK-011)
    expect(within(nav).queryByRole('link', { name: 'Customers' })).toBeNull(); // needs customer.read (TASK-010)
    expect(within(nav).getByRole('link', { name: 'Dashboard' })).toBeTruthy(); // session-only rule

    await act(() => view.router.navigate('/feedback/reviews'));
    expect(await screen.findByRole('heading', { name: "You don't have access to this page" })).toBeTruthy();
    expect(at(view.router)).toBe('/feedback/reviews');
  });

  it('direct navigation to an unavailable route explains why, with the tracking request', async () => {
    await signedIn('/payments/refunds');
    expect(await heading('Refunds')).toBeTruthy(); // shell title from the route table
    expect(screen.getByRole('heading', { name: 'Not available yet' })).toBeTruthy();
    expect(screen.getByText('ADMIN-REQ-2026-11-17-admin-api-inventory §5 (not in backend E07-T12)')).toBeTruthy();
  });

  it('/settings opens the first available settings page inside the settings shell', async () => {
    const { router } = await signedIn('/settings');
    expect(await heading('Store')).toBeTruthy();
    expect(at(router)).toBe('/settings/store');
    const settingsNav = screen.getByRole('navigation', { name: 'Settings' });
    // Stall profile is listed only in a market stall (TASK-026); this store is standard.
    expect(within(settingsNav).getAllByRole('link').map((a) => a.textContent)).toEqual(['Store', 'Regions', 'Sales channels', 'Team', 'Customer fields', 'API keys']);
  });

  it('a backend 403 is never treated as a sign-in problem', async () => {
    const { backend, services } = await signedIn();
    await dashboard();
    backend.on('GET /orders', fail(403, 'VALIDATION_ERROR', 'Access is denied'));
    await expect(services.httpClient.get('/orders')).rejects.toMatchObject({ kind: 'forbidden' });
    expect(services.session.getSnapshot().status).toBe('authenticated');
  });
});

describe('route-level errors', () => {
  it('a page that throws shows the route error state, not a blank screen', async () => {
    function Broken() {
      throw new Error('boom');
    }
    const { backend } = renderApp({ probe: <Broken /> });
    backend.on('POST /auth/login', sessionLogin());
    await pasteIdToken();
    expect((await screen.findByRole('alert')).textContent).toMatch(/Something went wrong/);
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeTruthy(); // the shell survives the page error
  });
});
