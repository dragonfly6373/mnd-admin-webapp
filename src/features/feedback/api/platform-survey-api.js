// Platform survey and template reads (TASK-029, backend E16-T10 and E16-T15; `PlatformSurveyController`,
// `SurveyTemplateController`). Code `platform.feedback.surveys.manage` (empty without MFA); 404 while the engine is off.

const segment = encodeURIComponent;

/** `GET /system/feedback/surveys?page=&limit=`: same page shape as the store list, normalized to `{ rows, total, page, limit }`. */
export async function listPlatformSurveys(client, { page = 0, limit = 20 } = {}, signal) {
  const { data } = await client.get('/system/feedback/surveys', { query: { page, limit }, signal });
  return { rows: data?.data ?? [], total: data?.total ?? 0, page: data?.page ?? page, limit: data?.limit ?? limit };
}

/** `GET /system/feedback/survey-templates`: `{ data: [{ code, version, name, description, status, respondentMode, defaultLocale, questions, profileFields, profilePlacement, publishedAt, retiredAt }] }`, every version. */
export async function listSurveyTemplates(client, signal) {
  const { data } = await client.get('/system/feedback/survey-templates', { signal });
  return data?.data ?? [];
}

export const platformSurveyPath = (surveyId) => `/system/feedback/surveys/${segment(surveyId)}`;
