// Platform survey management (TASK-033, backend E16-T10 and E16-T15 `PlatformSurveyController` and its twins): the store
// survey screens reused under /system/feedback/surveys, with the platform code and no store.
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { meResponse, ok, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const ROOT = '/system/feedback/surveys/p1';
const DETAIL = {
  id: 'p1', storeId: null, name: 'Staff check-in', trigger: 'periodic', status: 'active', open: true, closedReason: null,
  samplingRate: 1, fatigueDays: 30, invitationTtlDays: 14, opensAt: null, closesAt: null, maxResponses: null, responseCount: 3,
  currentVersion: 1, version: 4, createdAt: '2026-11-20T10:00:00Z', updatedAt: '2026-11-21T10:00:00Z', scopeType: 'platform', audience: 'staff', periodDays: 30,
  current: { version: 1, respondentMode: 'identified', defaultLocale: 'vi', questions: [{ key: 'nps', type: 'nps', label: { vi: 'Hài lòng?' }, required: true, options: null, page: 1 }], profileFields: [], publishedAt: '2026-11-21T10:00:00Z', profilePlacement: 'first' },
  versions: [{ version: 1, respondentMode: 'identified', publishedAt: '2026-11-21T10:00:00Z' }],
};
const admin = () => meResponse({ stores: [], platformPermissions: ['platform.feedback.surveys.manage'], mfaEnabled: true });

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);

async function at(path) {
  const view = renderApp({ path, me: admin() });
  view.backend.on('POST /auth/login', sessionLogin());
  view.backend.fallback(`GET ${ROOT}`, ok(DETAIL));
  await pasteIdToken();
  return view;
}

describe('platform survey screens', () => {
  it('shows the survey with platform links and no store-only cards', async () => {
    const { backend, container } = await at(ROOT);
    expect(await screen.findByText('Hài lòng?', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Results' }).getAttribute('href')).toBe(`${ROOT}/results`);
    expect(screen.getByRole('link', { name: 'Follow-ups' }).getAttribute('href')).toBe(`${ROOT}/follow-ups`);
    expect(screen.getByRole('link', { name: 'All surveys' }).getAttribute('href')).toBe('/system/feedback/surveys');
    expect(screen.queryByText('Reward')).toBeNull();
    expect(backend.calls.some((c) => c.url.includes('/stores/'))).toBe(false);
    expect(await axeViolations(container)).toEqual([]);
  });

  it('pauses it with the settings version', { timeout: 20000 }, async () => {
    const { backend } = await at(ROOT);
    backend.on(`POST ${ROOT}/status`, ok({ ...DETAIL, status: 'paused', open: false, closedReason: 'paused', version: 5 }));
    fireEvent.click(await screen.findByRole('button', { name: 'Pause' }, { timeout: 5000 }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Pause' }));
    expect(await toast('Survey paused')).toBeTruthy();
    expect(backend.last(`POST ${ROOT}/status`).body).toEqual({ version: 4, status: 'paused' });
  });

  it('reads the results and the follow-up queue from the platform routes', async () => {
    const { backend } = await at(`${ROOT}/follow-ups`);
    backend.fallback(`GET ${ROOT}/follow-ups`, ok({ data: [], total: 0, page: 0, limit: 20 }));
    backend.fallback(`GET ${ROOT}/follow-up-rules`, ok({ version: 4, rules: [] }));
    expect(await screen.findByRole('link', { name: 'Back to the survey' }, { timeout: 5000 })).toBeTruthy();
    expect(await screen.findByText(/follow-up rules|Follow-up rules/i, {}, { timeout: 5000 })).toBeTruthy();
    expect(backend.calls.some((c) => c.url.includes('/stores/'))).toBe(false);
  });

  it('lists responses and result links on the platform routes', async () => {
    const { backend } = await at(`${ROOT}/responses`);
    backend.fallback(`GET ${ROOT}/featured-answers`, ok({ data: [{ responseId: 'r1', questionKey: 'why', text: 'Giao nhanh', featuredAt: '2026-12-03T08:15:00Z' }] }));
    backend.fallback(`GET ${ROOT}/responses`, ok({ data: [{ id: 'r1', surveyVersion: 1, submittedOn: '2026-12-01', submittedAt: null, authenticated: true, answers: [], maskedContact: 'a***@example.com' }], suppressed: false, total: 1, page: 0, limit: 20 }));
    expect(await screen.findByText('a***@example.com', {}, { timeout: 5000 })).toBeTruthy();
    expect(await screen.findByText('Giao nhanh', {}, { timeout: 5000 })).toBeTruthy();
    expect(backend.calls.some((c) => c.url.includes('/stores/'))).toBe(false);
  });
});
