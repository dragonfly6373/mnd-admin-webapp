// Slot markdown rules (TASK-028 slice 1) through the real app, against backend E05-T09 (`SlotMarkdownController`).
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, meResponse, ok, paged, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const SETTINGS = { storeId: 's1', name: 'Store S1', defaultCurrencyCode: 'VND', supportedCurrencies: [{ code: 'VND', precision: 0 }], supportedLocales: ['vi-VN'] };
const RULE = {
  id: 'r1', storeId: 's1', name: 'Late court', resourceKinds: ['FACILITY'], resourceIds: null, weekdays: [1, 2, 3, 4, 5], windowStart: '17:00:00', windowEnd: '22:00:00', validFrom: null, validTo: null,
  currencyCode: null, floorAmount: null, excludesPromotions: false, priority: 1, status: 'active', version: 4,
  tiers: [{ id: 't1', minMinutesToStart: 0, maxMinutesToStart: 120, maxOccupancyBp: null, discountBp: 2000, multiplierBp: 10000 }],
};
const BASE = '/stores/s1/pricing/slot-markdown-rules';

beforeEach(() => localStorage.clear());
afterEach(cleanup);
const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);

async function at(path, me = meResponse()) {
  const view = renderApp({ path, me });
  view.backend.on('POST /auth/login', sessionLogin());
  view.backend.fallback('GET /stores/s1/settings', ok(SETTINGS));
  await pasteIdToken();
  return view;
}

describe('slot markdown rules', () => {
  it('lists rules with their tiers and previews a price', { timeout: 20000 }, async () => {
    const { backend, container } = await at('/pricing/slot-markdown');
    backend.fallback(`GET ${BASE}`, paged([RULE], 1));
    expect(await screen.findByRole('link', { name: 'Late court' }, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText('0–120 min before: 20% off')).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
    backend.on(`POST ${BASE}/preview`, ok({ amount: 160000, currencyCode: 'VND', currencyPrecision: 0, source: 'MARKDOWN', ruleId: 'r1', discountBp: 2000, multiplierBp: 10000, occupancyBp: 0, excludesPromotions: false, nextChangeAt: null }));
    fireEvent.change(screen.getByLabelText('Resource ID'), { target: { value: 'res1' } });
    fireEvent.change(screen.getByLabelText('Slot starts'), { target: { value: '2026-12-05T18:00' } });
    fireEvent.change(screen.getByLabelText('Base price'), { target: { value: '200000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Show price' }));
    expect(await screen.findByText('A markdown rule')).toBeTruthy();
    const body = backend.last(`POST ${BASE}/preview`).body;
    expect(body).toMatchObject({ resourceId: 'res1', resourceKind: 'FACILITY', occupancyBp: 0, baseAmount: '200000', currencyCode: 'VND', currencyPrecision: 0 });
    expect(body.slotStartsAt).toMatch(/Z$/);
  });

  it('replaces a rule with its version on screen', { timeout: 20000 }, async () => {
    const { backend } = await at('/pricing/slot-markdown/r1');
    backend.fallback(`GET ${BASE}/r1`, ok(RULE));
    backend.on(`PATCH ${BASE}/r1`, ok({ ...RULE, name: 'Later court', version: 5 }));
    const name = await screen.findByLabelText(/^Name/, {}, { timeout: 5000 });
    fireEvent.change(name, { target: { value: 'Later court' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await toast('Rule saved')).toBeTruthy();
    const sent = backend.last(`PATCH ${BASE}/r1`).body;
    expect(sent).toMatchObject({ name: 'Later court', version: 4, windowStart: '17:00', status: 'active' });
    expect(sent.tiers).toEqual([{ minMinutesToStart: 0, maxMinutesToStart: 120, maxOccupancyBp: null, discountBp: 2000, multiplierBp: null }]);
  });

  it('shows a stale version as a conflict', { timeout: 20000 }, async () => {
    const { backend } = await at('/pricing/slot-markdown/r1');
    backend.fallback(`GET ${BASE}/r1`, ok(RULE));
    backend.on(`PATCH ${BASE}/r1`, fail(409, 'CONFLICT', 'The rule was changed by someone else; reload it'));
    fireEvent.change(await screen.findByLabelText(/^Name/, {}, { timeout: 5000 }), { target: { value: 'X' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('The rule changed.')).toBeTruthy();
  });

  it('creates a rule from the form and deletes one after asking', { timeout: 30000 }, async () => {
    const { backend } = await at('/pricing/slot-markdown/new');
    backend.on(`POST ${BASE}`, ok(RULE));
    backend.fallback(`GET ${BASE}/r1`, ok(RULE));
    fireEvent.change(await screen.findByLabelText(/^Name/, {}, { timeout: 5000 }), { target: { value: 'Late court' } });
    fireEvent.change(screen.getByLabelText(/Tier 1: discount/), { target: { value: '20' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create rule' }));
    expect(await toast('Rule created')).toBeTruthy();
    expect(backend.last(`POST ${BASE}`).body.tiers[0]).toMatchObject({ discountBp: 2000, minMinutesToStart: 0, maxMinutesToStart: null });
  });

  it('deletes a rule after a confirmation', { timeout: 20000 }, async () => {
    const { backend } = await at('/pricing/slot-markdown');
    backend.fallback(`GET ${BASE}`, paged([RULE], 1));
    backend.on(`DELETE ${BASE}/r1`, ok(null));
    fireEvent.click(await screen.findByRole('button', { name: 'Actions for rule Late court' }, { timeout: 5000 }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete' }));
    expect(await toast('Rule deleted')).toBeTruthy();
    expect(backend.calls.some((c) => c.key === `DELETE ${BASE}/r1`)).toBe(true);
  });
});
