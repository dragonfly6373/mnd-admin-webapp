// Survey authoring (TASK-034, user decision 2026-12-03), slice 1: create a draft (scratch or from a template) and edit
// the settings, in a store and on the platform. Backend E16-T08/E16-T10/E16-T15.
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, meResponse, ok, pasteIdToken, renderApp, sessionLogin } from './testing/render-app.jsx';

const SETTINGS = { storeId: 's1', name: 'Store S1', defaultCurrencyCode: 'VND', supportedCurrencies: [{ code: 'VND', precision: 0 }], supportedLocales: ['vi-VN'] };
const DRAFT = {
  id: 'sv9', storeId: 's1', name: 'Fresh', trigger: 'post_delivery', status: 'draft', open: false, closedReason: 'draft', samplingRate: 1, fatigueDays: 30,
  invitationTtlDays: 14, opensAt: null, closesAt: null, maxResponses: null, responseCount: 0, currentVersion: null, version: 1,
  createdAt: '2026-12-03T10:00:00Z', updatedAt: '2026-12-03T10:00:00Z', scopeType: 'store', audience: 'customer', periodDays: null, current: null, versions: [],
};
const TEMPLATES = { data: [
  { code: 'nps_basic', version: 2, name: 'Basic NPS', description: 'One NPS question.', status: 'active', respondentMode: 'identified', defaultLocale: 'vi', questions: [{ key: 'nps', type: 'nps', label: { vi: 'Giới thiệu?' } }], profileFields: [], profilePlacement: 'first', retiredAt: null },
  { code: 'nps_basic', version: 1, name: 'Basic NPS', status: 'retired', respondentMode: 'identified', defaultLocale: 'vi', questions: [], profileFields: [], retiredAt: '2026-11-01T00:00:00Z' },
] };

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const toast = (text) => within(screen.getByRole('region', { name: 'Notifications' })).findByText(text);

async function at(path, { me = meResponse(), platform = false } = {}) {
  const view = renderApp({ path, me: platform ? meResponse({ stores: [], platformPermissions: ['platform.feedback.surveys.manage'], mfaEnabled: true }) : me });
  view.backend.on('POST /auth/login', sessionLogin());
  view.backend.fallback('GET /stores/s1/settings', ok(SETTINGS));
  await pasteIdToken();
  return view;
}

describe('survey authoring, slice 1', () => {
  it('creates a draft from scratch with the typed settings', { timeout: 20000 }, async () => {
    const { backend, container } = await at('/feedback/surveys/new');
    backend.fallback('GET /stores/s1/feedback/survey-templates', ok(TEMPLATES));
    backend.on('POST /stores/s1/feedback/surveys', ok(DRAFT));
    backend.fallback('GET /stores/s1/feedback/surveys/sv9', ok(DRAFT));
    fireEvent.click(await screen.findByLabelText('From scratch', {}, { timeout: 5000 }));
    fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: 'Fresh' } });
    fireEvent.change(screen.getByLabelText('Response limit'), { target: { value: '100' } });
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Create draft' }));
    expect(await toast('Draft survey created')).toBeTruthy();
    expect(backend.last('POST /stores/s1/feedback/surveys').body).toEqual({ name: 'Fresh', trigger: 'post_delivery', samplingRate: 1, fatigueDays: 30, invitationTtlDays: 14, maxResponses: 100 });
  });

  it('shows the field checks before sending', { timeout: 20000 }, async () => {
    const { backend } = await at('/feedback/surveys/new');
    backend.fallback('GET /stores/s1/feedback/survey-templates', ok(TEMPLATES));
    fireEvent.click(await screen.findByLabelText('From scratch', {}, { timeout: 5000 }));
    fireEvent.click(await screen.findByRole('button', { name: 'Create draft' }));
    expect(await screen.findByText(/Enter a name of 1 to 150/)).toBeTruthy();
    expect(backend.last('POST /stores/s1/feedback/surveys')).toBeUndefined();
  });

  it('copies the newest active template version', { timeout: 20000 }, async () => {
    const { backend } = await at('/feedback/surveys/new');
    backend.fallback('GET /stores/s1/feedback/survey-templates', ok(TEMPLATES));
    backend.on('POST /stores/s1/feedback/surveys/from-template', ok({ survey: DRAFT, template: TEMPLATES.data[0] }));
    backend.fallback('GET /stores/s1/feedback/surveys/sv9', ok(DRAFT));
    expect(await screen.findByText(/1 questions, Identified respondents/, {}, { timeout: 5000 })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Create draft from template' }));
    expect(await toast('Draft survey created')).toBeTruthy();
    expect(backend.last('POST /stores/s1/feedback/surveys/from-template').body).toEqual({ templateCode: 'nps_basic', templateVersion: 2, trigger: 'post_delivery' });
  });

  it('locks the form after an unknown outcome and says to check the list', { timeout: 20000 }, async () => {
    const { backend } = await at('/feedback/surveys/new');
    backend.fallback('GET /stores/s1/feedback/survey-templates', ok(TEMPLATES));
    backend.on('POST /stores/s1/feedback/surveys', fail(503, 'UNAVAILABLE', 'down'));
    fireEvent.click(await screen.findByLabelText('From scratch', {}, { timeout: 5000 }));
    fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: 'Fresh' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create draft' }));
    expect(await screen.findByText(/creating it again could make a second draft/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Check the survey list' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Create draft' })).toBeNull();
  });

  it('creates a platform survey for store staff', { timeout: 20000 }, async () => {
    const { backend } = await at('/system/feedback/surveys/new', { platform: true });
    backend.on('POST /system/feedback/surveys', ok({ ...DRAFT, id: 'p1', storeId: null, scopeType: 'platform', audience: 'store_staff', trigger: 'periodic', periodDays: 30 }));
    backend.fallback('GET /system/feedback/surveys/p1', ok({ ...DRAFT, id: 'p1', storeId: null, scopeType: 'platform', audience: 'store_staff', trigger: 'periodic', periodDays: 30 }));
    fireEvent.change(await screen.findByLabelText('Audience', {}, { timeout: 5000 }), { target: { value: 'store_staff' } });
    fireEvent.change(screen.getByLabelText('When it is sent'), { target: { value: 'periodic' } });
    fireEvent.change(screen.getByLabelText(/^Repeats every/), { target: { value: '30' } });
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Staff check-in' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create draft' }));
    expect(await toast('Draft survey created')).toBeTruthy();
    expect(backend.last('POST /system/feedback/surveys').body).toMatchObject({ name: 'Staff check-in', trigger: 'periodic', audience: 'store_staff', periodDays: 30 });
  });

  it('edits settings with the version on screen and only the changed fields', { timeout: 20000 }, async () => {
    const { backend, container } = await at('/feedback/surveys/sv9');
    backend.fallback('GET /stores/s1/feedback/surveys/sv9', ok(DRAFT));
    backend.on('PATCH /stores/s1/feedback/surveys/sv9', ok({ ...DRAFT, name: 'Renamed', version: 2 }));
    fireEvent.click(await screen.findByRole('button', { name: 'Edit settings' }, { timeout: 5000 }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: 'Save settings' }).disabled).toBe(true);
    fireEvent.change(within(dialog).getByLabelText(/^Name/), { target: { value: 'Renamed' } });
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save settings' }));
    expect(await toast('Settings saved')).toBeTruthy();
    expect(backend.last('PATCH /stores/s1/feedback/surveys/sv9').body).toEqual({ version: 1, name: 'Renamed' });
  });

  it('closes the drawer and reloads when the settings version is stale (409)', { timeout: 20000 }, async () => {
    const { backend } = await at('/feedback/surveys/sv9');
    backend.fallback('GET /stores/s1/feedback/surveys/sv9', ok(DRAFT));
    backend.on('PATCH /stores/s1/feedback/surveys/sv9', fail(409, 'CONFLICT', 'The survey was changed; reload it and try again'));
    fireEvent.click(await screen.findByRole('button', { name: 'Edit settings' }, { timeout: 5000 }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/^Name/), { target: { value: 'Renamed' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save settings' }));
    expect(await toast('Settings not saved')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
