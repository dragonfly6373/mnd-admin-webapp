// Review moderation (TASK-019) and the store context (TASK-020) through the real app: /iam/me stores, routes,
// guards, widgets, query invalidation.
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { STORE_ID_KEY } from '@features/storeconfig';
import { ALL_STORE_PERMISSIONS, fail, meResponse, ok, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const REVIEWS = [
  { id: 'r1', productId: 'prod_tshirt', rating: 2, title: 'Too small', body: 'Runs small.', status: 'published', verifiedPurchase: true, createdAt: '2026-11-15T10:00:00Z', openReportCount: 1, reply: null },
  { id: 'r2', productId: 'prod_mug', rating: 5, title: 'Great mug', body: 'Love it.', status: 'hidden', verifiedPurchase: false, createdAt: '2026-11-14T10:00:00Z', openReportCount: 0, reply: { id: 'rep', body: 'Thanks!', version: 2 } },
];
const reviewsPage = (rows = REVIEWS, total = rows.length) => ok({ data: rows, total, page: 0, limit: 20 });
const REPORTS = [{ id: 'rp1', reviewId: 'r1', reasonCode: 'offensive', note: 'Rude words', status: 'open', createdAt: '2026-11-16T09:00:00Z', resolvedAt: null }];

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  localStorage.clear();
});

async function signedInAt(path, { me, remembered } = {}) {
  if (remembered) localStorage.setItem(STORE_ID_KEY, remembered);
  const view = renderApp({ path, ...(me !== undefined && { me }) });
  view.backend.on('POST /auth/login', sessionLogin());
  return view;
}

const twoStores = () => meResponse({ stores: ['s1', 's2'].map((storeId) => ({ storeId, permissions: ALL_STORE_PERMISSIONS })) });
const header = () => screen.getByRole('banner');
const gets = (backend, key) => backend.calls.filter((c) => c.key === key);
const openRowAction = async (rowLabel, action) => {
  fireEvent.click(await screen.findByRole('button', { name: `Actions for ${rowLabel}` }));
  fireEvent.click(screen.getByRole('menuitem', { name: action }));
};
const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);

describe('store context from /iam/me (TASK-020)', () => {
  it('one store is chosen automatically and named in the header', async () => {
    const { backend } = await signedInAt('/feedback/reviews');
    backend.on('GET /stores/s1/reviews', reviewsPage());
    await pasteIdToken();
    expect(await screen.findByRole('rowheader', { name: /Too small/ })).toBeTruthy();
    await waitFor(() => expect(header().textContent).toContain('Store: Store S1'));
    expect(within(header()).queryByRole('button', { name: /Store/ })).toBeNull(); // nothing to switch to
    expect(screen.queryByText('Provisional')).toBeNull();
  });

  it('several stores: asks once, remembers the choice, and switches from the header', async () => {
    const { backend } = await signedInAt('/feedback/reviews', { me: twoStores() });
    backend.on('GET /stores/s2/reviews', reviewsPage([REVIEWS[1]]));
    await pasteIdToken();
    expect(await screen.findByRole('heading', { name: 'Choose a store to continue' })).toBeTruthy();
    expect(within(header()).getByRole('button', { name: 'Choose store' })).toBeTruthy();
    const list = screen.getByRole('list', { name: 'Your stores' });
    fireEvent.click(await within(list).findByRole('button', { name: /Store S2/ }));
    expect(await screen.findByRole('rowheader', { name: /Great mug/ })).toBeTruthy();
    expect(localStorage.getItem(STORE_ID_KEY)).toBe('s2');

    const switcher = within(header()).getByRole('button', { name: 'Store: Store S2' });
    fireEvent.click(switcher);
    const options = within(header()).getByRole('list', { name: 'Your stores' });
    expect(within(options).getByRole('button', { name: 'Store S2 s2' }).getAttribute('aria-current')).toBe('true');
    backend.on('GET /stores/s1/reviews', reviewsPage([REVIEWS[0]]));
    fireEvent.click(within(options).getByRole('button', { name: /Store S1/ }));
    expect(await screen.findByRole('rowheader', { name: /Too small/ })).toBeTruthy();
    expect(localStorage.getItem(STORE_ID_KEY)).toBe('s1');
    expect(document.activeElement).toBe(within(header()).getByRole('button', { name: 'Store: Store S1' }));
  });

  it('a remembered store that is no longer listed is forgotten', async () => {
    await signedInAt('/feedback/reviews', { me: twoStores(), remembered: 'someone-elses-store' });
    await pasteIdToken();
    expect(await screen.findByRole('heading', { name: 'Choose a store to continue' })).toBeTruthy();
    await waitFor(() => expect(localStorage.getItem(STORE_ID_KEY)).toBeNull());
  });

  it('a listed store that no longer exists is shown as unavailable and cannot be chosen', async () => {
    const { backend } = await signedInAt('/feedback/reviews', { me: twoStores() });
    backend.fallback('GET /stores/s2', fail(404, 'NOT_FOUND', 'Store not found'));
    await pasteIdToken();
    await screen.findByRole('list', { name: 'Your stores' });
    const gone = await screen.findByRole('button', { name: 's2 (unavailable)' });
    expect(gone.disabled).toBe(true);
  });

  it('no store grants: explains it instead of asking for an ID', async () => {
    await signedInAt('/', { me: meResponse({ stores: [] }) });
    await pasteIdToken();
    expect(await screen.findByText('No store access')).toBeTruthy();
    expect(header().textContent).toContain('No store access');
    expect(screen.queryByRole('textbox', { name: /Store ID/ })).toBeNull();
  });

  it('the store switcher has no WCAG A/AA violations', async () => {
    const { backend, container } = await signedInAt('/feedback/reviews', { me: twoStores(), remembered: 's1' });
    backend.on('GET /stores/s1/reviews', reviewsPage());
    await pasteIdToken();
    await screen.findByRole('rowheader', { name: /Too small/ });
    fireEvent.click(within(header()).getByRole('button', { name: 'Store: Store S1' }));
    await within(header()).findByRole('button', { name: /Store S2/ });
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe('reviews', () => {
  it('lists reviews with status, report counts and replies; filters reach the request and the URL', async () => {
    const { backend, router } = await signedInAt('/feedback/reviews');
    backend.on('GET /stores/s1/reviews', reviewsPage(), reviewsPage([REVIEWS[1]]), reviewsPage([REVIEWS[1]]));
    await pasteIdToken();
    const row = (await screen.findByRole('rowheader', { name: /Too small/ })).closest('tr');
    expect(within(row).getByText('Published')).toBeTruthy();
    expect(within(row).getByText('1').className).toContain('badge--warning');
    expect(gets(backend, 'GET /stores/s1/reviews')[0].url).toBe('/api/stores/s1/reviews?page=0&limit=20');

    fireEvent.change(screen.getByRole('combobox', { name: 'Status' }), { target: { value: 'hidden' } });
    await waitFor(() => expect(gets(backend, 'GET /stores/s1/reviews')).toHaveLength(2));
    expect(gets(backend, 'GET /stores/s1/reviews')[1].url).toContain('status=hidden');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Only reviews with open reports' }));
    await waitFor(() => expect(gets(backend, 'GET /stores/s1/reviews')).toHaveLength(3));
    expect(gets(backend, 'GET /stores/s1/reviews')[2].url).toContain('reported=true');
    expect(router.state.location.search).toBe('?status=hidden&reported=true');
  });

  it('hide: reason dialog, documented body, success toast and a refreshed list', async () => {
    const { backend } = await signedInAt('/feedback/reviews');
    backend.on('GET /stores/s1/reviews', reviewsPage(), reviewsPage([{ ...REVIEWS[0], status: 'hidden' }, REVIEWS[1]]));
    await pasteIdToken();
    await openRowAction('review "Too small"', 'Hide review');
    const dialog = await screen.findByRole('dialog', { name: 'Hide this review?' });
    fireEvent.change(within(dialog).getByRole('combobox', { name: /Reason/ }), { target: { value: 'offensive' } });
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Note (optional)' }), { target: { value: 'Reported twice' } });
    backend.on('POST /stores/s1/reviews/r1/moderation', ok({ ...REVIEWS[0], status: 'hidden' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Hide review' }));
    expect(await toast('Review hidden')).toBeTruthy();
    expect(backend.calls.find((c) => c.key === 'POST /stores/s1/reviews/r1/moderation').body).toEqual({ action: 'HIDE', reasonCode: 'offensive', note: 'Reported twice' });
    await waitFor(() => expect(gets(backend, 'GET /stores/s1/reviews')).toHaveLength(2));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('restore that conflicts (409) closes, explains with a toast, and refreshes', async () => {
    const { backend } = await signedInAt('/feedback/reviews');
    backend.on('GET /stores/s1/reviews', reviewsPage(), reviewsPage());
    await pasteIdToken();
    await openRowAction('review "Great mug"', 'Restore review');
    const dialog = await screen.findByRole('dialog', { name: 'Restore this review?' });
    backend.on('POST /stores/s1/reviews/r2/moderation', fail(409, 'DOMAIN_CONFLICT', 'Review is already published'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Restore review' }));
    expect(await toast('Review changed')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(gets(backend, 'GET /stores/s1/reviews')).toHaveLength(2));
  });

  it('reply edit: a stale version (409) keeps the draft, reloads, and the retry sends the new version', async () => {
    const { backend } = await signedInAt('/feedback/reviews');
    const refreshed = [REVIEWS[0], { ...REVIEWS[1], reply: { id: 'rep', body: 'Thanks, edited elsewhere', version: 3 } }];
    backend.on('GET /stores/s1/reviews', reviewsPage(), reviewsPage(refreshed), reviewsPage(refreshed));
    await pasteIdToken();
    await openRowAction('review "Great mug"', 'Edit reply');
    const drawer = await screen.findByRole('dialog', { name: 'Edit store reply' });
    const field = within(drawer).getByRole('textbox', { name: /Public reply/ });
    expect(field.value).toBe('Thanks!');
    fireEvent.change(field, { target: { value: 'Thank you for the review!' } });

    backend.on('PUT /stores/s1/reviews/r2/reply', fail(409, 'DOMAIN_CONFLICT', 'The reply was changed; reload it and try again'));
    fireEvent.click(within(drawer).getByRole('button', { name: 'Save reply' }));
    expect((await within(drawer).findByRole('alert')).textContent).toMatch(/changed or removed elsewhere/);
    expect(field.value).toBe('Thank you for the review!'); // draft kept
    await waitFor(() => expect(gets(backend, 'GET /stores/s1/reviews')).toHaveLength(2));

    backend.on('PUT /stores/s1/reviews/r2/reply', ok({ id: 'rep', body: 'Thank you for the review!', version: 4 }));
    fireEvent.click(within(drawer).getByRole('button', { name: 'Save reply' }));
    expect(await toast('Reply updated')).toBeTruthy();
    const puts = backend.calls.filter((c) => c.key === 'PUT /stores/s1/reviews/r2/reply');
    expect(puts.map((c) => c.body.version)).toEqual([2, 3]);
  });

  it('new reply sends no version; deleting a reply asks first', async () => {
    const { backend } = await signedInAt('/feedback/reviews');
    backend.on('GET /stores/s1/reviews', reviewsPage(), reviewsPage(), reviewsPage());
    await pasteIdToken();
    await openRowAction('review "Too small"', 'Reply');
    const drawer = await screen.findByRole('dialog', { name: 'Reply to review' });
    fireEvent.change(within(drawer).getByRole('textbox', { name: /Public reply/ }), { target: { value: 'Sorry! We will add a size chart.' } });
    backend.on('PUT /stores/s1/reviews/r1/reply', ok({ id: 'new', body: 'x', version: 1 }));
    fireEvent.click(within(drawer).getByRole('button', { name: 'Publish reply' }));
    expect(await toast('Reply published')).toBeTruthy();
    expect(backend.calls.find((c) => c.key === 'PUT /stores/s1/reviews/r1/reply').body).toEqual({ body: 'Sorry! We will add a size chart.' });

    await openRowAction('review "Great mug"', 'Delete reply');
    const confirm = await screen.findByRole('dialog', { name: 'Delete the store reply?' });
    expect(document.activeElement).toBe(within(confirm).getByRole('button', { name: 'Cancel' }));
    backend.on('DELETE /stores/s1/reviews/r2/reply', () => new Response(null, { status: 204 }));
    fireEvent.click(within(confirm).getByRole('button', { name: 'Delete reply' }));
    expect(await toast('Reply deleted')).toBeTruthy();
  });

  it('a 403 explains the missing permission instead of showing an empty list, and refreshes /iam/me', async () => {
    const { backend } = await signedInAt('/feedback/reviews');
    backend.on('GET /stores/s1/reviews', fail(403, 'VALIDATION_ERROR', 'You do not have permission to moderate reviews for this store'));
    await pasteIdToken();
    expect((await screen.findByRole('alert')).textContent).toMatch(/Access denied/);
    // The grants may have changed since /iam/me was read: it is fetched again (TASK-020).
    await waitFor(() => expect(gets(backend, 'GET /iam/me')).toHaveLength(2));
  });

  it('the reviews page with an open dialog has no WCAG A/AA violations', async () => {
    const { backend, container } = await signedInAt('/feedback/reviews');
    backend.on('GET /stores/s1/reviews', reviewsPage());
    await pasteIdToken();
    await openRowAction('review "Too small"', 'Hide review');
    await screen.findByRole('dialog', { name: 'Hide this review?' });
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe('reports', () => {
  it('lists open reports and resolves one, refreshing the queue', async () => {
    const { backend } = await signedInAt('/feedback/reports');
    backend.on('GET /stores/s1/review-reports', ok({ data: REPORTS, total: 1, page: 0, limit: 20 }), ok({ data: [], total: 0, page: 0, limit: 20 }));
    await pasteIdToken();
    const row = (await screen.findByRole('rowheader', { name: 'Offensive' })).closest('tr');
    expect(within(row).getByText('Rude words')).toBeTruthy();
    expect(gets(backend, 'GET /stores/s1/review-reports')[0].url).toBe('/api/stores/s1/review-reports?status=open&page=0&limit=20');
    backend.on('POST /stores/s1/review-reports/rp1/resolution', ok({ ...REPORTS[0], status: 'resolved' }));
    await openRowAction('report rp1', 'Mark resolved');
    expect(await toast('Report resolved')).toBeTruthy();
    expect(backend.calls.find((c) => c.key === 'POST /stores/s1/review-reports/rp1/resolution').body).toEqual({ outcome: 'RESOLVE' });
    expect(await screen.findByRole('heading', { name: 'No open reports' })).toBeTruthy();
  });

  it('closed reports offer no actions', async () => {
    const { backend } = await signedInAt('/feedback/reports?status=resolved');
    backend.on('GET /stores/s1/review-reports', ok({ data: [{ ...REPORTS[0], status: 'resolved', resolvedAt: '2026-11-16T12:00:00Z' }], total: 1, page: 0, limit: 20 }));
    await pasteIdToken();
    await screen.findByRole('rowheader', { name: 'Offensive' });
    expect(screen.queryByRole('button', { name: /Actions for/ })).toBeNull();
    await act(async () => {});
  });
});
