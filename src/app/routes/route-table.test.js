import { readFileSync } from 'node:fs';
import { matchRoutes } from 'react-router';
import { describe, expect, it } from 'vitest';
import { allRoutes, Layout, navigationFor, protectedRoutes, publicRoutes } from './route-table.js';
import { buildRoutes } from './router.jsx';

const routes = buildRoutes();
const sample = (path) => path.replace(/:id/g, 'x_1');

describe('route table', () => {
  it('every route has an explicit access rule and layout, and paths are unique', () => {
    for (const entry of allRoutes) {
      expect(entry.access?.kind, entry.path).toMatch(/^(public|session|store|platform|any)$/);
      expect(Object.values(Layout), entry.path).toContain(entry.layout);
    }
    expect(new Set(allRoutes.map((r) => r.path)).size).toBe(allRoutes.length);
    expect(publicRoutes.every((r) => r.access.kind === 'public' && r.layout === Layout.PUBLIC)).toBe(true);
    expect(protectedRoutes.every((r) => r.access.kind !== 'public' && r.layout !== Layout.PUBLIC)).toBe(true);
  });

  it('every protected route is registered behind RequireSession, in its own layout', () => {
    for (const entry of protectedRoutes) {
      const matches = matchRoutes(routes, sample(entry.path));
      const leaf = matches?.at(-1)?.route;
      expect(leaf?.handle?.route, entry.path).toBe(entry);
      const chain = matches.map((m) => m.route.element?.type?.name).filter(Boolean);
      expect(chain, entry.path).toContain('RequireSession');
      expect(chain, entry.path).toContain('OperationalLayout');
      expect(chain.includes('SettingsLayout'), entry.path).toBe(entry.layout === Layout.SETTINGS);
    }
  });

  it('public routes are registered outside RequireSession', () => {
    for (const entry of publicRoutes) {
      const matches = matchRoutes(routes, entry.path);
      expect(matches, entry.path).not.toBeNull();
      expect(matches.map((m) => m.route.element?.type?.name)).not.toContain('RequireSession');
    }
  });

  it('areas the backend cannot serve to staff are marked unavailable with what tracks them (decision D2)', () => {
    const tracking = Object.fromEntries(protectedRoutes.filter((r) => r.unavailable).map((r) => [r.path, r.unavailable.request]));
    expect(tracking).toEqual({
      // TASK-011: claims follow backend E08-T04. Fulfillments and shipping reads exist (E09-T06), providers too (E09-T11).
      '/orders/:id/claims': 'ADMIN-REQ-2026-11-17-admin-api-inventory §4; backend E08-T04',
      // TASK-012: staff payment reads exist per order only (the order's Payments tab); no blockchain views.
      '/payments/collections': 'ADMIN-REQ-2026-11-17-admin-api-inventory §5 (not in backend E07-T12)',
      '/payments/captures': 'ADMIN-REQ-2026-11-17-admin-api-inventory §5 (not in backend E07-T12)',
      '/payments/refunds': 'ADMIN-REQ-2026-11-17-admin-api-inventory §5 (not in backend E07-T12)',
      '/payments/blockchain-transactions': 'ADMIN-REQ-2026-11-17-admin-api-inventory §5',
    });
  });
});

describe('navigationFor', () => {
  const paths = (sections) => sections.flatMap((s) => s.items.map((i) => i.path));

  it('lists unverified routes but never unavailable or detail routes', () => {
    const nav = paths(navigationFor(() => 'unverified'));
    expect(nav).toContain('/orders');
    expect(nav).toContain('/settings/regions');
    expect(nav).toContain('/inventory/stock-levels'); // TASK-007: staff inventory routes exist (backend E04-T09)
    expect(nav).toContain('/settings/api-keys'); // TASK-043: backend E02-T19
    expect(nav).not.toContain('/orders/:id');
    expect(nav).not.toContain('/fulfillments/:id');
    expect(nav).toContain('/fulfillments'); // TASK-011: backend E09-T06
    expect(nav).toContain('/payments/reconciliation'); // TASK-046: backend E07-T34
    expect(nav).toContain('/returns'); // TASK-038
    expect(nav).not.toContain('/returns/:id');
    expect(nav).toContain('/fulfillments/providers'); // TASK-011: backend E09-T11
    expect(nav).toContain('/warehouse/stock'); // TASK-056: backend E12
    expect(nav).toContain('/warehouse/picking'); // TASK-057
    expect(nav).toContain('/warehouse/dispatch'); // TASK-058
    expect(nav).toContain('/warehouse/staff');
    expect(nav).not.toContain('/warehouse/fulfillments/:id');
  });

  it('drops denied routes, and empty sections disappear', () => {
    const nav = navigationFor((rule) => (rule.kind === 'store' ? 'denied' : 'allowed'));
    expect(paths(nav)).not.toContain('/orders');
    expect(paths(nav)).not.toContain('/customers/groups');
    expect(nav.every((s) => s.items.length > 0)).toBe(true);
  });

  it('limits to one layout for the settings sub-navigation', () => {
    expect(paths(navigationFor(() => 'allowed', Layout.SETTINGS, { storeKind: 'market_stall' }))).toEqual(['/settings/store', '/settings/regions', '/settings/sales-channels', '/settings/team', '/settings/customer-fields', '/settings/stall', '/settings/api-keys']);
  });

  it('lists a store-kind route only in a store of that kind (TASK-026)', () => {
    const settingsPaths = (options) => paths(navigationFor(() => 'allowed', Layout.SETTINGS, options));
    expect(settingsPaths({ storeKind: 'standard' })).not.toContain('/settings/stall');
    expect(settingsPaths({ storeKind: null })).not.toContain('/settings/stall');
    expect(settingsPaths()).not.toContain('/settings/stall');
    expect(settingsPaths({ storeKind: 'market_stall' })).toContain('/settings/stall');
    expect(settingsPaths({ storeKind: 'standard' })).toContain('/settings/store');
  });
});

describe('navigation icons', () => {
  const declared = new Set(
    // Vitest runs from the project root; jsdom's import.meta.url is not a file: URL.
    [...readFileSync('src/styles/icons.scss', 'utf8').matchAll(/"([a-z0-9-]+)"/g)].map((m) => m[1]),
  );

  it('every navigation entry has an icon that icons.scss declares', () => {
    for (const entry of protectedRoutes.filter((r) => r.nav)) {
      expect(entry.icon, entry.path).toBeTruthy();
      expect(declared.has(entry.icon), `${entry.path}: ${entry.icon}`).toBe(true);
    }
  });
});

