// TASK-029 slice 1 browser check: the survey list and one survey (backend E16-T08) at desktop and phone width
// (layout, overflow, axe with colour contrast). Behaviour is covered in Vitest (App.surveys.test.jsx).
import { axeViolations, expect, noSidewaysScroll, ok, openNav, signIn, test } from './support/backend.js';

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
