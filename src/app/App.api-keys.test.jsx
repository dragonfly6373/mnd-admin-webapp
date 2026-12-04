// Publishable API keys (TASK-043) through the real app: access (store code, not in a market stall; platform code), the
// list, create with step-up and the token shown once, link/unlink, revoke (409), and no request without a code.
// Contract: backend E02-T19 (PublishableKeyStaffController).
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, meResponse, ok, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const KEYS = 'GET /stores/s1/publishable-keys';
const BASE = '/stores/s1/publishable-keys';
const CHANNELS = [{ id: 'sc1', name: 'Web shop', description: null, disabled: false, stockLocationIds: [] }, { id: 'sc2', name: 'Kiosk', description: null, disabled: false, stockLocationIds: [] }, { id: 'sc3', name: 'Old channel', description: null, disabled: true, stockLocationIds: [] }];
const key = (overrides = {}) => ({ id: 'k1', redacted: 'pk_a1b2…c3d4', title: 'Web storefront', createdBy: 'aid_1', createdAt: '2026-12-01T10:00:00Z', lastUsedAt: null, revokedAt: null, salesChannelIds: ['sc1'], ...overrides });
const as = (...permissions) => meResponse({ stores: [{ storeId: 's1', permissions }] });
const calls = (backend, k) => backend.calls.filter((c) => c.key === k);

beforeEach(() => localStorage.clear());
afterEach(cleanup);

async function at({ me = as('store.api_keys.manage'), keys = ok([key(), key({ id: 'k2', title: 'Old app', revokedAt: '2026-12-02T10:00:00Z', salesChannelIds: [] })]), storeKinds } = {}) {
  const view = renderApp({ path: '/settings/api-keys', me, ...(storeKinds ? { storeKinds } : {}) });
  view.backend.on('POST /auth/login', sessionLogin());
  view.backend.fallback('GET /stores/s1/sales-channels', ok(CHANNELS));
  if (keys) view.backend.fallback(KEYS, keys);
  await pasteIdToken();
  return view;
}

const menu = async (rowTitle, item) => {
  fireEvent.click(await screen.findByRole('button', { name: `Actions for key ${rowTitle}` }, { timeout: 5000 }));
  fireEvent.click(await screen.findByRole('menuitem', { name: item }));
};

describe('publishable keys', () => {
  it('lists keys with channel names and status; a revoked key offers no revoke', async () => {
    const { backend, container } = await at();
    const table = await screen.findByRole('table', { name: 'Publishable API keys' }, { timeout: 5000 });
    expect(await within(table).findByRole('rowheader', { name: 'Web storefront' })).toBeTruthy();
    expect(within(table).getByText('Web shop')).toBeTruthy();
    expect(within(table).getByText('Active')).toBeTruthy();
    expect(within(table).getByText('Revoked')).toBeTruthy();
    expect(backend.last(KEYS).url).toBe('/api/stores/s1/publishable-keys');
    fireEvent.click(screen.getByRole('button', { name: 'Actions for key Old app' }));
    expect(await screen.findByRole('menuitem', { name: 'Change channels' })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: 'Revoke' })).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('is denied without a code and sends no request; the platform code opens it', async () => {
    const { backend } = await at({ me: as('order.read'), keys: null });
    expect(await screen.findByRole('heading', { name: "You don't have access to this page" }, { timeout: 5000 })).toBeTruthy();
    expect(calls(backend, KEYS)).toHaveLength(0);
  });

  it('a platform holder reads without the store code', async () => {
    await at({ me: meResponse({ stores: [{ storeId: 's1', permissions: ['order.read'] }], platformPermissions: ['platform.api_keys.manage'], mfaEnabled: true }) });
    expect(await screen.findByRole('table', { name: 'Publishable API keys' }, { timeout: 5000 })).toBeTruthy();
  });

  it('a market stall with only the store code is told it cannot, with no request', async () => {
    const { backend } = await at({ storeKinds: { s1: 'market_stall' }, keys: null });
    expect(await screen.findByText('Not available for a market stall.', {}, { timeout: 5000 })).toBeTruthy();
    expect(calls(backend, KEYS)).toHaveLength(0);
  });

  it('creates a key with enabled channels only, shows the token once, never lists it', async () => {
    const { backend } = await at();
    fireEvent.click(await screen.findByRole('button', { name: 'New key' }, { timeout: 5000 }));
    const dialog = await screen.findByRole('dialog', { name: 'New publishable key' });
    expect(within(dialog).queryByLabelText(/Old channel/)).toBeNull(); // disabled channel not offered
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create key' }));
    expect(await within(dialog).findByText(/Enter a title/)).toBeTruthy();
    expect(calls(backend, `POST ${BASE}`)).toHaveLength(0);
    fireEvent.change(within(dialog).getByLabelText(/Title/), { target: { value: '  Kiosk app  ' } });
    fireEvent.click(within(dialog).getByLabelText('Kiosk'));
    backend.on(`POST ${BASE}`, ok({ id: 'k9', token: 'pk_SECRET_TOKEN_VALUE', redacted: 'pk_…', title: 'Kiosk app', createdBy: 'aid_1', createdAt: '2026-12-04T10:00:00Z', salesChannelIds: ['sc2'] }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create key' }));
    expect(await screen.findByText('pk_SECRET_TOKEN_VALUE')).toBeTruthy();
    expect(calls(backend, `POST ${BASE}`)[0].body).toEqual({ title: 'Kiosk app', salesChannelIds: ['sc2'] });
    fireEvent.click(screen.getByRole('button', { name: 'I have copied it' }));
    await waitFor(() => expect(screen.queryByText('pk_SECRET_TOKEN_VALUE')).toBeNull());
    expect(await screen.findByRole('table', { name: 'Publishable API keys' })).toBeTruthy();
  });

  it('an unknown outcome on create locks the form and says to check the list', async () => {
    const { backend } = await at();
    fireEvent.click(await screen.findByRole('button', { name: 'New key' }, { timeout: 5000 }));
    const dialog = await screen.findByRole('dialog', { name: 'New publishable key' });
    fireEvent.change(within(dialog).getByLabelText(/Title/), { target: { value: 'App' } });
    backend.on(`POST ${BASE}`, () => Promise.reject(new TypeError('Failed to fetch')));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create key' }));
    expect(await within(dialog).findByText('No answer from the server.')).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Create key' }).disabled).toBe(true);
  });

  it('links and unlinks channels in one change with only the changed lists', async () => {
    const { backend } = await at();
    await menu('Web storefront', 'Change channels');
    const dialog = await screen.findByRole('dialog', { name: 'Channels of Web storefront' });
    expect(within(dialog).getByRole('button', { name: 'Save channels' }).disabled).toBe(true); // nothing changed
    fireEvent.click(within(dialog).getByLabelText('Web shop'));
    fireEvent.click(within(dialog).getByLabelText('Kiosk'));
    backend.on(`PATCH ${BASE}/k1`, ok(key({ salesChannelIds: ['sc2'] })));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save channels' }));
    expect(await screen.findByText('Key channels saved')).toBeTruthy();
    expect(calls(backend, `PATCH ${BASE}/k1`)[0].body).toEqual({ addSalesChannelIds: ['sc2'], removeSalesChannelIds: ['sc1'] });
  });

  it('a revoked key cannot gain a channel', async () => {
    await at();
    await menu('Old app', 'Change channels');
    const dialog = await screen.findByRole('dialog', { name: 'Channels of Old app' });
    expect(within(dialog).getByText(/cannot gain any/)).toBeTruthy();
    fireEvent.click(within(dialog).getByLabelText('Web shop'));
    expect(within(dialog).getByRole('button', { name: 'Save channels' }).disabled).toBe(true);
  });

  it('revokes after naming the linked channels; a 409 is explained and the list is read again', async () => {
    const { backend } = await at();
    await menu('Web storefront', 'Revoke');
    const dialog = await screen.findByRole('dialog', { name: /Revoke Web storefront/ });
    expect(within(dialog).getByText(/still opens: Web shop/)).toBeTruthy();
    backend.on(`DELETE ${BASE}/k1`, fail(409, 'DOMAIN_CONFLICT', 'The key still opens 1 enabled sales channel'));
    const reads = calls(backend, KEYS).length;
    fireEvent.click(within(dialog).getByRole('button', { name: 'Revoke key' }));
    expect(await screen.findByText(/still opens 1 enabled sales channel/)).toBeTruthy();
    await waitFor(() => expect(calls(backend, KEYS).length).toBeGreaterThan(reads));
  });

  it('revokes an unlinked key', async () => {
    const { backend } = await at({ keys: ok([key({ salesChannelIds: [] })]) });
    await menu('Web storefront', 'Revoke');
    backend.on(`DELETE ${BASE}/k1`, ok(key({ salesChannelIds: [], revokedAt: '2026-12-04T10:00:00Z' })));
    fireEvent.click(await screen.findByRole('button', { name: 'Revoke key' }));
    expect(await screen.findByText('Key revoked')).toBeTruthy();
  });
});
