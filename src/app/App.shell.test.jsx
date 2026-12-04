// Application shells (TASK-006): navigation disclosure, page header, focus, account menu and notifications.
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PageActions, usePageTitle } from '@common/components/layout/PageChrome.jsx';
import { ok, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

afterEach(cleanup);

async function signedIn(options) {
  const view = renderApp(options);
  view.backend.on('POST /auth/login', sessionLogin());
  await pasteIdToken();
  return view;
}

const h1 = () => screen.getByRole('heading', { level: 1 });

describe('responsive navigation', () => {
  it('the menu toggle controls the navigation disclosure and closes it after navigating', async () => {
    const { router } = await signedIn();
    const toggle = await screen.findByRole('button', { name: 'Menu' });
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.getAttribute('aria-controls')).toBe(nav.id);
    expect(nav.className).not.toContain('app-nav--open');

    fireEvent.click(toggle);
    expect(screen.getByRole('button', { name: 'Close menu' }).getAttribute('aria-expanded')).toBe('true');
    expect(nav.className).toContain('app-nav--open');

    fireEvent.click(within(nav).getByRole('link', { name: 'Customers' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Customers' })).toBeTruthy();
    expect(router.state.location.pathname).toBe('/customers');
    expect(nav.className).not.toContain('app-nav--open');
  });

  it('Escape inside the open navigation closes it and returns focus to the toggle', async () => {
    await signedIn();
    fireEvent.click(await screen.findByRole('button', { name: 'Menu' }));
    const nav = screen.getByRole('navigation', { name: 'Main' });
    within(nav).getByRole('link', { name: 'Orders' }).focus();
    fireEvent.keyDown(document.activeElement, { key: 'Escape' });
    const toggle = screen.getByRole('button', { name: 'Menu' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(toggle);
  });

  it('navigation sections are labelled lists', async () => {
    await signedIn();
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('list', { name: 'Catalog' })).toBeTruthy();
    // TASK-046: the Payments section holds the reconciliation worklist; the other payment lists stay unavailable and left out.
    const payments = within(nav).getByRole('list', { name: 'Payments' });
    expect(within(payments).getAllByRole('link').map((a) => a.textContent)).toEqual(['Awaiting reconciliation']);
  });
});

describe('page header', () => {
  it('shows the route title, breadcrumbs with links, and keeps document.title in sync', async () => {
    // An order sub-page with a static title (the order returns placeholder moved to /returns in TASK-038).
    await signedIn({ path: '/orders/o_7/claims' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Claims' })).toBeTruthy();
    const crumbs = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(crumbs).getByRole('link', { name: 'Orders' }).getAttribute('href')).toBe('/orders');
    expect(within(crumbs).getByRole('link', { name: 'Order' }).getAttribute('href')).toBe('/orders/o_7');
    expect(within(crumbs).getByText('Claims').getAttribute('aria-current')).toBe('page');
    expect(document.title).toBe('Claims · MND Admin');
  });

  it('moves focus to the new page heading after in-app navigation, but not on first render', async () => {
    const { router } = await signedIn({ path: '/orders' });
    await screen.findByRole('heading', { level: 1, name: 'Orders' });
    expect(document.activeElement).not.toBe(h1());
    await act(() => router.navigate('/customers'));
    expect(await screen.findByRole('heading', { level: 1, name: 'Customers' })).toBe(document.activeElement);
  });

  it('a page can set its own title and put actions in the header', async () => {
    function OrderDetail() {
      usePageTitle('Order #1042');
      return (
        <>
          <PageActions>
            <button className="button button--primary" type="button">Refund</button>
          </PageActions>
          <p>order body</p>
        </>
      );
    }
    await signedIn({ probe: <OrderDetail /> });
    expect(await screen.findByRole('heading', { level: 1, name: 'Order #1042' })).toBeTruthy();
    expect(document.title).toBe('Order #1042 · MND Admin');
    const header = h1().closest('.page-header');
    expect(within(header).getByRole('button', { name: 'Refund' })).toBeTruthy();
  });

  it('unknown paths and failing pages keep the shell (navigation stays usable)', async () => {
    const { router } = await signedIn({ path: '/nope' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Page not found' })).toBeTruthy();
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeTruthy();
    expect(document.title).toBe('Page not found · MND Admin');
    await act(() => router.navigate('/orders'));
    expect(await screen.findByRole('heading', { level: 1, name: 'Orders' })).toBeTruthy();
  });
});

describe('account menu', () => {
  it('shows when the session ends, and closes with Escape (focus back) or a click outside', async () => {
    await signedIn();
    const button = await screen.findByRole('button', { name: 'Account' });
    const panel = document.getElementById(button.getAttribute('aria-controls'));
    expect(panel.hidden).toBe(true);

    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(panel.hidden).toBe(false);
    expect(within(panel).getByText(/Your session ends at/)).toBeTruthy();
    fireEvent.keyDown(within(panel).getByRole('button', { name: 'Sign out' }), { key: 'Escape' });
    expect(panel.hidden).toBe(true);
    expect(document.activeElement).toBe(button);

    fireEvent.click(button);
    fireEvent.pointerDown(document.body);
    expect(panel.hidden).toBe(true);
  });
});

describe('notifications', () => {
  it('accepting an invitation confirms with a toast that survives the redirect', async () => {
    const view = renderApp({ path: '/accept-invite?token=inv-1' });
    view.backend.on('POST /auth/login', sessionLogin());
    await pasteIdToken();
    view.backend.on('POST /invites/accept', ok({ userId: 'u1', activeRoleIds: ['r1'] }));
    fireEvent.click(await screen.findByRole('button', { name: 'Accept invitation' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Dashboard' })).toBeTruthy();
    const toasts = screen.getByRole('region', { name: 'Notifications' });
    expect(within(toasts).getByText('Invitation accepted')).toBeTruthy();
  });
});
