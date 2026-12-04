// Store-kind dependent access waits for the store summary (RULES lesson, run 26): while `kindPending` a store code
// does not count, so a market stall never sends a request it would be refused or shows a control it cannot use.
import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { meResponse, ok, pasteIdToken, renderApp, sessionLogin, storeSummary } from './testing/render-app.jsx';

const as = (...permissions) => meResponse({ stores: [{ storeId: 's1', permissions }] });
const keyOf = (calls, fragment) => calls.some((c) => c.key.includes(fragment));

beforeEach(() => localStorage.clear());
afterEach(cleanup);

/** Signs in at `path` with the store summary (`GET /stores/s1`) held until `release(kind)` is called. */
async function atHeld(path, me) {
  const view = renderApp({ path, me });
  const { backend } = view;
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  backend.on('GET /stores/s1', () => held.then((kind) => ok(storeSummary('s1', { kind }))));
  backend.on('POST /auth/login', sessionLogin());
  backend.fallback('GET /stores/s1/settings', ok({ storeId: 's1', name: 'Store S1', defaultCurrencyCode: 'VND', supportedCurrencies: [], supportedLocales: [], defaultRegionId: null, defaultSalesChannelId: null, defaultLocationId: null, reservationExpiryMinutes: 15, incomplete: false }));
  backend.fallback('GET /stores/s1/sales-channels', ok([]));
  backend.fallback('GET /stores/s1/publishable-keys', ok([]));
  backend.fallback('GET /stores/s1/stock-locations', new Response(JSON.stringify({ data: [], meta: { total: 0, page: 0, limit: 20, cursor: null }, errors: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
  await pasteIdToken();
  return { backend, release };
}

describe('store-kind access waits for kindPending', () => {
  it('API keys: no request while the kind loads, and none after it turns out to be a stall', async () => {
    const { backend, release } = await atHeld('/settings/api-keys', as('store.api_keys.manage'));
    expect(await screen.findByText('Loading API keys…', {}, { timeout: 5000 })).toBeTruthy();
    expect(keyOf(backend.calls, '/publishable-keys')).toBe(false);
    release('market_stall');
    expect(await screen.findByText('Not available for a market stall.', {}, { timeout: 5000 })).toBeTruthy();
    expect(keyOf(backend.calls, '/publishable-keys')).toBe(false);
  });

  it('API keys: a standard store reads the keys once the kind is known', async () => {
    const { backend, release } = await atHeld('/settings/api-keys', as('store.api_keys.manage'));
    expect(keyOf(backend.calls, '/publishable-keys')).toBe(false);
    release('standard');
    await waitFor(() => expect(keyOf(backend.calls, '/publishable-keys')).toBe(true), { timeout: 5000 });
  });

  it('sales channels: no "New sales channel" while the kind loads; a stall never gets it', async () => {
    const { release } = await atHeld('/settings/sales-channels', as('store.sales_channels.manage'));
    expect(await screen.findByText('View only.', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'New sales channel' })).toBeNull();
    release('market_stall');
    expect(await screen.findByText(/This store is a market stall/, {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'New sales channel' })).toBeNull();
  });

  it('sales channels: a standard store gets the button when the kind arrives', async () => {
    const { release } = await atHeld('/settings/sales-channels', as('store.sales_channels.manage'));
    await screen.findByText('View only.', {}, { timeout: 5000 });
    release('standard');
    expect((await screen.findAllByRole('button', { name: 'New sales channel' }, { timeout: 5000 })).length).toBeGreaterThan(0);
  });

  it('stock locations: no "New stock location" while the kind loads', async () => {
    const { release } = await atHeld('/inventory/locations', as('inventory.manage', 'inventory.read'));
    await screen.findByRole('table', { name: /Stock locations/ }, { timeout: 5000 });
    expect(screen.queryByRole('button', { name: 'New stock location' })).toBeNull();
    release('market_stall');
    expect(await screen.findByText(/This store is a market stall/, {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'New stock location' })).toBeNull();
  });
});
