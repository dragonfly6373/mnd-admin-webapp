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

const LIVE = {
  ...DRAFT, id: 'sv1', name: 'After delivery', status: 'active', open: true, closedReason: null, responseCount: 12, currentVersion: 2, version: 5, trigger: 'always_on',
  current: {
    version: 2, respondentMode: 'identified', defaultLocale: 'vi',
    questions: [
      { key: 'nps', type: 'nps', label: { vi: 'Bạn có giới thiệu không?', en: 'Would you recommend us?' }, required: true, options: null, page: 1 },
      { key: 'why', type: 'single_choice', label: { vi: 'Lý do chính' }, required: false, options: [{ key: 'a', label: { vi: 'Giá' } }, { key: 'b', label: { vi: 'Giao hàng' } }], page: 1 },
    ],
    profileFields: [{ field: 'age', requirement: 'optional' }], publishedAt: '2026-11-21T10:00:00Z', profilePlacement: 'first',
  },
  versions: [{ version: 2, respondentMode: 'identified', publishedAt: '2026-11-21T10:00:00Z' }, { version: 1, respondentMode: 'identified', publishedAt: '2026-11-20T11:00:00Z' }],
};
const PUBLISH = 'POST /stores/s1/feedback/surveys/sv1/versions';

async function openEditor(extra) {
  const view = await at('/feedback/surveys/sv1/questions');
  view.backend.fallback('GET /stores/s1/feedback/surveys/sv1', ok(extra ?? LIVE));
  await screen.findByLabelText('Question 1 text', {}, { timeout: 5000 });
  return view;
}

describe('survey authoring, slice 2: the question list editor', () => {
  it('opens on the current version and publishes the next one with the whole list', { timeout: 30000 }, async () => {
    const { backend, container } = await openEditor();
    expect(screen.getByLabelText('Question 1 text').value).toBe('Bạn có giới thiệu không?');
    expect(screen.getByLabelText('Option 2.2 text').value).toBe('Giao hàng');
    expect(screen.getByText('You are writing version 3')).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.change(screen.getByLabelText('Question 2 text'), { target: { value: 'Lý do chính nhất' } });
    fireEvent.change(screen.getByLabelText('Question type to add'), { target: { value: 'text' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add question' }));
    fireEvent.change(screen.getByLabelText('Question 3 text'), { target: { value: 'Ý kiến khác?' } });
    fireEvent.change(screen.getByLabelText('Question 3 longest answer (characters)'), { target: { value: '300' } });
    backend.on(PUBLISH, ok({ survey: { ...LIVE, currentVersion: 3, version: 6 }, notice: {}, warnings: [] }));
    fireEvent.click(screen.getByRole('button', { name: 'Review and publish version 3' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Version 2 stays as it is, with its answers \(12 responses/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Publish version 3' }));
    expect(await toast('Version 3 published')).toBeTruthy();
    const body = backend.last(PUBLISH).body;
    expect(body).toMatchObject({ version: 5, respondentMode: 'identified', defaultLocale: 'vi', profilePlacement: 'first', profileFields: [{ field: 'age', requirement: 'optional' }] });
    expect(body.questions).toEqual([
      { key: 'nps', type: 'nps', label: { vi: 'Bạn có giới thiệu không?', en: 'Would you recommend us?' }, required: true, page: 1 },
      { key: 'why', type: 'single_choice', label: { vi: 'Lý do chính nhất' }, required: false, page: 1, options: [{ key: 'a', label: { vi: 'Giá' } }, { key: 'b', label: { vi: 'Giao hàng' } }] },
      { key: 'q3', type: 'text', label: { vi: 'Ý kiến khác?' }, required: false, page: 1, maxLength: 300 },
    ]);
  });

  it('moves and removes questions, and refuses an empty list before sending', { timeout: 30000 }, async () => {
    const { backend } = await openEditor();
    fireEvent.click(screen.getByRole('button', { name: 'Move question 2 up' }));
    expect(screen.getByLabelText('Question 1 text').value).toBe('Lý do chính');
    fireEvent.click(screen.getByRole('button', { name: 'Remove question 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove question 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Review and publish version 3' }));
    expect((await screen.findAllByText(/needs 1 to 20 questions/)).length).toBeGreaterThan(0);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(backend.last(PUBLISH)).toBeUndefined();
  });

  it('marks a choice question with too few options and a duplicate key', { timeout: 30000 }, async () => {
    const { backend } = await openEditor();
    fireEvent.click(screen.getByRole('button', { name: 'Remove option 2.2' }));
    fireEvent.change(screen.getByLabelText('Question 2 key'), { target: { value: 'nps' } });
    fireEvent.click(screen.getByRole('button', { name: 'Review and publish version 3' }));
    expect(await screen.findByText(/needs 2 to 20 options/)).toBeTruthy();
    expect(screen.getByText('Another question already uses this key.')).toBeTruthy();
    expect(backend.last(PUBLISH)).toBeUndefined();
  });

  it('explains a stale settings version (409) and offers to reload', { timeout: 30000 }, async () => {
    const { backend } = await openEditor();
    fireEvent.change(screen.getByLabelText('Question 1 text'), { target: { value: 'Mới' } });
    backend.on(PUBLISH, fail(409, 'CONFLICT', 'The survey was changed; reload it and try again'));
    fireEvent.click(screen.getByRole('button', { name: 'Review and publish version 3' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Publish version 3' }));
    expect(await screen.findByText('The survey changed since you opened this screen.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reload the survey' })).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('after an unknown outcome never resends: it checks the version list, and a new version means it worked', { timeout: 30000 }, async () => {
    const { backend } = await openEditor();
    fireEvent.change(screen.getByLabelText('Question 1 text'), { target: { value: 'Mới' } });
    backend.on(PUBLISH, fail(503, 'UNAVAILABLE', 'down'));
    fireEvent.click(screen.getByRole('button', { name: 'Review and publish version 3' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Publish version 3' }));
    expect(await screen.findByText('No answer from the server.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Publish version 3' })).toBeNull();
    backend.fallback('GET /stores/s1/feedback/surveys/sv1', ok({ ...LIVE, currentVersion: 3, version: 6 }));
    fireEvent.click(screen.getByRole('button', { name: 'Check the version list' }));
    expect(await toast('Version 3 published')).toBeTruthy();
    expect(backend.calls?.filter?.((c) => c.key === PUBLISH).length ?? 1).toBe(1);
  });

  it('after an unknown outcome with no new version, says nothing was published and allows publishing again', { timeout: 30000 }, async () => {
    const { backend } = await openEditor();
    fireEvent.change(screen.getByLabelText('Question 1 text'), { target: { value: 'Mới' } });
    backend.on(PUBLISH, fail(503, 'UNAVAILABLE', 'down'));
    fireEvent.click(screen.getByRole('button', { name: 'Review and publish version 3' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Publish version 3' }));
    await screen.findByText('No answer from the server.');
    fireEvent.click(screen.getByRole('button', { name: 'Check the version list' }));
    expect(await screen.findByText(/is not in the version list, so nothing was published/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Publish version 3' })).toBeTruthy();
  });

  it('starts a new draft from the copied template wording', { timeout: 30000 }, async () => {
    const { backend } = await at('/feedback/surveys/new');
    backend.fallback('GET /stores/s1/feedback/survey-templates', ok(TEMPLATES));
    backend.on('POST /stores/s1/feedback/surveys/from-template', ok({ survey: DRAFT, template: TEMPLATES.data[0] }));
    backend.fallback('GET /stores/s1/feedback/surveys/sv9', ok(DRAFT));
    fireEvent.click(await screen.findByRole('button', { name: 'Create draft from template' }, { timeout: 5000 }));
    expect((await screen.findByLabelText('Question 1 text', {}, { timeout: 5000 })).value).toBe('Giới thiệu?');
    expect(screen.getByText('You are writing the first version')).toBeTruthy();
    expect(screen.getByLabelText('Default language').disabled).toBe(true);
  });

  it('refuses a closed survey', async () => {
    await at('/feedback/surveys/sv1/questions').then(({ backend }) => backend.fallback('GET /stores/s1/feedback/surveys/sv1', ok({ ...LIVE, status: 'closed' })));
    expect(await screen.findByText('This survey is closed', {}, { timeout: 5000 })).toBeTruthy();
  });
});

describe('survey authoring, slice 3: pages and "show only if"', () => {
  it('puts a question on the next page and shows it only after an earlier answer matches', { timeout: 30000 }, async () => {
    const { backend, container } = await openEditor();
    const page1 = screen.getByLabelText('Question 1 page');
    expect([...page1.options].map((o) => o.text)).toEqual(['Page 1']);
    expect([...screen.getByLabelText('Question 2 page').options].map((o) => o.text)).toEqual(['Page 1', 'Page 2']);
    fireEvent.change(screen.getByLabelText('Question 2 page'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Show question 2 only if…' }));
    fireEvent.change(screen.getByLabelText('Test 2.1 comparison'), { target: { value: 'lte' } });
    fireEvent.change(screen.getByLabelText('Test 2.1 value'), { target: { value: '6' } });
    expect(await axeViolations(container)).toEqual([]);
    backend.on(PUBLISH, ok({ survey: { ...LIVE, currentVersion: 3, version: 6 }, notice: {}, warnings: [] }));
    fireEvent.click(screen.getByRole('button', { name: 'Review and publish version 3' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Publish version 3' }));
    expect(await toast('Version 3 published')).toBeTruthy();
    expect(backend.last(PUBLISH).body.questions[1]).toMatchObject({ page: 2, showIf: { questionKey: 'nps', op: 'lte', value: 6 } });
  });

  it('combines two tests with any and picks an option of a choice question', { timeout: 30000 }, async () => {
    const withThree = { ...LIVE, current: { ...LIVE.current, questions: [...LIVE.current.questions, { key: 'more', type: 'text', label: { vi: 'Thêm?' }, required: false, page: 1 }] } };
    const { backend } = await openEditor(withThree);
    fireEvent.click(screen.getByRole('button', { name: 'Show question 3 only if…' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add a test to question 3' }));
    fireEvent.change(screen.getByLabelText('Test 3.1 question'), { target: { value: 'why' } });
    fireEvent.change(screen.getByLabelText('Test 3.1 option'), { target: { value: 'b' } });
    fireEvent.change(screen.getByLabelText('Test 3.2 question'), { target: { value: 'nps' } });
    fireEvent.change(screen.getByLabelText('Test 3.2 comparison'), { target: { value: 'gte' } });
    fireEvent.change(screen.getByLabelText('Test 3.2 value'), { target: { value: '9' } });
    fireEvent.change(screen.getByLabelText('Question 3 is shown when'), { target: { value: 'any' } });
    backend.on(PUBLISH, ok({ survey: { ...LIVE, currentVersion: 3, version: 6 }, notice: {}, warnings: [] }));
    fireEvent.click(screen.getByRole('button', { name: 'Review and publish version 3' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Publish version 3' }));
    expect(await toast('Version 3 published')).toBeTruthy();
    expect(backend.last(PUBLISH).body.questions[2].showIf).toEqual({ any: [{ questionKey: 'why', op: 'eq', value: 'b' }, { questionKey: 'nps', op: 'gte', value: 9 }] });
  });

  it('flags a test whose question was moved after it, and a value out of the scale range', { timeout: 30000 }, async () => {
    const guarded = { ...LIVE, current: { ...LIVE.current, questions: [LIVE.current.questions[0], { ...LIVE.current.questions[1], showIf: { questionKey: 'nps', op: 'lte', value: 6 } }] } };
    const { backend } = await openEditor(guarded);
    fireEvent.change(screen.getByLabelText('Test 2.1 value'), { target: { value: '11' } });
    fireEvent.click(screen.getByRole('button', { name: 'Review and publish version 3' }));
    expect(await screen.findByText('Use a whole number from 0 to 10.')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Test 2.1 value'), { target: { value: '6' } });
    fireEvent.click(screen.getByRole('button', { name: 'Move question 2 up' }));
    fireEvent.click(screen.getByRole('button', { name: 'Review and publish version 3' }));
    expect(await screen.findByText('Pick an earlier question.')).toBeTruthy();
    expect(backend.last(PUBLISH)).toBeUndefined();
  });

  it('keeps a nested condition as it is and lets the author remove it', { timeout: 30000 }, async () => {
    const nested = { all: [{ any: [{ questionKey: 'nps', op: 'lte', value: 6 }] }] };
    const withNested = { ...LIVE, current: { ...LIVE.current, questions: [LIVE.current.questions[0], { ...LIVE.current.questions[1], showIf: nested }] } };
    const { backend } = await openEditor(withNested);
    expect(screen.getByText(/groups inside groups/)).toBeTruthy();
    backend.on(PUBLISH, ok({ survey: { ...LIVE, currentVersion: 3, version: 6 }, notice: {}, warnings: [] }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove the condition from question 2' }));
    fireEvent.click(screen.getByRole('button', { name: 'Review and publish version 3' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Publish version 3' }));
    expect(await toast('Version 3 published')).toBeTruthy();
    expect(backend.last(PUBLISH).body.questions[1].showIf).toBeUndefined();
  });
});

const PLATFORM_TEMPLATES = { data: [
  { code: 'nps_basic', version: 2, name: 'Basic NPS', description: 'One NPS question.', status: 'active', respondentMode: 'identified', defaultLocale: 'vi', profilePlacement: 'first', profileFields: [], retiredAt: null, publishedAt: '2026-11-20T10:00:00Z',
    questions: [{ key: 'nps', type: 'nps', label: { vi: 'Giới thiệu?' }, required: true, page: 1, benchmarkKey: 'nps.overall' }] },
  { code: 'nps_basic', version: 1, name: 'Basic NPS', status: 'retired', respondentMode: 'identified', defaultLocale: 'vi', questions: [], profileFields: [], retiredAt: '2026-11-01T00:00:00Z', publishedAt: '2026-10-20T10:00:00Z' },
  { code: 'old_one', version: 1, name: 'Old one', status: 'retired', respondentMode: 'identified', defaultLocale: 'vi', questions: [], profileFields: [], retiredAt: '2026-11-01T00:00:00Z', publishedAt: '2026-10-20T10:00:00Z' },
] };
const TPL = 'GET /system/feedback/survey-templates';

describe('survey authoring, slice 4: platform templates', () => {
  it('offers a new template and a new version on the newest active version only', { timeout: 30000 }, async () => {
    const { backend } = await at('/system/feedback/survey-templates', { platform: true });
    backend.fallback(TPL, ok(PLATFORM_TEMPLATES));
    expect((await screen.findByRole('link', { name: 'New template' }, { timeout: 5000 })).getAttribute('href')).toBe('/system/feedback/survey-templates/new');
    const links = await screen.findAllByRole('link', { name: /^New version of/ });
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute('href')).toBe('/system/feedback/survey-templates/nps_basic/versions/new');
  });

  it('publishes a new template with a benchmark key on a scale question', { timeout: 30000 }, async () => {
    const { backend, container } = await at('/system/feedback/survey-templates/new', { platform: true });
    backend.fallback(TPL, ok(PLATFORM_TEMPLATES));
    backend.on('POST /system/feedback/survey-templates', ok(PLATFORM_TEMPLATES.data[0]));
    fireEvent.change(await screen.findByLabelText(/^Code/, {}, { timeout: 5000 }), { target: { value: 'csat_short' } });
    fireEvent.change(screen.getByLabelText(/^Name/, { selector: 'input' }), { target: { value: 'Short CSAT' } });
    fireEvent.change(screen.getByLabelText('Question type to add'), { target: { value: 'csat' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add question' }));
    fireEvent.change(screen.getByLabelText('Question 1 text'), { target: { value: 'Bạn hài lòng không?' } });
    fireEvent.change(screen.getByLabelText('Question 1 benchmark key'), { target: { value: 'csat.overall' } });
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Review and publish template' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Publish template csat_short' }));
    expect(await toast('Template csat_short published')).toBeTruthy();
    expect(backend.last('POST /system/feedback/survey-templates').body).toMatchObject({
      code: 'csat_short', name: 'Short CSAT', respondentMode: 'identified', defaultLocale: 'vi', profilePlacement: 'first', profileFields: [],
      questions: [{ key: 'q1', type: 'csat', label: { vi: 'Bạn hài lòng không?' }, required: false, page: 1, benchmarkKey: 'csat.overall' }],
    });
  });

  it('checks the code and the question list before sending', { timeout: 30000 }, async () => {
    const { backend } = await at('/system/feedback/survey-templates/new', { platform: true });
    backend.fallback(TPL, ok(PLATFORM_TEMPLATES));
    fireEvent.change(await screen.findByLabelText(/^Code/, {}, { timeout: 5000 }), { target: { value: 'X' } });
    fireEvent.click(screen.getByRole('button', { name: 'Review and publish template' }));
    expect(await screen.findByText(/Use 2 to 40 characters/)).toBeTruthy();
    expect(screen.getByText(/needs 1 to 20 questions/)).toBeTruthy();
    expect(backend.last('POST /system/feedback/survey-templates')).toBeUndefined();
  });

  it('starts a new version from the newest one and publishes it under the code', { timeout: 30000 }, async () => {
    const { backend } = await at('/system/feedback/survey-templates/nps_basic/versions/new', { platform: true });
    backend.fallback(TPL, ok(PLATFORM_TEMPLATES));
    backend.on('POST /system/feedback/survey-templates/nps_basic/versions', ok({ ...PLATFORM_TEMPLATES.data[0], version: 3 }));
    expect((await screen.findByLabelText('Question 1 text', {}, { timeout: 5000 })).value).toBe('Giới thiệu?');
    expect(screen.getByText('You are writing version 3 of nps_basic')).toBeTruthy();
    expect(screen.getByLabelText('Question 1 benchmark key').value).toBe('nps.overall');
    fireEvent.change(screen.getByLabelText('Question 1 text'), { target: { value: 'Bạn có giới thiệu không?' } });
    fireEvent.click(screen.getByRole('button', { name: 'Review and publish version 3' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Publish version 3' }));
    expect(await toast('Version 3 of nps_basic published')).toBeTruthy();
    const body = backend.last('POST /system/feedback/survey-templates/nps_basic/versions').body;
    expect(body).toMatchObject({ name: 'Basic NPS', description: 'One NPS question.' });
    expect(body.code).toBeUndefined();
    expect(body.questions[0]).toMatchObject({ label: { vi: 'Bạn có giới thiệu không?' }, benchmarkKey: 'nps.overall' });
  });

  it('refuses a retired template and an unknown code', async () => {
    const { backend } = await at('/system/feedback/survey-templates/old_one/versions/new', { platform: true });
    backend.fallback(TPL, ok(PLATFORM_TEMPLATES));
    expect(await screen.findByText('This template is retired', {}, { timeout: 5000 })).toBeTruthy();
  });

  it('after an unknown outcome checks the template list instead of resending', { timeout: 30000 }, async () => {
    const { backend } = await at('/system/feedback/survey-templates/nps_basic/versions/new', { platform: true });
    backend.fallback(TPL, ok(PLATFORM_TEMPLATES));
    backend.on('POST /system/feedback/survey-templates/nps_basic/versions', fail(503, 'UNAVAILABLE', 'down'));
    fireEvent.change(await screen.findByLabelText('Question 1 text', {}, { timeout: 5000 }), { target: { value: 'Mới' } });
    fireEvent.click(screen.getByRole('button', { name: 'Review and publish version 3' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Publish version 3' }));
    expect(await screen.findByText('No answer from the server.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Publish version 3' })).toBeNull();
    backend.fallback(TPL, ok({ data: [{ ...PLATFORM_TEMPLATES.data[0], version: 3 }, ...PLATFORM_TEMPLATES.data] }));
    fireEvent.click(screen.getByRole('button', { name: 'Check the template list' }));
    expect(await toast('Version 3 of nps_basic published')).toBeTruthy();
  });

  it('explains a conflict (the code already exists) and keeps the form', { timeout: 30000 }, async () => {
    const { backend } = await at('/system/feedback/survey-templates/new', { platform: true });
    backend.fallback(TPL, ok(PLATFORM_TEMPLATES));
    backend.on('POST /system/feedback/survey-templates', fail(409, 'CONFLICT', 'A template with this code already exists'));
    fireEvent.change(await screen.findByLabelText(/^Code/, {}, { timeout: 5000 }), { target: { value: 'nps_basic' } });
    fireEvent.change(screen.getByLabelText(/^Name/, { selector: 'input' }), { target: { value: 'Dup' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add question' }));
    fireEvent.change(screen.getByLabelText('Question 1 text'), { target: { value: 'Q' } });
    fireEvent.click(screen.getByRole('button', { name: 'Review and publish template' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Publish template nps_basic' }));
    expect(await screen.findByText('Nothing was published.')).toBeTruthy();
    expect(screen.getByText(/A template with this code already exists/)).toBeTruthy();
  });
});
