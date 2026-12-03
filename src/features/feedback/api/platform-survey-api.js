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

/**
 * `POST /system/feedback/survey-templates/{code}/retirement[?version=n]`: retires one version, or every active version of
 * the code without `version`. A retired version cannot start new surveys; surveys already copied are unchanged. Answers the
 * whole list. `404` for an unknown code or version, `409` when nothing is active (so a replay of a retirement is a 409).
 */
export async function retireSurveyTemplate(client, code, version) {
  const { data } = await client.post(`/system/feedback/survey-templates/${segment(code)}/retirement`, undefined, { query: version == null ? undefined : { version } });
  return data?.data ?? [];
}

/**
 * `POST /system/feedback/survey-templates` `{ code, name, description?, respondentMode, defaultLocale, questions[],
 * profileFields[], profilePlacement }` -> 201 the new template version (`SurveyTemplateResponse`). `409` when the code exists.
 */
export async function createSurveyTemplate(client, body) {
  const { data } = await client.post('/system/feedback/survey-templates', body);
  return data;
}

/**
 * `POST /system/feedback/survey-templates/{code}/versions` (the same body without `code`; `name`, `description` and
 * `respondentMode` default to the latest version's) -> 201 the new version. Not replay-safe: a replay publishes the next
 * version again, so an unknown outcome is checked against the template list. `409` when the template is retired.
 */
export async function publishSurveyTemplateVersion(client, code, body) {
  const { data } = await client.post(`/system/feedback/survey-templates/${segment(code)}/versions`, body);
  return data;
}
