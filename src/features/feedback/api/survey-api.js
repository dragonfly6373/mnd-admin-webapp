// Store survey endpoints (TASK-029 slice 1). Contract: mnd-store-api `StoreSurveyController` and the survey DTOs
// (backend E16-T08, E16-T10, E16-T14), read at backend `main` 7aba1b2. Signed-in identities only; the service checks
// `feedback.surveys.manage` in the path store and answers 404 while the survey engine is switched off. Settings
// writes carry the survey's settings `version` (409 when stale). No Idempotency-Key.

import { fileNameFrom } from '@common/utils/save-file.js';
import { isPlatformScope } from '../utils/scope.js';

const segment = encodeURIComponent;
// `storeId` is a scope (utils/scope.js): a store ID, or the platform, whose routes mirror the store ones under /system.
const base = (storeId) => (isPlatformScope(storeId) ? '/system/feedback/surveys' : `/stores/${segment(storeId)}/feedback/surveys`);

/** Survey statuses, as the backend names them. */
export const SurveyStatus = Object.freeze({ DRAFT: 'draft', ACTIVE: 'active', PAUSED: 'paused', CLOSED: 'closed' });

/**
 * `GET /feedback/surveys?page=&limit=`: newest first. The page is inside the envelope `data`: `{ data: [{ id, name,
 * trigger, status, currentVersion, closesAt, createdAt, audience }], total, page, limit }`; normalized to
 * `{ rows, total, page, limit }` (RULES §9).
 */
export async function listSurveys(client, storeId, { page = 0, limit = 20 } = {}, signal) {
  const { data } = await client.get(base(storeId), { query: { page, limit }, signal });
  return { rows: data?.data ?? [], total: data?.total ?? 0, page: data?.page ?? page, limit: data?.limit ?? limit };
}

/**
 * `GET /feedback/surveys/{id}`: `{ id, storeId, name, trigger, status, open, closedReason, samplingRate, fatigueDays,
 * invitationTtlDays, opensAt, closesAt, maxResponses, responseCount, currentVersion, version (settings), createdAt,
 * updatedAt, current: { version, respondentMode, defaultLocale, questions[], profileFields[], publishedAt,
 * profilePlacement }, versions: [{ version, respondentMode, publishedAt }], scopeType, audience, periodDays }`.
 */
export async function fetchSurvey(client, storeId, surveyId, signal) {
  const { data } = await client.get(`${base(storeId)}/${segment(surveyId)}`, { signal });
  return data;
}

/**
 * `POST /feedback/surveys/{id}/status` `{ version, status }` with `status` one of `active`, `paused`, `closed`. Closing is
 * final. A replay on the same state is a 400 ("already has that status"), so an unknown outcome is checked by reloading.
 */
export async function changeSurveyStatus(client, storeId, surveyId, { version, status }) {
  const { data } = await client.post(`${base(storeId)}/${segment(surveyId)}/status`, { version, status });
  return data;
}

/**
 * `GET /feedback/surveys/{id}/results` (backend E16-T08, E16-T18a-c). Query: `version`, `from`/`to` (ISO dates),
 * `includeFlagged` (default true; `false` leaves speeder and straightliner responses out), `groupBy` (`gender`, `ageBand`,
 * `city`, `religion`, `channel`; a field the version does not collect is a 400), `interval` (`week`, `month`) and
 * `compareVersion` (another version; equal to `version` is a 400, unknown a 404). Returns `{ surveyId, surveyVersion,
 * respondentMode, from, to, suppressed, responseCount, unauthenticatedCount, questions[{ key, type, suppressed, answered,
 * nps, csat, mean, distribution[{ value, count, suppressed }], textAnswers }], profile[{ field, buckets }], groups[{
 * groupBy, value, suppressed, responseCount, questions }], trend[{ periodStart, suppressed, responseCount, questions }],
 * comparison }`. Suppressed results carry no numbers (counts of 1 to 4 are hidden outside `identified` mode).
 */
export async function fetchSurveyResults(client, storeId, surveyId, params = {}, signal) {
  const query = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== '' && value !== undefined && value !== null) query[key] = value;
  }
  const { data } = await client.get(`${base(storeId)}/${segment(surveyId)}/results`, { query, signal });
  return data;
}

/**
 * `GET /feedback/surveys/{id}/exports/aggregate.csv` or `…/responses.csv` (`kind` `aggregate` | `responses`), query
 * `version`, `from`, `to`. The file arrives as bytes (UTF-8 with a byte-order mark; no name, contact, religion, customer,
 * order or exact age; at most 50,000 responses, else 400). Every call is audited by the backend (`survey.exported`), so
 * callers must not repeat it silently. Returns `{ blob, fileName }`.
 */
export async function downloadSurveyExport(client, storeId, surveyId, kind, params = {}, signal) {
  const query = {};
  for (const key of ['version', 'from', 'to']) if (params[key]) query[key] = params[key];
  const { data, headers } = await client.get(`${base(storeId)}/${segment(surveyId)}/exports/${kind}.csv`, { query, signal, binary: true });
  return { blob: data, fileName: fileNameFrom(headers, `survey-${surveyId}-${kind}.csv`) };
}

/**
 * `GET /feedback/surveys/{id}/target` -> `{ version, customerGroupIds[], minOrderTotal: { amount, currencyCode } | null }`
 * (backend E16-T17; store customer surveys only, else 400). No groups and no minimum mean everyone.
 */
export async function fetchSurveyTarget(client, storeId, surveyId, signal) {
  const { data } = await client.get(`${base(storeId)}/${segment(surveyId)}/target`, { signal });
  return data;
}

/**
 * `PUT …/target` `{ version, customerGroupIds?, minOrderTotal? }` replaces the target (both absent clears it). `version` is
 * the survey settings version (409 when stale or the survey is closed). Idempotent: the same body gives the same state.
 * `minOrderTotal` (> 0, at most 4 decimals, upper-case ISO currency) is for post-delivery surveys only. Up to 50 groups.
 */
export async function putSurveyTarget(client, storeId, surveyId, body) {
  const { data } = await client.put(`${base(storeId)}/${segment(surveyId)}/target`, body);
  return data;
}

/**
 * `GET …/channels` -> `{ data: [{ id, surveyId, code, label, slug, path, status, maxResponses, responses, version,
 * createdAt }] }`, oldest first (backend E16-T15; always-on customer surveys only). `path` is `/s/<slug>`.
 */
export async function listSurveyChannels(client, storeId, surveyId, signal) {
  const { data } = await client.get(`${base(storeId)}/${segment(surveyId)}/channels`, { signal });
  return data?.data ?? [];
}

/** `POST …/channels` `{ code, label, maxResponses? }` -> 201 with the link. Codes are unique per survey (409/400). Not replay-safe. */
export async function createSurveyChannel(client, storeId, surveyId, body) {
  const { data } = await client.post(`${base(storeId)}/${segment(surveyId)}/channels`, body);
  return data;
}

/** `PATCH …/channels/{id}` `{ version, label?, status? (active|disabled), maxResponses?, clearMaxResponses? }`; `version` is the link's. */
export async function updateSurveyChannel(client, storeId, surveyId, channelId, body) {
  const { data } = await client.patch(`${base(storeId)}/${segment(surveyId)}/channels/${segment(channelId)}`, body);
  return data;
}

/**
 * `GET /feedback/surveys/{id}/reward` (backend E16-T20, ADR-037 §6): `{ version, promotionId }` (`promotionId` is `null`
 * for no reward). Store customer surveys only (a platform or staff survey is a 400).
 */
export async function fetchSurveyReward(client, storeId, surveyId, signal) {
  const { data } = await client.get(`${base(storeId)}/${segment(surveyId)}/reward`, { signal });
  return data;
}

/**
 * `PUT /feedback/surveys/{id}/reward` `{ version, promotionId }`: names the reward promotion, or clears it with `null`.
 * The promotion must be assigned to the store by the platform (a 400 otherwise); a stale `version` is a 409. The same
 * body twice leaves the same state, so a replay is safe.
 */
export async function putSurveyReward(client, storeId, surveyId, body) {
  const { data } = await client.put(`${base(storeId)}/${segment(surveyId)}/reward`, body);
  return data;
}

/**
 * `GET /stores/{storeId}/feedback/benchmarks?benchmarkKey=&from=&to=` (backend E16-T19, ADR-037 D6): the store's own
 * score next to the platform percentiles, one entry per published month and metric, oldest first. `from`/`to` are days
 * (default: the last 12 months; at most 24, else 400). Only months the platform published (at least 5 stores with at
 * least 20 responses each) appear; `storeScore` is `null` below 20 of the store's own responses. Another store's score is
 * never returned. Answers `{ benchmarkKey, months: [{ periodMonth, metric, storeResponses, storeScore, percentiles: {
 * storeCount, p25, p50, p75 } }] }`.
 */
export async function fetchBenchmarks(client, storeId, params, signal) {
  const query = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== '' && value !== undefined && value !== null) query[key] = value;
  }
  const { data } = await client.get(`/stores/${segment(storeId)}/feedback/benchmarks`, { query, signal });
  return data;
}

// Follow-up queue (TASK-029, backend E16-T16, Feedback SAD §12.3): `/stores/{storeId}/feedback/surveys/{id}/follow-ups`.
// `feedback.surveys.manage`; every write carries the item's own `version` (409 = stale). Items open on a matching rule or a
// "please contact me" flag; the contact itself is only in the audited `contact` read.
const followUps = (storeId, surveyId) => `${base(storeId)}/${segment(surveyId)}/follow-ups`;

/**
 * `GET …/follow-ups?status=&page=&limit=`: newest first, the page inside `data`: `{ data: [{ id, surveyId, responseId, reason,
 * ruleKey, status (open | in_progress | resolved | no_action), assigneeAuthIdentityId, internalNote, reply, repliedAt,
 * hasAccount, hasContact, version, createdAt, updatedAt }], total, page, limit }`; normalized to `{ rows, total, page, limit }`.
 */
export async function listFollowUps(client, storeId, surveyId, { status = '', page = 0, limit = 20 } = {}, signal) {
  const query = { page, limit };
  if (status) query.status = status;
  const { data } = await client.get(followUps(storeId, surveyId), { query, signal });
  return { rows: data?.data ?? [], total: data?.total ?? 0, page: data?.page ?? page, limit: data?.limit ?? limit };
}

/** `POST …/{id}/status` `{ version, status, internalNote? }`: an empty note clears it; an absent one keeps it. Replay: a stale version is a 409. */
export async function changeFollowUpStatus(client, storeId, surveyId, followUpId, body) {
  const { data } = await client.post(`${followUps(storeId, surveyId)}/${segment(followUpId)}/status`, body);
  return data;
}

/** `POST …/{id}/assignment` `{ version, assigneeAuthIdentityId }`: `null` clears; the assignee must be able to manage the surveys of the scope. */
export async function assignFollowUp(client, storeId, surveyId, followUpId, body) {
  const { data } = await client.post(`${followUps(storeId, surveyId)}/${segment(followUpId)}/assignment`, body);
  return data;
}

/** `PUT …/{id}/reply` `{ version, reply }` (1 to 2000 characters): shown to the signed-in respondent; a response without an account is a 422. */
export async function replyToFollowUp(client, storeId, surveyId, followUpId, body) {
  const { data } = await client.put(`${followUps(storeId, surveyId)}/${segment(followUpId)}/reply`, body);
  return data;
}

/** `GET …/{id}/contact`: `{ followUpId, name, contactType, contactValue, inApp }`. Personal data; every read is audited by the backend. */
export async function revealFollowUpContact(client, storeId, surveyId, followUpId) {
  const { data } = await client.get(`${followUps(storeId, surveyId)}/${segment(followUpId)}/contact`);
  return data;
}

/**
 * `GET /stores/{storeId}/feedback/survey-reward-promotions` (backend E16-T28, ADR-080; `feedback.surveys.manage`, 404 while
 * the survey engine is off): the promotions the platform assigned to the store for survey rewards, ordered by code:
 * `{ data: [{ promotionId, code, usageLimit, used }] }`; normalized to the list.
 */
export async function fetchAssignedRewardPromotions(client, storeId, signal) {
  const { data } = await client.get(`/stores/${segment(storeId)}/feedback/survey-reward-promotions`, { signal });
  return data?.data ?? [];
}

// Result shares, grants and featured answers (backend E16-T13, `StoreSurveyShareController`; `feedback.surveys.manage`).
const shareBase = (storeId, surveyId) => `${base(storeId)}/${segment(surveyId)}/result-shares`;

/** `GET …/result-shares`: `{ data: [{ id, surveyId, audience, release, includeFeaturedText, questionKeys, expiresAt, revokedAt, createdAt }] }`, newest first, no tokens. */
export async function listSurveyShares(client, storeId, surveyId, signal) {
  const { data } = await client.get(shareBase(storeId, surveyId), { signal });
  return data?.data ?? [];
}

/**
 * `POST …/result-shares` `{ audience, release, expiresAt, includeFeaturedText, questionKeys }`: 201 with the share and its
 * `token`, which is shown once and never again. Not replay-safe (each call makes a link; at most 20 live per survey).
 */
export async function createSurveyShare(client, storeId, surveyId, body) {
  const { data } = await client.post(shareBase(storeId, surveyId), body);
  return data;
}

/** `DELETE …/result-shares/{id}`: revokes (final); revoking a revoked share answers it unchanged. */
export async function revokeSurveyShare(client, storeId, surveyId, shareId) {
  const { data } = await client.delete(`${shareBase(storeId, surveyId)}/${segment(shareId)}`);
  return data;
}

/** `GET …/grants`: `{ data: [{ shareId, userId, createdAt }] }` (IDs only, never names or emails). */
export async function listShareGrants(client, storeId, surveyId, shareId, signal) {
  const { data } = await client.get(`${shareBase(storeId, surveyId)}/${segment(shareId)}/grants`, { signal });
  return data?.data ?? [];
}

/** `POST …/grants` `{ email }` (404 when no active staff user has the address; the address is never echoed). */
export async function grantShareByEmail(client, storeId, surveyId, shareId, email) {
  const { data } = await client.post(`${shareBase(storeId, surveyId)}/${segment(shareId)}/grants`, { email });
  return data;
}

/** `DELETE …/grants/{userId}` (204). */
export async function revokeShareGrant(client, storeId, surveyId, shareId, userId) {
  await client.delete(`${shareBase(storeId, surveyId)}/${segment(shareId)}/grants/${segment(userId)}`);
}

/**
 * `GET …/responses?version&page&limit`: `{ data: [summary], suppressed, total, page, limit }`. In confidential and open
 * mode the list is empty and `suppressed` until 5 responses exist, and `total` is absent. The contact is masked.
 */
export async function listSurveyResponses(client, storeId, surveyId, { version, page = 0, limit = 20 } = {}, signal) {
  const { data } = await client.get(`${base(storeId)}/${segment(surveyId)}/responses`, { query: { version, page, limit }, signal });
  return { rows: data?.data ?? [], suppressed: Boolean(data?.suppressed), total: data?.total ?? null, page: data?.page ?? page, limit: data?.limit ?? limit };
}

/** `GET …/responses/{id}`: the whole response with name and contact. Every opening is audited by the backend. */
export async function fetchSurveyResponse(client, storeId, surveyId, responseId) {
  const { data } = await client.get(`${base(storeId)}/${segment(surveyId)}/responses/${segment(responseId)}`);
  return data;
}

/** `PUT`/`DELETE …/responses/{id}/answers/{questionKey}/featured`: text answers only; both are idempotent. */
export async function setAnswerFeatured(client, storeId, surveyId, responseId, questionKey, featured) {
  const url = `${base(storeId)}/${segment(surveyId)}/responses/${segment(responseId)}/answers/${segment(questionKey)}/featured`;
  if (featured) {
    const { data } = await client.put(url);
    return data;
  }
  await client.delete(url);
  return null;
}

/**
 * `GET …/follow-up-rules` (backend E16-T16): `{ version, rules: [{ key, questionKey, op, value }] }`; `version` is the survey's
 * settings version. `PUT` replaces every rule with `{ version, rules }` and answers the same shape with the new version
 * (400 for an invalid rule or when nothing would change, 409 stale or closed).
 */
export async function fetchFollowUpRules(client, storeId, surveyId, signal) {
  const { data } = await client.get(`${base(storeId)}/${segment(surveyId)}/follow-up-rules`, { signal });
  return { version: data?.version, rules: data?.rules ?? [] };
}

export async function putFollowUpRules(client, storeId, surveyId, body) {
  const { data } = await client.put(`${base(storeId)}/${segment(surveyId)}/follow-up-rules`, body);
  return { version: data?.version, rules: data?.rules ?? [] };
}

/**
 * `GET …/featured-answers` (backend E16-T29): `{ data: [{ responseId, questionKey, text, featuredAt }] }`, newest first, no author,
 * withdrawn responses left out. It covers every version of the survey (the backend's own assumption).
 */
export async function listFeaturedAnswers(client, storeId, surveyId, signal) {
  const { data } = await client.get(`${base(storeId)}/${segment(surveyId)}/featured-answers`, { signal });
  return data?.data ?? [];
}

// Authoring (TASK-034, backend E16-T08/E16-T10/E16-T15). Same shapes in both scopes.

/**
 * `POST /feedback/surveys` `{ name, trigger, samplingRate?, fatigueDays?, invitationTtlDays?, opensAt?, closesAt?,
 * maxResponses?, audience?, periodDays? }` -> 201 with the draft survey (`SurveyDetailResponse`). Not replay-safe: a replay
 * makes a second draft (and a 409 `duplicateActive` when an active post-delivery survey exists is unrelated to a draft).
 */
export async function createSurvey(client, storeId, body) {
  const { data } = await client.post(base(storeId), body);
  return data;
}

/**
 * `PATCH /feedback/surveys/{id}` `{ version, name?, samplingRate?, fatigueDays?, invitationTtlDays?, opensAt?, closesAt?,
 * maxResponses?, clear?: ['opensAt'|'closesAt'|'maxResponses'] }` -> the survey. `version` is the settings version on screen
 * (409 when stale or closed); a request that changes nothing is a 400. A replay after it applied is a 409.
 */
export async function updateSurvey(client, storeId, surveyId, body) {
  const { data } = await client.patch(`${base(storeId)}/${segment(surveyId)}`, body);
  return data;
}

/**
 * `POST /feedback/surveys/{id}/versions` `{ version, respondentMode, defaultLocale, questions[], profileFields[],
 * profilePlacement }` -> 201 `{ survey, notice, warnings[] }`. Publishes the next immutable version (N+1) as a full
 * replacement of the questions; older versions and their answers are untouched. `version` is the settings version on
 * screen (409 when stale or closed). NOT replay-safe in effect: a replay after an unknown outcome is a 409 at best.
 */
export async function publishSurveyVersion(client, storeId, surveyId, body) {
  const { data } = await client.post(`${base(storeId)}/${segment(surveyId)}/versions`, body);
  return data;
}

/** `GET /stores/{storeId}/feedback/survey-templates` -> `{ data: [template versions] }`, by code then newest first (store only). */
export async function listStoreSurveyTemplates(client, storeId, signal) {
  const { data } = await client.get(`/stores/${segment(storeId)}/feedback/survey-templates`, { signal });
  return data?.data ?? [];
}

/**
 * `POST /stores/{storeId}/feedback/surveys/from-template` `{ templateCode, templateVersion?, name?, trigger }` -> 201
 * `{ survey, template }`: a draft survey, plus the template version whose wording the author edits and publishes as the
 * first version. Not replay-safe (a replay makes a second draft).
 */
export async function copySurveyTemplate(client, storeId, body) {
  const { data } = await client.post(`/stores/${segment(storeId)}/feedback/surveys/from-template`, body);
  return data;
}
