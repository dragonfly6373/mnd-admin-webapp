// The intent dictionary (TASK-031 slice 4, backend E19-T09) through the real app: list, create, patch only what changed, delete.
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, meResponse, ok, paged, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const LIST = 'GET /system/local-market/intent-rules';
const RULE = { id: 'r1', intentCode: 'BREAKFAST', phrases: ['pho', 'bun'], categoryIds: ['c1'], windowStart: '06:00', windowEnd: '10:00', priority: 5 };

beforeEach(() => localStorage.clear());
afterEach(cleanup);
const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);

async function at(me = meResponse({ stores: [], platformPermissions: ['platform.localmarket.manage'], mfaEnabled: true })) {
  const view = renderApp({ path: '/system/local-market/intent-rules', me });
  view.backend.on('POST /auth/login', sessionLogin());
  await pasteIdToken();
  return view;
}

const openMenu = async (item) => {
  fireEvent.click(await screen.findByRole('button', { name: 'Actions for rule BREAKFAST' }, { timeout: 5000 }));
  fireEvent.click(await screen.findByRole('menuitem', { name: item }));
};

describe('intent rules', () => {
  it('lists the rules with their window and priority', async () => {
    const { backend, container } = await at();
    backend.fallback(LIST, paged([RULE]));
    expect(await screen.findByText('pho, bun', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText('06:00 to 10:00')).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('adds a rule with the checked body', { timeout: 20000 }, async () => {
    const { backend } = await at();
    backend.fallback(LIST, paged([]));
    backend.on('POST /system/local-market/intent-rules', ok(RULE));
    fireEvent.click(await screen.findByRole('button', { name: 'New rule' }, { timeout: 5000 }));
    const drawer = await screen.findByRole('dialog');
    fireEvent.click(within(drawer).getByRole('button', { name: 'Add rule' }));
    expect(await within(drawer).findByText('Use 1 to 100 letters, digits or underscores.')).toBeTruthy();
    fireEvent.change(within(drawer).getByLabelText(/Intent code/), { target: { value: 'breakfast' } });
    fireEvent.change(within(drawer).getByLabelText(/Phrases/), { target: { value: 'Phở\nbún' } });
    fireEvent.change(within(drawer).getByLabelText('Priority'), { target: { value: '5' } });
    fireEvent.click(within(drawer).getByRole('button', { name: 'Add rule' }));
    expect(await toast('Intent rule added')).toBeTruthy();
    expect(backend.last('POST /system/local-market/intent-rules').body).toEqual({ intentCode: 'BREAKFAST', phrases: ['Phở', 'bún'], categoryIds: [], priority: 5 });
  });

  it('patches only the changed fields and can clear the window', { timeout: 20000 }, async () => {
    const { backend } = await at();
    backend.fallback(LIST, paged([RULE]));
    backend.on('PATCH /system/local-market/intent-rules/r1', ok({ ...RULE, priority: 9, windowStart: null, windowEnd: null }));
    await openMenu('Edit rule');
    const drawer = await screen.findByRole('dialog');
    fireEvent.change(within(drawer).getByLabelText('Priority'), { target: { value: '9' } });
    fireEvent.change(within(drawer).getByLabelText('Window starts'), { target: { value: '' } });
    fireEvent.change(within(drawer).getByLabelText('Window ends'), { target: { value: '' } });
    fireEvent.click(within(drawer).getByRole('button', { name: 'Save rule' }));
    expect(await toast('Intent rule saved')).toBeTruthy();
    expect(backend.last('PATCH /system/local-market/intent-rules/r1').body).toEqual({ clearWindow: true, priority: 9 });
  });

  it('deletes after a confirmation', { timeout: 20000 }, async () => {
    const { backend } = await at();
    backend.fallback(LIST, paged([RULE]));
    backend.on('DELETE /system/local-market/intent-rules/r1', new Response(null, { status: 204 }));
    await openMenu('Delete rule');
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete' }));
    expect(await toast('Intent rule deleted')).toBeTruthy();
  });

  it('says local market is off on a 404, and is denied without the platform code', async () => {
    const off = await at();
    off.backend.fallback(LIST, fail(404, 'NOT_FOUND', 'off'));
    expect(await screen.findByText('Local market is not available', {}, { timeout: 5000 })).toBeTruthy();
    cleanup();
    const denied = await at(meResponse());
    await screen.findByText(/access/i, {}, { timeout: 5000 });
    expect(denied.backend.last(LIST)).toBeUndefined();
  });
});
