// Market clusters (TASK-031 slice 1) through the real app, against backend E19-T02 (writes) and E19-T13 (reads).
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, meResponse, ok, paged, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const CLUSTER = {
  id: 'clu_1', code: 'TAN-PHU', name: 'Chợ Tân Phú', province: 'TP.HCM', district: 'Tân Phú', ward: 'Phú Thọ Hòa', addressLine: '1 Lũy Bán Bích',
  latitude: 10.7769, longitude: 106.6309, coverageRadiusM: 2000, residentialUnits: 500, salesChannelId: 'sc_1', regionId: 'rg_1', defaultDailyFee: 20000, status: 'ACTIVE', version: 1,
  createdAt: '2026-11-23T08:00:00Z', updatedAt: '2026-11-23T08:00:00Z',
};
const LIST = 'GET /system/local-market/clusters';
const ONE = 'GET /system/local-market/clusters/clu_1';
const PATCH = 'PATCH /system/local-market/clusters/clu_1';
const platformAdmin = () => meResponse({ stores: [], platformPermissions: ['platform.localmarket.manage'], mfaEnabled: true });

beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); localStorage.clear(); });

async function at(path) {
  const view = renderApp({ path, me: platformAdmin() });
  view.backend.on('POST /auth/login', sessionLogin());
  await pasteIdToken();
  return view;
}
const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);

describe('market clusters', () => {
  it('lists clusters with their status and links to each', async () => {
    const { backend, container } = await at('/system/local-market/clusters');
    backend.fallback(LIST, paged([CLUSTER]));
    const link = await screen.findByRole('link', { name: 'TAN-PHU' }, { timeout: 5000 });
    expect(link.getAttribute('href')).toBe('/system/local-market/clusters/clu_1');
    expect(within(link.closest('tr')).getByText('Active')).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('a 404 says local market may be off', async () => {
    const { backend } = await at('/system/local-market/clusters');
    backend.fallback(LIST, fail(404, 'NOT_FOUND', 'Not found'));
    expect(await screen.findByText('Local market is not available', {}, { timeout: 5000 })).toBeTruthy();
  });

  it('edits only the changed fields', { timeout: 20000 }, async () => {
    const { backend, container } = await at('/system/local-market/clusters/clu_1');
    backend.fallback(ONE, ok(CLUSTER));
    backend.on(PATCH, ok({ ...CLUSTER, name: 'Chợ Mới', version: 2 }));
    const name = await screen.findByLabelText(/^Name/, {}, { timeout: 5000 });
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.change(name, { target: { value: 'Chợ Mới' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await toast('Cluster saved')).toBeTruthy();
    expect(backend.last(PATCH).body).toEqual({ name: 'Chợ Mới' });
  });

  it('shows the default daily fee and saves a new one (whole VND, 0 waives it)', { timeout: 20000 }, async () => {
    const { backend, container } = await at('/system/local-market/clusters/clu_1');
    backend.fallback(ONE, ok(CLUSTER));
    backend.on('PATCH /system/local-market/clusters/clu_1/fee-settings', ok({ id: 'clu_1', dailyFee: 0, version: 2 }));
    const fee = await screen.findByLabelText('Default daily fee (VND)', {}, { timeout: 5000 });
    expect(fee.value).toBe('20000');
    expect(await axeViolations(container)).toEqual([]);
    expect(screen.getByRole('button', { name: 'Save default fee' }).disabled).toBe(true);
    fireEvent.change(fee, { target: { value: '1.5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save default fee' }));
    expect(await screen.findByText('Enter a whole amount in VND, 0 or more (0 waives the fee).')).toBeTruthy();
    expect(backend.last('PATCH /system/local-market/clusters/clu_1/fee-settings')).toBeUndefined();
    fireEvent.change(fee, { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save default fee' }));
    expect(await toast('Default daily fee saved')).toBeTruthy();
    expect(backend.last('PATCH /system/local-market/clusters/clu_1/fee-settings').body).toEqual({ defaultDailyFee: 0 });
  });

  it('offers Send again with the same value after an unknown outcome', { timeout: 20000 }, async () => {
    const { backend } = await at('/system/local-market/clusters/clu_1');
    backend.fallback(ONE, ok(CLUSTER));
    backend.on('PATCH /system/local-market/clusters/clu_1/fee-settings', fail(503, 'UNAVAILABLE', 'down'), ok({ id: 'clu_1', dailyFee: 30000, version: 2 }));
    fireEvent.change(await screen.findByLabelText('Default daily fee (VND)', {}, { timeout: 5000 }), { target: { value: '30000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save default fee' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Send again' }));
    expect(await toast('Default daily fee saved')).toBeTruthy();
    expect(backend.calls.filter((x) => x.key === 'PATCH /system/local-market/clusters/clu_1/fee-settings').map((x) => x.body)).toEqual([{ defaultDailyFee: 30000 }, { defaultDailyFee: 30000 }]);
  });

  it('suspends an active cluster with only the status', async () => {
    const { backend } = await at('/system/local-market/clusters/clu_1');
    backend.fallback(ONE, ok(CLUSTER));
    backend.on(PATCH, ok({ ...CLUSTER, status: 'SUSPENDED', version: 2 }));
    fireEvent.click(await screen.findByRole('button', { name: 'Suspend cluster' }, { timeout: 5000 }));
    expect(await toast('Cluster suspended')).toBeTruthy();
    expect(backend.last(PATCH).body).toEqual({ status: 'SUSPENDED' });
  });

  it('creates a cluster, checking the form first, and reports a duplicate code', { timeout: 30000 }, async () => {
    const { backend } = await at('/system/local-market/clusters/new');
    const code = await screen.findByLabelText(/Code/, {}, { timeout: 5000 });
    fireEvent.click(screen.getByRole('button', { name: 'Create cluster' }));
    expect((await screen.findAllByText(/Use 1 to 50 letters/)).length).toBeGreaterThan(0);
    expect(backend.calls.filter((c) => c.key === 'POST /system/local-market/clusters')).toHaveLength(0);
    const fill = (label, value) => fireEvent.change(screen.getByLabelText(new RegExp(`^${label}`)), { target: { value } });
    fireEvent.change(code, { target: { value: 'tan-phu' } });
    [['Name', 'Chợ Tân Phú'], ['Province', 'TP.HCM'], ['District', 'Tân Phú'], ['Ward', 'Phú Thọ Hòa'], ['Address', '1 Lũy Bán Bích'], ['Latitude', '10.7769'], ['Longitude', '106.6309'], ['Sales channel ID', 'sc_1'], ['Region ID', 'rg_1']].forEach(([l, v]) => fill(l, v));
    backend.on('POST /system/local-market/clusters', fail(409, 'CONFLICT', 'A live cluster already uses this code'));
    fireEvent.click(screen.getByRole('button', { name: 'Create cluster' }));
    expect((await screen.findAllByText('A live cluster already uses this code')).length).toBeGreaterThan(0);
    expect(backend.last('POST /system/local-market/clusters').body).toEqual({
      code: 'tan-phu', name: 'Chợ Tân Phú', province: 'TP.HCM', district: 'Tân Phú', ward: 'Phú Thọ Hòa', addressLine: '1 Lũy Bán Bích', latitude: 10.7769, longitude: 106.6309, salesChannelId: 'sc_1', regionId: 'rg_1',
    });
  });
});
