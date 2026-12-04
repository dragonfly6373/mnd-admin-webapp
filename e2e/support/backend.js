// A fake backend inside the browser: every request to /api/* is answered here, never sent to a server.
// Bodies follow the backend envelope `{ data, meta, errors }`, like src/app/testing/render-app.jsx (Vitest).
import { createRequire } from 'node:module';
import { test as base, expect } from '@playwright/test';

const LATER = () => new Date(Date.now() + 15 * 60 * 1000).toISOString();

/** Every store permission code the backend knows (`StorePermission` at d03e7fa; keep in step with render-app.jsx). */
export const ALL_STORE_PERMISSIONS = Object.freeze([
  'store.roles.manage', 'store.roles.grant', 'customer.groups.manage', 'fulfillment.warehouse',
  'fulfillment.self_delivery', 'fulfillment.risk_clearance', 'feedback.moderate', 'feedback.surveys.manage',
  'feedback.ideas.manage', 'payment.manage', 'payment.read', 'store.settings.manage', 'order.read',
  'customer.contact.read', 'store.sales_channels.manage', 'catalog.read', 'catalog.manage', 'inventory.read',
  'inventory.manage', 'customer.read', 'booking.read', 'booking.manage', 'localmarket.read', 'localmarket.manage',
  'pricing.manage', 'promotion.manage', 'order.manage', 'store.api_keys.manage',
]);

/** GET /iam/me body (backend E02-T17) for the given store IDs, each with every store permission. */
export const meResponse = (storeIds = ['s1'], { platformPermissions = [], mfaEnabled = false } = {}) => ({
  authIdentityId: 'i1',
  userId: 'u1',
  email: 'staff@example.test',
  phoneVerified: true,
  mfaEnabled,
  platformPermissions,
  stores: storeIds.map((storeId) => ({ storeId, permissions: ALL_STORE_PERMISSIONS })),
});

/** GET /stores/{id} body (backend E03-T10; `kind` E03-T15: 'standard' or 'market_stall'). */
export const storeSummary = (storeId, { name = `Store ${storeId.toUpperCase()}`, kind = 'standard' } = {}) => ({ storeId, name, defaultCurrencyCode: 'VND', kind });

const envelope = (status, data, errors = []) => ({
  status,
  contentType: 'application/json',
  body: JSON.stringify({ data, meta: null, errors }),
});
export const ok = (data) => envelope(200, data);
export const fail = (status, code, message) => envelope(status, null, [{ code, message }]);
/** A list answer with the pagination `meta` the backend sends (like `paged` in render-app.jsx). */
export const paged = (rows, total = rows.length, page = 0, limit = 20) => ({
  status: 200,
  contentType: 'application/json',
  body: JSON.stringify({ data: rows, meta: { total, page, limit, cursor: null }, errors: [] }),
});

/**
 * `backend.on('GET /iam/me', response)` sets the answer for "METHOD /path" (a value or a function of the request).
 * Unanswered calls get a 404 and are recorded; the fixture fails the test if any happened.
 */
async function installBackend(page) {
  const handlers = new Map();
  const calls = [];
  const unexpected = [];
  // Only the API path: Vite serves source modules such as /src/common/api/*.js, which must load normally.
  await page.route((url) => /^\/api(\/|$)/.test(url.pathname), async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^\/api/, '');
    const key = `${request.method()} ${path}`;
    calls.push(key);
    const handler = handlers.get(key);
    if (!handler) {
      unexpected.push(key);
      return route.fulfill(fail(404, 'NOT_FOUND', `e2e stub: no answer for ${key}`));
    }
    return route.fulfill(typeof handler === 'function' ? await handler(request) : handler);
  });
  return {
    calls,
    unexpected,
    on(key, response) {
      handlers.set(key, response);
      return this;
    },
    /**
     * A signed-in identity with these stores: login, /iam/me and a summary per store. `options.storeKinds` maps a
     * store ID to its summary `kind` (default 'standard'); the rest goes to `meResponse`.
     */
    signedInWith(storeIds, { storeKinds = {}, ...options } = {}) {
      this.on('POST /auth/login', ok({
        state: 'AUTHENTICATED', authIdentityId: 'i1', provider: 'oidc', challengeToken: null,
        sessionToken: 'session-1', sessionExpiresAt: LATER(), deviceToken: null, phoneVerificationRequired: false,
      }));
      this.on('GET /iam/me', ok(meResponse(storeIds, options)));
      for (const id of storeIds) this.on(`GET /stores/${id}`, ok(storeSummary(id, { kind: storeKinds[id] })));
      return this;
    },
  };
}

const axeSource = createRequire(import.meta.url).resolve('axe-core/axe.min.js');

export const test = base.extend({
  backend: async ({ page }, use) => {
    const backend = await installBackend(page);
    await use(backend);
    expect(backend.unexpected, 'API calls the e2e stub did not answer').toEqual([]);
  },
});
export { expect };

/** Signs in through the dev-only "paste an ID token" form and waits for the dashboard. */
export async function signIn(page, token = 'id-token') {
  await page.goto('/');
  await page.getByLabel(/^OIDC ID token/).fill(token);
  await page.getByRole('button', { name: 'Sign in with token' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();
}

/** Opens a main-navigation link, through the "Menu" toggle on phone width. */
export async function openNav(page, name) {
  const menu = page.getByRole('button', { name: 'Menu' });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name, exact: true }).click();
}

/** The page does not scroll sideways: nothing is wider than the viewport. */
export async function noSidewaysScroll(page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, 'sideways page scroll in px').toBeLessThanOrEqual(0);
}

/**
 * Runs axe-core in the real browser (unlike jsdom, it can check colour contrast). Returns the violations,
 * reduced to what a failure message needs.
 */
export async function axeViolations(page, { include } = {}) {
  await page.addScriptTag({ path: axeSource });
  const violations = await page.evaluate(async (context) => {
    const result = await window.axe.run(context ?? document);
    return result.violations;
  }, include ? { include: [include] } : null);
  return violations.map((v) => ({ id: v.id, impact: v.impact, targets: v.nodes.map((n) => n.target.join(' ')) }));
}

/** The list screens offer a saved view (TASK-037): answer its read with "nothing saved" for the entity keys a spec opens. */
export const noSavedView = (backend, ...entities) => {
  for (const entity of entities) backend.on(`GET /system/ui/views/${entity}`, ok({ key: entity, name: 'default', source: 'none', configuration: null, updatedAt: null }));
};
