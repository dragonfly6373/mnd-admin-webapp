// Store surveys, slice 1 (TASK-029) through the real app, against backend E16-T08 (`StoreSurveyController`):
// the list, one survey with its current version, and the pause, resume and close moves with the settings version.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, meResponse, ok, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const SETTINGS = { storeId: 's1', name: 'Store S1', defaultCurrencyCode: 'VND', supportedCurrencies: [{ code: 'VND', precision: 0 }], supportedLocales: ['vi-VN'] };
const LINE = { id: 'sv1', name: 'After delivery', trigger: 'post_delivery', status: 'active', currentVersion: 2, closesAt: null, createdAt: '2026-11-20T10:00:00Z', audience: 'customer' };
const LIST = { data: [LINE], total: 1, page: 0, limit: 20 };
const DETAIL = {
  id: 'sv1', storeId: 's1', name: 'After delivery', trigger: 'post_delivery', status: 'active', open: true, closedReason: null,
  samplingRate: 1, fatigueDays: 30, invitationTtlDays: 14, opensAt: null, closesAt: null, maxResponses: null, responseCount: 12,
  currentVersion: 2, version: 5, createdAt: '2026-11-20T10:00:00Z', updatedAt: '2026-11-21T10:00:00Z', scopeType: 'store', audience: 'customer', periodDays: null,
  current: {
    version: 2, respondentMode: 'identified', defaultLocale: 'vi',
    questions: [
      { key: 'nps', type: 'nps', label: { vi: 'Bạn có giới thiệu cửa hàng không?' }, required: true, options: null, page: 1 },
      { key: 'why', type: 'single_choice', label: { vi: 'Lý do chính' }, required: false, options: [{ key: 'a', label: { vi: 'Giá' } }, { key: 'b', label: { vi: 'Giao hàng' } }], page: 1 },
    ],
    profileFields: [{ field: 'age', requirement: 'optional' }], publishedAt: '2026-11-21T10:00:00Z', profilePlacement: 'first',
  },
  versions: [{ version: 2, respondentMode: 'identified', publishedAt: '2026-11-21T10:00:00Z' }, { version: 1, respondentMode: 'identified', publishedAt: '2026-11-20T11:00:00Z' }],
};

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);

async function at(path, { me = meResponse() } = {}) {
  const view = renderApp({ path, me });
  view.backend.on('POST /auth/login', sessionLogin());
  view.backend.fallback('GET /stores/s1/settings', ok(SETTINGS));
  await pasteIdToken();
  return view;
}

describe('store surveys (TASK-029 slice 1)', () => {
  it('lists the surveys with their status and links to each', async () => {
    const { backend, container } = await at('/feedback/surveys');
    backend.fallback('GET /stores/s1/feedback/surveys', ok(LIST));
    const link = await screen.findByRole('link', { name: 'After delivery' }, { timeout: 5000 });
    expect(link.getAttribute('href')).toBe('/feedback/surveys/sv1');
    expect(screen.getByText('Active')).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('explains that surveys may be switched off (404) instead of a generic error', async () => {
    const { backend } = await at('/feedback/surveys');
    backend.fallback('GET /stores/s1/feedback/surveys', fail(404, 'NOT_FOUND', 'Not found'));
    expect(await screen.findByText('Surveys are not available', {}, { timeout: 5000 })).toBeTruthy();
  });

  it('shows the survey, its current questions and the version history', async () => {
    const { backend, container } = await at('/feedback/surveys/sv1');
    backend.fallback('GET /stores/s1/feedback/surveys/sv1', ok(DETAIL));
    expect(await screen.findByText('Bạn có giới thiệu cửa hàng không?', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText('Giá · Giao hàng')).toBeTruthy();
    expect(screen.getByText('Taking answers')).toBeTruthy();
    expect(screen.getByRole('table', { name: 'Published versions' })).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('pauses the survey with the settings version on screen', { timeout: 20000 }, async () => {
    const { backend } = await at('/feedback/surveys/sv1');
    backend.fallback('GET /stores/s1/feedback/surveys/sv1', ok(DETAIL));
    backend.on('POST /stores/s1/feedback/surveys/sv1/status', ok({ ...DETAIL, status: 'paused', open: false, closedReason: 'paused', version: 6 }));
    fireEvent.click(await screen.findByRole('button', { name: 'Pause' }, { timeout: 5000 }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Pause' }));
    expect(await toast('Survey paused')).toBeTruthy();
    expect(backend.last('POST /stores/s1/feedback/surveys/sv1/status').body).toEqual({ version: 5, status: 'paused' });
    expect(await screen.findByText('It is paused.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Resume' })).toBeTruthy();
  });

  it('reloads and explains a stale version (409)', { timeout: 20000 }, async () => {
    const { backend } = await at('/feedback/surveys/sv1');
    backend.fallback('GET /stores/s1/feedback/surveys/sv1', ok(DETAIL));
    backend.on('POST /stores/s1/feedback/surveys/sv1/status', fail(409, 'CONFLICT', 'The survey was changed; reload it and try again'));
    fireEvent.click(await screen.findByRole('button', { name: 'Close for good' }, { timeout: 5000 }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Closing is final/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close for good' }));
    expect(await toast('Survey not changed')).toBeTruthy();
    await waitFor(() => expect(backend.calls.filter((c) => c.key === 'GET /stores/s1/feedback/surveys/sv1').length).toBeGreaterThan(1));
  });

  it('offers no move for a draft or a closed survey', async () => {
    const { backend } = await at('/feedback/surveys/sv1');
    backend.fallback('GET /stores/s1/feedback/surveys/sv1', ok({ ...DETAIL, status: 'closed', open: false, closedReason: 'closed' }));
    expect(await screen.findByText('A closed survey cannot be reopened.', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();
  });

  it('sends no request without feedback.surveys.manage', async () => {
    const { backend } = await at('/feedback/surveys', { me: meResponse({ stores: [{ storeId: 's1', permissions: ['feedback.moderate'] }] }) });
    expect(await screen.findByRole('heading', { name: "You don't have access to this page" }, { timeout: 5000 })).toBeTruthy();
    expect(backend.calls.some((c) => c.key === 'GET /stores/s1/feedback/surveys')).toBe(false);
  });
});

const RESULTS = {
  surveyId: 'sv1', surveyVersion: 2, respondentMode: 'confidential', from: null, to: null, suppressed: false, responseCount: 30, unauthenticatedCount: 0,
  questions: [
    { key: 'nps', type: 'nps', suppressed: false, answered: 30, nps: 42, csat: null, mean: null, distribution: [{ value: 'promoter', count: 20, suppressed: false }], textAnswers: null },
    { key: 'why', type: 'single_choice', suppressed: true, answered: null, nps: null, csat: null, mean: null, distribution: [], textAnswers: null },
  ],
  profile: [{ field: 'gender', buckets: [{ value: 'female', count: 12, suppressed: false }, { value: 'male', count: null, suppressed: true }] }],
  groups: [{ groupBy: 'channel', value: 'web', suppressed: false, responseCount: 20, questions: [{ key: 'nps', type: 'nps', suppressed: false, answered: 20, nps: 50, distribution: [] }] },
    { groupBy: 'channel', value: 'pos', suppressed: true, responseCount: null, questions: [] }],
  trend: [{ periodStart: '2026-11-23', suppressed: false, responseCount: 18, questions: [{ key: 'nps', type: 'nps', suppressed: false, answered: 18, nps: 30, distribution: [] }] },
    { periodStart: '2026-11-30', suppressed: true, responseCount: null, questions: [] }],
  comparison: { surveyId: 'sv1', surveyVersion: 1, respondentMode: 'confidential', suppressed: true, responseCount: null, unauthenticatedCount: 0, questions: [], profile: [] },
};

describe('survey results (TASK-029 slice 2)', () => {
  it('shows the numbers, groups, trend and comparison and never a suppressed number', async () => {
    const { backend, container } = await at('/feedback/surveys/sv1/results?groupBy=channel&interval=week&compareVersion=1&includeFlagged=no');
    backend.fallback('GET /stores/s1/feedback/surveys/sv1', ok(DETAIL));
    backend.fallback('GET /stores/s1/feedback/surveys/sv1/results', ok(RESULTS));
    expect(await screen.findByText('NPS 42', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getAllByText('Hidden: too few answers').length).toBeGreaterThan(2);
    expect(screen.getByText('channel: web')).toBeTruthy();
    expect(screen.getByText('NPS 50')).toBeTruthy();
    expect(screen.getByText('Compared with version 1')).toBeTruthy();
    const call = backend.last('GET /stores/s1/feedback/surveys/sv1/results');
    const query = Object.fromEntries(new URL(call.url, 'http://x').searchParams);
    expect(query).toMatchObject({ groupBy: 'channel', interval: 'week', compareVersion: '1', includeFlagged: 'false' });
    expect(await axeViolations(container)).toEqual([]);
  });

  it('explains a refusal of the filters instead of a generic error', async () => {
    const { backend } = await at('/feedback/surveys/sv1/results?groupBy=city');
    backend.fallback('GET /stores/s1/feedback/surveys/sv1', ok(DETAIL));
    backend.fallback('GET /stores/s1/feedback/surveys/sv1/results', fail(400, 'VALIDATION_FAILED', 'groupBy: the version does not collect city'));
    expect(await screen.findByText(/does not collect city/, {}, { timeout: 5000 })).toBeTruthy();
  });
});

describe('survey exports (TASK-029 slice 3)', () => {
  it('downloads the CSV with the selected filters and reports a refusal in words', async () => {
    URL.createObjectURL = () => 'blob:x';
    URL.revokeObjectURL = () => {};
    const { backend } = await at('/feedback/surveys/sv1/results?version=2&from=2026-11-01');
    backend.fallback('GET /stores/s1/feedback/surveys/sv1', ok(DETAIL));
    backend.fallback('GET /stores/s1/feedback/surveys/sv1/results', ok(RESULTS));
    const button = await screen.findByRole('button', { name: 'Download results (CSV)' }, { timeout: 5000 });
    backend.fallback('GET /stores/s1/feedback/surveys/sv1/exports/aggregate.csv', () => new Response('﻿a,b\n', { status: 200, headers: { 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="agg.csv"' } }));
    fireEvent.click(button);
    expect(await toast('Export saved')).toBeTruthy();
    const url = backend.last('GET /stores/s1/feedback/surveys/sv1/exports/aggregate.csv').url;
    expect(url).toContain('version=2');
    expect(url).toContain('from=2026-11-01');
    backend.fallback('GET /stores/s1/feedback/surveys/sv1/exports/responses.csv', fail(400, 'VALIDATION_FAILED', 'export: more than 50000 responses'));
    fireEvent.click(screen.getByRole('button', { name: 'Download responses (CSV)' }));
    expect(await screen.findByText(/more than 50000 responses/, {}, { timeout: 5000 })).toBeTruthy();
  });
});

describe('survey targeting and public links (TASK-029 slice 4)', () => {
  const GROUPS = [{ id: 'g1', storeId: 's1', name: 'VIP buyers' }, { id: 'g2', storeId: 's1', name: 'Newsletter' }];

  it('saves the target with the settings version and a minimum order total', async () => {
    const { backend } = await at('/feedback/surveys/sv1');
    backend.fallback('GET /stores/s1/feedback/surveys/sv1', ok(DETAIL));
    backend.fallback('GET /stores/s1/feedback/surveys/sv1/target', ok({ version: 5, customerGroupIds: ['g1'], minOrderTotal: null }));
    backend.fallback('GET /customer-groups', ok(GROUPS));
    const vip = await screen.findByRole('checkbox', { name: 'VIP buyers' }, { timeout: 5000 });
    expect(vip.checked).toBe(true);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Newsletter' }));
    fireEvent.change(screen.getByLabelText('Minimum order total'), { target: { value: '100000' } });
    fireEvent.change(screen.getByLabelText('Currency'), { target: { value: 'vnd' } });
    backend.on('PUT /stores/s1/feedback/surveys/sv1/target', ok({ version: 6, customerGroupIds: ['g1', 'g2'], minOrderTotal: { amount: 100000, currencyCode: 'VND' } }));
    fireEvent.click(screen.getByRole('button', { name: 'Save target' }));
    expect(await toast('Target saved')).toBeTruthy();
    expect(backend.last('PUT /stores/s1/feedback/surveys/sv1/target').body).toEqual({ version: 5, customerGroupIds: ['g1', 'g2'], minOrderTotal: { amount: '100000', currencyCode: 'VND' } });
  });

  it('lists the public links of an always-on survey and disables one with its own version', async () => {
    const { backend } = await at('/feedback/surveys/sv1');
    backend.fallback('GET /stores/s1/feedback/surveys/sv1', ok({ ...DETAIL, trigger: 'always_on' }));
    backend.fallback('GET /stores/s1/feedback/surveys/sv1/target', ok({ version: 5, customerGroupIds: [], minOrderTotal: null }));
    backend.fallback('GET /customer-groups', ok(GROUPS));
    const channel = { id: 'c1', surveyId: 'sv1', code: 'table_1', label: 'Table card', slug: 'abc', path: '/s/abc', status: 'active', maxResponses: 50, responses: 7, version: 3, createdAt: '2026-11-22T10:00:00Z' };
    backend.fallback('GET /stores/s1/feedback/surveys/sv1/channels', ok({ data: [channel] }));
    expect(await screen.findByText('/s/abc', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText('7 / 50')).toBeTruthy();
    backend.on('PATCH /stores/s1/feedback/surveys/sv1/channels/c1', ok({ ...channel, status: 'disabled', version: 4 }));
    fireEvent.click(screen.getByRole('button', { name: 'Disable' }));
    await waitFor(() => expect(backend.last('PATCH /stores/s1/feedback/surveys/sv1/channels/c1')).toBeTruthy());
    expect(backend.last('PATCH /stores/s1/feedback/surveys/sv1/channels/c1').body).toEqual({ version: 3, status: 'disabled' });
  });
});
