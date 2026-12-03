// TASK-029 slice 1 browser check: the survey list and one survey (backend E16-T08) at desktop and phone width
// (layout, overflow, axe with colour contrast). Behaviour is covered in Vitest (App.surveys.test.jsx).
import { axeViolations, expect, fail, noSidewaysScroll, ok, openNav, signIn, test } from './support/backend.js';

const LINE = { id: 'sv1', name: 'After delivery satisfaction survey for every buyer', trigger: 'post_delivery', status: 'active', currentVersion: 2, closesAt: null, createdAt: '2026-11-20T10:00:00Z', audience: 'customer' };
const DETAIL = {
  id: 'sv1', storeId: 's1', name: LINE.name, trigger: 'post_delivery', status: 'active', open: true, closedReason: null, samplingRate: 1, fatigueDays: 30, invitationTtlDays: 14,
  opensAt: null, closesAt: null, maxResponses: null, responseCount: 12, currentVersion: 2, version: 5, createdAt: LINE.createdAt, updatedAt: LINE.createdAt, scopeType: 'store', audience: 'customer', periodDays: null,
  current: { version: 2, respondentMode: 'identified', defaultLocale: 'vi', questions: [{ key: 'nps', type: 'nps', label: { vi: 'Bạn có giới thiệu cửa hàng cho bạn bè và người thân không?' }, required: true, options: null, page: 1 }], profileFields: [], publishedAt: LINE.createdAt, profilePlacement: 'first' },
  versions: [{ version: 2, respondentMode: 'identified', publishedAt: LINE.createdAt }],
};
const SETTINGS = { storeId: 's1', name: 'Store S1', defaultCurrencyCode: 'VND', supportedCurrencies: [{ code: 'VND', precision: 0 }], supportedLocales: ['vi-VN'] };

async function checkScreen(page, testInfo, name) {
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: true });
  expect(await axeViolations(page), `axe on ${name}`).toEqual([]);
}

test('surveys: list and detail fit the screen and pass axe', async ({ page, backend }, testInfo) => {
  backend.signedInWith(['s1']);
  backend.on('GET /stores/s1/settings', ok(SETTINGS));
  backend.on('GET /stores/s1/feedback/surveys', ok({ data: [LINE], total: 1, page: 0, limit: 20 }));
  backend.on('GET /stores/s1/feedback/surveys/sv1', ok(DETAIL));
  // Slice 4 target card (backend E16-T17): no groups and no minimum mean everyone.
  backend.on('GET /stores/s1/feedback/surveys/sv1/target', ok({ version: DETAIL.version, customerGroupIds: [], minOrderTotal: null }));
  backend.on('GET /stores/s1/feedback/surveys/sv1/reward', ok({ version: DETAIL.version, promotionId: null }));
  backend.on('GET /stores/s1/feedback/survey-reward-promotions', ok({ data: [] }));
  backend.on('GET /customer-groups', ok([]));
  await signIn(page);
  await openNav(page, 'Surveys');
  await expect(page.getByRole('rowheader', { name: /After delivery/ })).toBeVisible();
  await checkScreen(page, testInfo, 'surveys');
  await page.getByRole('link', { name: /After delivery/ }).click();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await checkScreen(page, testInfo, 'survey-detail');
});

// TASK-034 browser check: create from a template, the question editor (list, pages, "show only if", publish dialog,
// 409 and unknown-outcome paths) and the platform template editor. Behaviour is in Vitest (App.survey-authoring.test.jsx).
const LIVE = {
  ...DETAIL,
  trigger: 'always_on',
  current: {
    version: 2, respondentMode: 'identified', defaultLocale: 'vi', profilePlacement: 'first', publishedAt: LINE.createdAt,
    profileFields: [{ field: 'age', requirement: 'optional' }],
    questions: [
      { key: 'nps', type: 'nps', label: { vi: 'Bạn có giới thiệu không?' }, required: true, options: null, page: 1 },
      { key: 'why', type: 'single_choice', label: { vi: 'Lý do chính' }, required: false, options: [{ key: 'a', label: { vi: 'Giá' } }, { key: 'b', label: { vi: 'Giao hàng' } }], page: 1 },
    ],
  },
  versions: [{ version: 2, respondentMode: 'identified', publishedAt: LINE.createdAt }],
};
const DRAFT = { ...LIVE, id: 'sv9', name: 'Fresh', status: 'draft', open: false, closedReason: 'draft', currentVersion: null, version: 1, responseCount: 0, current: null, versions: [] };
const TEMPLATES = { data: [{ code: 'nps_basic', version: 2, name: 'Basic NPS', description: 'One NPS question.', status: 'active', respondentMode: 'identified', defaultLocale: 'vi', questions: [{ key: 'nps', type: 'nps', label: { vi: 'Giới thiệu?' } }], profileFields: [], profilePlacement: 'first', retiredAt: null }] };
const PUBLISH = 'POST /stores/s1/feedback/surveys/sv1/versions';

function storeStubs(backend) {
  backend.signedInWith(['s1']);
  backend.on('GET /stores/s1/settings', ok(SETTINGS));
  backend.on('GET /stores/s1/feedback/surveys', ok({ data: [LINE], total: 1, page: 0, limit: 20 }));
  backend.on('GET /stores/s1/feedback/surveys/sv1', ok(LIVE));
  backend.on('GET /stores/s1/feedback/surveys/sv1/target', ok({ version: LIVE.version, customerGroupIds: [], minOrderTotal: null }));
  backend.on('GET /stores/s1/feedback/surveys/sv1/reward', ok({ version: LIVE.version, promotionId: null }));
  backend.on('GET /stores/s1/feedback/survey-reward-promotions', ok({ data: [] }));
  backend.on('GET /customer-groups', ok([]));
  // An always-on survey shows its link channels (ChannelsCard).
  backend.on('GET /stores/s1/feedback/surveys/sv1/channels', ok({ data: [] }));
}

async function openEditor(page) {
  await signIn(page);
  await openNav(page, 'Surveys');
  await page.getByRole('link', { name: /After delivery/ }).click();
  await page.getByRole('link', { name: 'Edit questions' }).click();
  await expect(page.getByLabel('Question 1 text')).toHaveValue('Bạn có giới thiệu không?');
}

test('survey: create a draft from a template and land in the question editor', async ({ page, backend }, testInfo) => {
  storeStubs(backend);
  backend.on('GET /stores/s1/feedback/survey-templates', ok(TEMPLATES));
  backend.on('POST /stores/s1/feedback/surveys/from-template', ok({ survey: DRAFT, template: TEMPLATES.data[0] }));
  backend.on('GET /stores/s1/feedback/surveys/sv9', ok(DRAFT));
  await signIn(page);
  await openNav(page, 'Surveys');
  await page.getByRole('link', { name: 'New survey' }).click();
  await expect(page.getByRole('button', { name: 'Create draft from template' })).toBeVisible();
  await checkScreen(page, testInfo, 'survey-new');
  await page.getByRole('button', { name: 'Create draft from template' }).click();
  await expect(page.getByLabel('Question 1 text')).toHaveValue('Giới thiệu?');
  await expect(page.getByText('You are writing the first version')).toBeVisible();
  await checkScreen(page, testInfo, 'survey-editor-from-template');
});

test('survey editor: question list, move, pages, "show only if" and the publish dialog', async ({ page, backend }, testInfo) => {
  storeStubs(backend);
  await openEditor(page);
  await expect(page.getByText('You are writing version 3')).toBeVisible();
  await checkScreen(page, testInfo, 'survey-editor');

  await page.getByRole('button', { name: 'Move question 2 up' }).click();
  await expect(page.getByLabel('Question 1 text')).toHaveValue('Lý do chính');
  await page.getByRole('button', { name: 'Move question 2 up' }).click();
  await expect(page.getByLabel('Question 1 text')).toHaveValue('Bạn có giới thiệu không?');

  await page.getByLabel('Question 2 page').selectOption('2');
  await page.getByRole('button', { name: 'Show question 2 only if…' }).click();
  await page.getByLabel('Test 2.1 comparison').selectOption('lte');
  await page.getByLabel('Test 2.1 value').fill('6');
  await checkScreen(page, testInfo, 'survey-editor-show-if');

  backend.on(PUBLISH, ok({ survey: { ...LIVE, currentVersion: 3, version: 6 }, notice: {}, warnings: [] }));
  await page.getByRole('button', { name: 'Review and publish version 3' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Publish version 3' })).toBeVisible();
  await checkScreen(page, testInfo, 'survey-publish-dialog');
  await dialog.getByRole('button', { name: 'Publish version 3' }).click();
  await expect(page.getByRole('region', { name: 'Notifications' }).getByText('Version 3 published')).toBeVisible();
});

test('survey editor: a stale version (409) offers a reload and keeps nothing half-sent', async ({ page, backend }, testInfo) => {
  storeStubs(backend);
  await openEditor(page);
  await page.getByLabel('Question 1 text').fill('Mới');
  backend.on(PUBLISH, fail(409, 'CONFLICT', 'The survey was changed; reload it and try again'));
  await page.getByRole('button', { name: 'Review and publish version 3' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Publish version 3' }).click();
  await expect(page.getByText('The survey changed since you opened this screen.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reload the survey' })).toBeVisible();
  await checkScreen(page, testInfo, 'survey-editor-409');
});

test('survey editor: an unknown outcome is never resent; the version list decides', async ({ page, backend }, testInfo) => {
  storeStubs(backend);
  await openEditor(page);
  await page.getByLabel('Question 1 text').fill('Mới');
  backend.on(PUBLISH, fail(503, 'UNAVAILABLE', 'down'));
  await page.getByRole('button', { name: 'Review and publish version 3' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Publish version 3' }).click();
  await expect(page.getByText('No answer from the server.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Publish version 3', exact: true })).toHaveCount(0);
  await checkScreen(page, testInfo, 'survey-editor-unknown');
  // Nothing new in the version list: it says so and allows publishing again.
  await page.getByRole('button', { name: 'Check the version list' }).click();
  await expect(page.getByText(/is not in the version list, so nothing was published/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Publish version 3', exact: true })).toBeVisible();
  expect(backend.calls.filter((c) => c === PUBLISH)).toHaveLength(1);
});

test('platform survey templates: list and the template editor', async ({ page, backend }, testInfo) => {
  const TPL = { code: 'nps_basic', version: 2, name: 'Basic NPS', description: 'One NPS question.', status: 'active', respondentMode: 'identified', defaultLocale: 'vi', profilePlacement: 'first', profileFields: [], retiredAt: null, publishedAt: LINE.createdAt, questions: [{ key: 'nps', type: 'nps', label: { vi: 'Giới thiệu?' }, required: true, page: 1, benchmarkKey: 'nps.overall' }] };
  backend.signedInWith([], { platformPermissions: ['platform.feedback.surveys.manage'], mfaEnabled: true });
  backend.on('GET /system/feedback/survey-templates', ok({ data: [TPL] }));
  backend.on('POST /system/feedback/survey-templates', ok(TPL));
  await signIn(page);
  await openNav(page, 'Survey templates');
  await expect(page.getByRole('link', { name: 'New template' })).toBeVisible();
  await checkScreen(page, testInfo, 'survey-templates');
  await page.getByRole('link', { name: 'New template' }).click();
  await page.getByLabel(/^Code/).fill('csat_short');
  await page.getByLabel(/^Name/).first().fill('Short CSAT');
  await page.getByLabel('Question type to add').selectOption('csat');
  await page.getByRole('button', { name: 'Add question' }).click();
  await page.getByLabel('Question 1 text').fill('Bạn hài lòng không?');
  await page.getByLabel('Question 1 benchmark key').fill('csat.overall');
  await checkScreen(page, testInfo, 'survey-template-editor');
  await page.getByRole('button', { name: 'Review and publish template' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Publish template csat_short' }).click();
  await expect(page.getByRole('region', { name: 'Notifications' }).getByText('Template csat_short published')).toBeVisible();
});
