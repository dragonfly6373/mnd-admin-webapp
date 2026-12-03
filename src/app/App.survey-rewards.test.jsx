// Survey rewards (TASK-029, backend E05-T08 and E16-T20) through the real app: a store names a reward promotion for
// its survey, and a platform admin assigns promotions to a store.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, meResponse, ok, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const SETTINGS = { storeId: 's1', name: 'Store S1', defaultCurrencyCode: 'VND', supportedCurrencies: [{ code: 'VND', precision: 0 }], supportedLocales: ['vi-VN'] };
const SURVEY = {
  id: 'sv1', storeId: 's1', name: 'After delivery', trigger: 'post_delivery', status: 'active', open: true, closedReason: null,
  samplingRate: 1, fatigueDays: 30, invitationTtlDays: 14, opensAt: null, closesAt: null, maxResponses: null, responseCount: 0,
  currentVersion: 1, version: 5, createdAt: '2026-11-20T10:00:00Z', updatedAt: '2026-11-21T10:00:00Z', scopeType: 'store', audience: 'customer', periodDays: null,
  current: { version: 1, respondentMode: 'identified', defaultLocale: 'vi', questions: [], profileFields: [], publishedAt: '2026-11-21T10:00:00Z', profilePlacement: 'first' },
  versions: [],
};
const REWARD = 'GET /stores/s1/feedback/surveys/sv1/reward';
const PUT_REWARD = 'PUT /stores/s1/feedback/surveys/sv1/reward';
const ASSIGNED = { storeId: 's1', promotionId: 'promo_1', code: 'THANKS10', usageLimit: 100, used: 4, assignedAt: '2026-12-03T08:00:00Z' };
const PICK = 'GET /stores/s1/feedback/survey-reward-promotions';
const PICKED = { data: [{ promotionId: 'promo_1', code: 'THANKS10', usageLimit: 100, used: 4 }, { promotionId: 'promo_2', code: 'THANKS20', usageLimit: 50, used: 0 }] };
const LIST = 'GET /system/pricing/stores/s1/survey-reward-promotions';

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

describe('survey reward on a store survey', () => {
  it('names the reward with the settings version on screen and says what is not guaranteed', async () => {
    const { backend, container } = await at('/feedback/surveys/sv1');
    backend.fallback('GET /stores/s1/feedback/surveys/sv1', ok(SURVEY));
    backend.fallback(REWARD, ok({ version: 5, promotionId: null }));
    backend.fallback(PICK, ok(PICKED));
    const input = await screen.findByLabelText('Reward promotion', {}, { timeout: 5000 });
    expect(within(input).getByRole('option', { name: 'THANKS10 (4 of 100 used)' })).toBeTruthy();
    expect(screen.getByText('No reward is set for this survey.')).toBeTruthy();
    expect(screen.getByText(/A cancelled order gives the use back; a refund does not/)).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
    backend.on(PUT_REWARD, ok({ version: 6, promotionId: 'promo_1' }));
    fireEvent.change(input, { target: { value: 'promo_1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save reward' }));
    expect(await toast('Reward saved')).toBeTruthy();
    expect(backend.last(PUT_REWARD).body).toEqual({ version: 5, promotionId: 'promo_1' });
    expect(await screen.findByText('promo_1')).toBeTruthy();
  });

  it('clears the reward with null', async () => {
    const { backend } = await at('/feedback/surveys/sv1');
    backend.fallback('GET /stores/s1/feedback/surveys/sv1', ok(SURVEY));
    backend.fallback(REWARD, ok({ version: 5, promotionId: 'promo_1' }));
    backend.fallback(PICK, ok(PICKED));
    backend.on(PUT_REWARD, ok({ version: 6, promotionId: null }));
    fireEvent.click(await screen.findByRole('button', { name: 'Remove reward' }, { timeout: 5000 }));
    fireEvent.click(screen.getByRole('button', { name: 'Save reward' }));
    expect(await toast('Reward removed')).toBeTruthy();
    expect(backend.last(PUT_REWARD).body).toEqual({ version: 5, promotionId: null });
  });

  it('falls back to a typed ID when the assigned list cannot be read, and shows the backend reason (400)', async () => {
    const { backend } = await at('/feedback/surveys/sv1');
    backend.fallback('GET /stores/s1/feedback/surveys/sv1', ok(SURVEY));
    backend.fallback(REWARD, ok({ version: 5, promotionId: null }));
    backend.fallback(PICK, fail(404, 'NOT_FOUND', 'Surveys are off'));
    backend.on(PUT_REWARD, fail(400, 'VALIDATION_FAILED', 'promotionId: the promotion is not assigned to this store for survey rewards'));
    fireEvent.change(await screen.findByLabelText('Reward promotion ID', {}, { timeout: 5000 }), { target: { value: 'other' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save reward' }));
    expect(await screen.findByText(/not assigned to this store/)).toBeTruthy();
  });
});

describe('platform survey reward assignments', () => {
  const admin = () => meResponse({ stores: [], platformPermissions: ['platform.promotion.manage'], mfaEnabled: true });

  it('lists a store\'s assigned promotions, assigns and unassigns', async () => {
    const { backend, container } = await at('/system/pricing/survey-rewards?storeId=s1', admin());
    backend.on(LIST, ok([ASSIGNED]), ok([ASSIGNED, { ...ASSIGNED, promotionId: 'promo_2', code: 'THANKS20' }]), ok([]));
    expect(await screen.findByText('THANKS10', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText('4 / 100')).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);

    backend.on('PUT /system/pricing/stores/s1/survey-reward-promotions/promo_2', ok({ ...ASSIGNED, promotionId: 'promo_2', code: 'THANKS20' }));
    fireEvent.change(screen.getByLabelText('Promotion ID'), { target: { value: 'promo_2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Assign to store' }));
    expect(await toast('Promotion assigned')).toBeTruthy();
    expect(await screen.findByText('THANKS20')).toBeTruthy();

    backend.on('DELETE /system/pricing/stores/s1/survey-reward-promotions/promo_1', ok(null));
    fireEvent.click(screen.getAllByRole('button', { name: 'Unassign' })[0]);
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Unassign' }));
    expect(await toast('Promotion unassigned')).toBeTruthy();
    await waitFor(() => expect(screen.queryByText('THANKS20')).toBeNull());
    expect(await screen.findByText('Nothing assigned')).toBeTruthy();
  });

  it('shows why an assignment was refused', async () => {
    const { backend } = await at('/system/pricing/survey-rewards?storeId=s1', admin());
    backend.on(LIST, ok([]));
    backend.on('PUT /system/pricing/stores/s1/survey-reward-promotions/promo_9', fail(400, 'BAD_REQUEST', 'A survey reward promotion needs a usage limit, which is its budget'));
    fireEvent.change(await screen.findByLabelText('Promotion ID', {}, { timeout: 5000 }), { target: { value: 'promo_9' } });
    fireEvent.click(screen.getByRole('button', { name: 'Assign to store' }));
    expect(await screen.findByText(/needs a usage limit/)).toBeTruthy();
  });

  it('is denied without the platform promotion code', async () => {
    const { backend } = await at('/system/pricing/survey-rewards?storeId=s1');
    await screen.findByText(/access/i, {}, { timeout: 5000 });
    expect(backend.last(LIST)).toBeUndefined();
  });
});

describe('benchmarks', () => {
  const BENCH = 'GET /stores/s1/feedback/benchmarks';
  const MONTHS = { benchmarkKey: 'nps.overall', months: [
    { periodMonth: '2026-10-01', metric: 'nps', storeResponses: 31, storeScore: '42.50', percentiles: { storeCount: 8, p25: '30.00', p50: '40.00', p75: '55.00' } },
    { periodMonth: '2026-11-01', metric: 'nps', storeResponses: 12, storeScore: null, percentiles: { storeCount: 9, p25: '31.00', p50: '41.00', p75: '56.00' } },
  ] };

  it('links a benchmark question from the survey and shows the store score against the percentiles', async () => {
    const { backend, container } = await at('/feedback/surveys/sv1');
    const withKey = { ...SURVEY, current: { ...SURVEY.current, questions: [{ key: 'nps', type: 'nps', label: { vi: 'Giới thiệu?' }, required: true, options: null, page: 1, benchmarkKey: 'nps.overall' }] } };
    backend.fallback('GET /stores/s1/feedback/surveys/sv1', ok(withKey));
    backend.fallback(REWARD, ok({ version: 5, promotionId: null }));
    backend.fallback(PICK, ok({ data: [] }));
    const link = await screen.findByRole('link', { name: 'Compare with other stores' }, { timeout: 5000 });
    expect(link.getAttribute('href')).toBe('/feedback/benchmarks?benchmarkKey=nps.overall');
    cleanup();

    const view = await at('/feedback/benchmarks?benchmarkKey=nps.overall');
    view.backend.fallback(BENCH, ok(MONTHS));
    expect(await screen.findByText('2026-10', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText('42.5')).toBeTruthy();
    expect(screen.getByText('In the middle half, at or above the median')).toBeTruthy();
    expect(screen.getByText('Needs 20 answers')).toBeTruthy();
    expect(view.backend.last(BENCH).url).toContain('benchmarkKey=nps.overall');
    expect(await axeViolations(view.container)).toEqual([]);
    void container;
  });

  it('says when nothing is published and shows the backend reason for a bad range', async () => {
    const { backend } = await at('/feedback/benchmarks?benchmarkKey=csat.x');
    backend.fallback(BENCH, ok({ benchmarkKey: 'csat.x', months: [] }));
    expect(await screen.findByText('No benchmark for this key yet', {}, { timeout: 5000 })).toBeTruthy();
    backend.fallback(BENCH, fail(400, 'VALIDATION_FAILED', 'from, to: a range of 1 to 24 months'));
    fireEvent.change(screen.getByLabelText('From day'), { target: { value: '2020-01-01' } });
    expect(await screen.findByText(/range of 1 to 24 months/)).toBeTruthy();
  });
});
