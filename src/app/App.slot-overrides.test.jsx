// Slot price overrides (TASK-028 slice 2) through the real app, against backend E05-T09 (`SlotMarkdownController`).
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { meResponse, ok, paged, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const SETTINGS = { storeId: 's1', name: 'Store S1', defaultCurrencyCode: 'VND', supportedCurrencies: [{ code: 'VND', precision: 0 }], supportedLocales: ['vi-VN'] };
const OVERRIDE = {
  id: 'o1', storeId: 's1', resourceKinds: ['FACILITY'], resourceIds: ['res1'], slotDateFrom: '2026-12-24', slotDateTo: '2026-12-26', windowStart: null, windowEnd: null,
  mode: 'FIXED', currencyCode: 'VND', amount: 150000, reason: 'Holiday', priority: 1, status: 'active', version: 2,
};
const BASE = '/stores/s1/pricing/slot-price-overrides';

beforeEach(() => localStorage.clear());
afterEach(cleanup);
const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);

async function at(path) {
  const view = renderApp({ path, me: meResponse() });
  view.backend.on('POST /auth/login', sessionLogin());
  view.backend.fallback('GET /stores/s1/settings', ok(SETTINGS));
  await pasteIdToken();
  return view;
}

describe('slot price overrides', () => {
  it('lists overrides and deletes one after asking', { timeout: 20000 }, async () => {
    const { backend, container } = await at('/pricing/slot-overrides');
    backend.fallback(`GET ${BASE}`, paged([OVERRIDE], 1));
    expect(await screen.findByRole('link', { name: '2026-12-24 to 2026-12-26' }, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText('Fixed 150000 VND')).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
    backend.on(`DELETE ${BASE}/o1`, ok(null));
    fireEvent.click(screen.getByRole('button', { name: /Actions for override/ }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    expect(backend.calls.filter((c) => c.method === 'DELETE')).toHaveLength(0);
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete' }));
    expect(await toast('Override deleted')).toBeTruthy();
  });

  it('replaces an override with its version', { timeout: 20000 }, async () => {
    const { backend } = await at('/pricing/slot-overrides/o1');
    backend.fallback(`GET ${BASE}/o1`, ok(OVERRIDE));
    backend.on(`PATCH ${BASE}/o1`, ok({ ...OVERRIDE, amount: 180000, version: 3 }));
    const amount = await screen.findByLabelText('Fixed price', {}, { timeout: 5000 });
    fireEvent.change(amount, { target: { value: '180000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await toast('Override saved')).toBeTruthy();
    expect(backend.last(`PATCH ${BASE}/o1`).body).toEqual({
      resourceKinds: ['FACILITY'], resourceIds: ['res1'], slotDateFrom: '2026-12-24', slotDateTo: '2026-12-26', windowStart: null, windowEnd: null, mode: 'FIXED',
      currencyCode: 'VND', amount: '180000', reason: 'Holiday', priority: 1, status: 'active', version: 2,
    });
  });

  it('creates a no-markdown override and checks the dates first', { timeout: 20000 }, async () => {
    const { backend } = await at('/pricing/slot-overrides/new');
    backend.on(`POST ${BASE}`, ok({ ...OVERRIDE, id: 'o2', mode: 'NO_MARKDOWN', currencyCode: null, amount: null, version: 0 }));
    backend.fallback(`GET ${BASE}/o2`, ok({ ...OVERRIDE, id: 'o2', mode: 'NO_MARKDOWN', currencyCode: null, amount: null, version: 0 }));
    fireEvent.change(await screen.findByLabelText('What happens', {}, { timeout: 5000 }), { target: { value: 'NO_MARKDOWN' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create override' }));
    expect((await screen.findAllByText('Enter the first slot date.')).length).toBeGreaterThan(0);
    expect(backend.calls.filter((c) => c.method === 'POST' && c.url === BASE)).toHaveLength(0);
    fireEvent.change(screen.getByLabelText(/^First slot date/), { target: { value: '2026-12-24' } });
    fireEvent.change(screen.getByLabelText(/^Last slot date/), { target: { value: '2026-12-24' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create override' }));
    expect(await toast('Override created')).toBeTruthy();
    expect(backend.last(`POST ${BASE}`).body).toMatchObject({ resourceKinds: null, resourceIds: null, mode: 'NO_MARKDOWN', currencyCode: null, amount: null, status: 'draft' });
  });
});
