// Saved list views (E11-T04 first slice): the workflow run list saves and restores its filters through
// `/system/ui/views/workflow-runs`. A failing read hides the controls and the list still works.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fail, meResponse, ok, paged, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const LIST = 'GET /system/workflows';
const VIEW = '/system/ui/views/workflow-runs';
const ME = meResponse({ stores: [], platformPermissions: ['platform.workflows.operate'], mfaEnabled: true });
const SLOW = { timeout: 20000 };
const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);

beforeEach(() => localStorage.clear());
afterEach(cleanup);

async function at(path) {
  const view = renderApp({ path, me: ME });
  view.backend.on('POST /auth/login', sessionLogin());
  await pasteIdToken();
  view.backend.fallback(LIST, paged([]));
  return view;
}

describe('saved workflow view', () => {
  it('restores the saved filters when the URL has none', SLOW, async () => {
    const view = renderApp({ path: '/system/workflows', me: ME });
    view.backend.on('POST /auth/login', sessionLogin());
    view.backend.fallback(`GET ${VIEW}`, ok({ key: 'workflow-runs', name: 'default', source: 'user', configuration: { version: 1, filters: { state: 'invoking', workflowId: 'wf-9' } }, updatedAt: null }));
    view.backend.fallback(LIST, paged([]));
    await pasteIdToken();
    await waitFor(() => expect(view.backend.last(LIST).url).toContain('state=invoking'), { timeout: 5000 });
    expect(view.backend.last(LIST).url).toContain('workflowId=wf-9');
    expect(view.backend.last(`GET ${VIEW}`).url).toContain('name=default');
  });

  it('does not override filters already in the URL', SLOW, async () => {
    const view = renderApp({ path: '/system/workflows?state=done', me: ME });
    view.backend.on('POST /auth/login', sessionLogin());
    view.backend.fallback(`GET ${VIEW}`, ok({ key: 'workflow-runs', name: 'default', source: 'user', configuration: { version: 1, filters: { state: 'invoking' } }, updatedAt: null }));
    view.backend.fallback(LIST, paged([]));
    await pasteIdToken();
    await screen.findByRole('group', { name: 'Saved view' }, { timeout: 5000 });
    expect(view.backend.last(LIST).url).toContain('state=done');
  });

  it('saves the current filters and can reset them', SLOW, async () => {
    const { backend } = await at('/system/workflows?state=done');
    backend.fallback(`GET ${VIEW}`, ok({ key: 'workflow-runs', name: 'default', source: 'none', configuration: null, updatedAt: null }));
    fireEvent.click(await screen.findByRole('button', { name: 'Save view' }, { timeout: 5000 }));
    backend.on(`PUT ${VIEW}`, ok({ key: 'workflow-runs', name: 'default', source: 'user', configuration: { version: 1, filters: { state: 'done', workflowId: '' } }, updatedAt: '2026-12-03T10:00:00Z' }));
    expect(await toast('View saved')).toBeTruthy();
    expect(backend.last(`PUT ${VIEW}`).body).toEqual({ configuration: { version: 1, filters: { state: 'done', workflowId: '' } } });
    backend.on(`DELETE ${VIEW}`, () => new Response(null, { status: 204 }));
    fireEvent.click(await screen.findByRole('button', { name: 'Reset view' }));
    expect(await toast('View reset')).toBeTruthy();
  });

  it('hides the controls when the view cannot be read and keeps the list', SLOW, async () => {
    const { backend } = await at('/system/workflows');
    backend.fallback(`GET ${VIEW}`, fail(404, 'VALIDATION_ERROR', 'Not found'));
    await waitFor(() => expect(backend.last(LIST)).toBeDefined(), { timeout: 5000 });
    await waitFor(() => expect(backend.last(`GET ${VIEW}`)).toBeDefined());
    expect(screen.queryByRole('group', { name: 'Saved view' })).toBeNull();
    expect(screen.getByRole('table', { name: 'Workflow runs' })).toBeTruthy();
  });
});
