// Idea box administration (TASK-030, backend E16-T11): the store and platform queues, triage with the idea's version, and
// the store category editor.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, meResponse, ok, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const SETTINGS = { storeId: 's1', name: 'Store S1', defaultCurrencyCode: 'VND', supportedCurrencies: [{ code: 'VND', precision: 0 }], supportedLocales: ['vi-VN'] };
const IDEA = {
  id: 'i1', scopeType: 'store', storeId: 's1', category: 'menu', title: 'Add a vegan menu', body: 'Please add vegan dishes to the menu.', status: 'new',
  visibility: 'private', duplicateOf: null, voteCount: 3, reply: null, repliedAt: null, version: 4, submitterType: 'customer', originStoreId: null,
  createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z',
};
const page = (rows) => ({ data: rows, total: rows.length, page: 0, limit: 20 });
const LIST = 'GET /stores/s1/feedback/ideas';
const TRIAGE = 'POST /stores/s1/feedback/ideas/i1/status';
const CATEGORIES = 'GET /stores/s1/feedback/idea-categories';

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);

async function at(path, { me = meResponse() } = {}) {
  const view = renderApp({ path, me });
  view.backend.on('POST /auth/login', sessionLogin());
  view.backend.fallback('GET /stores/s1/settings', ok(SETTINGS));
  await pasteIdToken();
  return view;
}

async function openIdea() {
  fireEvent.click(await screen.findByRole('button', { name: 'Actions for idea Add a vegan menu' }, { timeout: 5000 }));
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Review idea' }));
  return screen.findByRole('dialog');
}

describe('store ideas', () => {
  it('lists the ideas and sends the filters', async () => {
    const { backend, container } = await at('/feedback/ideas?status=new&sort=most_voted');
    backend.fallback(LIST, ok(page([IDEA])));
    expect(await screen.findByText('Add a vegan menu', {}, { timeout: 5000 })).toBeTruthy();
    expect(backend.last(LIST).url).toContain('status=new');
    expect(backend.last(LIST).url).toContain('sort=most_voted');
    expect(await axeViolations(container)).toEqual([]);
  });

  it('sends only the changed fields with the version on screen', { timeout: 20000 }, async () => {
    const { backend } = await at('/feedback/ideas');
    backend.fallback(LIST, ok(page([IDEA])));
    backend.on(TRIAGE, ok({ ...IDEA, status: 'planned', reply: 'Thanks', version: 5 }));
    const dialog = await openIdea();
    fireEvent.change(within(dialog).getByLabelText('Status'), { target: { value: 'planned' } });
    fireEvent.change(within(dialog).getByLabelText('Reply'), { target: { value: ' Thanks ' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await toast('Idea updated')).toBeTruthy();
    expect(backend.last(TRIAGE).body).toEqual({ version: 4, status: 'planned', reply: 'Thanks' });
  });

  it('asks for the original of a duplicate before sending', { timeout: 20000 }, async () => {
    const { backend } = await at('/feedback/ideas');
    backend.fallback(LIST, ok(page([IDEA])));
    backend.on(TRIAGE, ok({ ...IDEA, status: 'duplicate', duplicateOf: 'i9', version: 5 }));
    const dialog = await openIdea();
    fireEvent.change(within(dialog).getByLabelText('Status'), { target: { value: 'duplicate' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await within(dialog).findByText('Enter the ID of the original idea.')).toBeTruthy();
    expect(backend.last(TRIAGE)).toBeUndefined();
    fireEvent.change(within(dialog).getByLabelText(/Original idea ID/), { target: { value: 'i9' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await toast('Idea updated')).toBeTruthy();
    expect(backend.last(TRIAGE).body).toEqual({ version: 4, status: 'duplicate', duplicateOf: 'i9' });
  });

  it('explains a stale version and reloads the list', { timeout: 20000 }, async () => {
    const { backend } = await at('/feedback/ideas');
    backend.fallback(LIST, ok(page([IDEA])));
    backend.on(TRIAGE, fail(409, 'CONFLICT', 'The idea changed'));
    const dialog = await openIdea();
    fireEvent.change(within(dialog).getByLabelText('Visibility'), { target: { value: 'public' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await within(dialog).findByText(/The idea changed since you opened it/)).toBeTruthy();
    await waitFor(() => expect(backend.calls.filter((c) => c.key === LIST).length).toBeGreaterThan(1));
  });

  it('says the idea box is off on a 404', async () => {
    const { backend } = await at('/feedback/ideas');
    backend.fallback(LIST, fail(404, 'NOT_FOUND', 'off'));
    expect(await screen.findByText('The idea box is not available', {}, { timeout: 5000 })).toBeTruthy();
  });

  it('shows a notice and sends no request without the idea permission', async () => {
    const { backend } = await at('/feedback/ideas', { me: meResponse({ stores: [{ storeId: "s1", permissions: ["feedback.moderate"] }] }) });
    await screen.findByText(/access|not shown to you/i, {}, { timeout: 5000 });
    expect(backend.last(LIST)).toBeUndefined();
  });
});

describe('platform ideas', () => {
  it('lists the platform queue behind the platform code', async () => {
    const me = meResponse({ stores: [], platformPermissions: ['platform.feedback.ideas.manage'], mfaEnabled: true });
    const { backend } = await at('/system/feedback/ideas', { me });
    backend.fallback('GET /system/feedback/ideas', ok(page([{ ...IDEA, scopeType: 'platform', storeId: null, submitterType: 'store_staff', originStoreId: 's7' }])));
    expect(await screen.findByText('Add a vegan menu', {}, { timeout: 5000 })).toBeTruthy();
  });

  it('is denied without the platform idea code', async () => {
    const { backend } = await at('/system/feedback/ideas', { me: meResponse() });
    await screen.findByText(/access/i, {}, { timeout: 5000 });
    expect(backend.last('GET /system/feedback/ideas')).toBeUndefined();
  });
});

describe('idea categories', () => {
  const LIST_OF = { scopeType: 'store', storeId: 's1', custom: true, categories: [{ code: 'menu', labels: { vi: 'Thực đơn' } }] };

  it('replaces the whole list with the edited rows', { timeout: 20000 }, async () => {
    const { backend } = await at('/feedback/ideas/categories');
    backend.fallback(CATEGORIES, ok(LIST_OF));
    backend.on('PUT /stores/s1/feedback/idea-categories', ok({ ...LIST_OF, categories: [{ code: 'menu', labels: { vi: 'Thực đơn', en: 'Menu' } }, { code: 'other', labels: { en: 'Other' } }] }));
    expect(await screen.findByLabelText('Code 1', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save categories' }).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('English label 1'), { target: { value: 'Menu' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add category' }));
    fireEvent.change(screen.getByLabelText('Code 2'), { target: { value: 'other' } });
    fireEvent.change(screen.getByLabelText('English label 2'), { target: { value: 'Other' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save categories' }));
    expect(await toast('Idea categories saved')).toBeTruthy();
    expect(backend.last('PUT /stores/s1/feedback/idea-categories').body).toEqual({
      categories: [{ code: 'menu', labels: { vi: 'Thực đơn', en: 'Menu' } }, { code: 'other', labels: { en: 'Other' } }],
    });
  });

  it('refuses a bad code without sending', async () => {
    const { backend } = await at('/feedback/ideas/categories');
    backend.fallback(CATEGORIES, ok(LIST_OF));
    fireEvent.change(await screen.findByLabelText('Code 1', {}, { timeout: 5000 }), { target: { value: 'Bad Code' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save categories' }));
    expect(await screen.findByText(/lowercase letters/)).toBeTruthy();
    expect(backend.last('PUT /stores/s1/feedback/idea-categories')).toBeUndefined();
  });
});
