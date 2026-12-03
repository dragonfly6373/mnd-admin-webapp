// Staff pricing endpoints (TASK-008 slice 2). Contract: mnd-store-api pricing `PricingStaffController` and the
// `Staff*` DTOs (backend E05-T11, approved 2026-12-01, commit 3d2fb92; Pricing SAD §12). Price lists, promotions,
// campaigns and budgets are shared by every store: the path store is only the acting context. Price lists need
// `pricing.manage` (or `platform.pricing.manage`) for reads too; promotions, campaigns and budgets need
// `promotion.manage` (or the platform code). A `market_stall` store gets 403 unless the caller holds the platform
// code. No step-up, no `Idempotency-Key`, last write wins. Lists answer `{ data, meta }`; money is a JSON number.

export const MAX_PAGE = 100;
const base = (storeId) => `/stores/${encodeURIComponent(storeId)}`;
const segment = encodeURIComponent;
const clean = (query) => Object.fromEntries(Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== ''));
const toPage = ({ data, meta }) => ({ rows: data ?? [], total: meta?.total ?? (data ?? []).length });

/** `GET /price-lists?status=&page=&limit=`: `{ id, title, description, type, status, startsAt, endsAt, rulesCount, … }`. */
export async function listPriceLists(client, storeId, params = {}, signal) {
  return toPage(await client.get(`${base(storeId)}/price-lists`, { query: clean({ page: 0, limit: 20, ...params }), signal }));
}

/** `GET /price-lists/{id}`: the summary fields plus `rules: [{ attribute, values }]` and `prices: [{ id, priceSetId, currencyCode, amount, minQuantity, maxQuantity, hasRules }]`. */
export async function fetchPriceList(client, storeId, priceListId, signal) {
  const { data } = await client.get(`${base(storeId)}/price-lists/${segment(priceListId)}`, { signal });
  return data;
}

/** `POST /price-lists`: header and rules, answered with the detail (200). Not replay-safe: a replay makes a second list. */
export async function createPriceList(client, storeId, body) {
  const { data } = await client.post(`${base(storeId)}/price-lists`, body);
  return data;
}

/** `PUT /price-lists/{id}`: replaces the header and every rule. Prices are not touched. */
export async function updatePriceList(client, storeId, priceListId, body) {
  const { data } = await client.put(`${base(storeId)}/price-lists/${segment(priceListId)}`, body);
  return data;
}

/** `PUT /price-lists/{id}/prices`: replaces the rule-free prices (at most 500); prices with price rules stay. A replay changes nothing. */
export async function replacePriceListPrices(client, storeId, priceListId, body) {
  const { data } = await client.put(`${base(storeId)}/price-lists/${segment(priceListId)}/prices`, body);
  return data;
}

/** `GET /promotions?status=&campaignId=&code=&page=&limit=`: `{ id, code, type, status, automatic, taxInclusive, campaignId, usageLimit, used, … }`. `code` matches exactly. */
export async function listPromotions(client, storeId, params = {}, signal) {
  return toPage(await client.get(`${base(storeId)}/promotions`, { query: clean({ page: 0, limit: 20, ...params }), signal }));
}

/** `GET /promotions/{id}`: the summary plus `rules` and `applicationMethod` (`null` when none): `{ type, targetType, allocation, value, currencyCode, maxQuantity, applyToQuantity, buyRulesMinQuantity, targetRules, buyRules }`. */
export async function fetchPromotion(client, storeId, promotionId, signal) {
  const { data } = await client.get(`${base(storeId)}/promotions/${segment(promotionId)}`, { signal });
  return data;
}

/** `POST /promotions` (staff, `standard` type only): answered with the detail (200). Not replay-safe: a replay is `409 codeInUse` or a second promotion. */
export async function createPromotion(client, storeId, body) {
  const { data } = await client.post(`${base(storeId)}/promotions`, body);
  return data;
}

/** `PUT /promotions/{id}`: replaces the promotion, its rules and its single application method. */
export async function updatePromotion(client, storeId, promotionId, body) {
  const { data } = await client.put(`${base(storeId)}/promotions/${segment(promotionId)}`, body);
  return data;
}

/** `GET /promotion-campaigns?page=&limit=`: `{ id, name, description, campaignIdentifier, campaignType, startsAt, endsAt, budget, … }`. */
export async function listCampaigns(client, storeId, params = {}, signal) {
  return toPage(await client.get(`${base(storeId)}/promotion-campaigns`, { query: clean({ page: 0, limit: 20, ...params }), signal }));
}

export async function fetchCampaign(client, storeId, campaignId, signal) {
  const { data } = await client.get(`${base(storeId)}/promotion-campaigns/${segment(campaignId)}`, { signal });
  return data;
}

/** `POST /promotion-campaigns` (`STANDARD` only): answered with the campaign (200). Not replay-safe (`409 identifierInUse`). */
export async function createCampaign(client, storeId, body) {
  const { data } = await client.post(`${base(storeId)}/promotion-campaigns`, body);
  return data;
}

export async function updateCampaign(client, storeId, campaignId, body) {
  const { data } = await client.put(`${base(storeId)}/promotion-campaigns/${segment(campaignId)}`, body);
  return data;
}

/** `PUT /promotion-campaigns/{id}/budget`: creates the budget or changes its limit (type, currency and attribute only while it has no usage). Answered with the budget. */
export async function putCampaignBudget(client, storeId, campaignId, body) {
  const { data } = await client.put(`${base(storeId)}/promotion-campaigns/${segment(campaignId)}/budget`, body);
  return data;
}

// Survey reward assignments (backend E05-T08, ADR-037 §6). Platform routes: a platform admin with
// `platform.promotion.manage` (platform codes are empty in /iam/me without MFA) assigns a promotion to a store for
// survey rewards; a store code or a clerk gets 403. Not under a store path: the store is the target, not the context.
const rewardBase = (storeId) => `/system/pricing/stores/${segment(storeId)}/survey-reward-promotions`;

/** `GET …/survey-reward-promotions`: `[{ storeId, promotionId, code, usageLimit, used, assignedAt }]` (a plain list). */
export async function listSurveyRewardPromotions(client, storeId, signal) {
  const { data } = await client.get(rewardBase(storeId), { signal });
  return data ?? [];
}

/**
 * `PUT …/{promotionId}`: assigns (idempotent). Refusals: `storeNotFound`, `promotionNotFound`, `promotionInactive`,
 * `automaticPromotion`, `noBudget` (the promotion needs a usage limit, which is the reward budget).
 */
export async function assignSurveyRewardPromotion(client, storeId, promotionId) {
  const { data } = await client.put(`${rewardBase(storeId)}/${segment(promotionId)}`);
  return data;
}

/** `DELETE …/{promotionId}` (204): stops new codes only; codes already issued stay valid. A replay is a 404. */
export async function unassignSurveyRewardPromotion(client, storeId, promotionId) {
  await client.delete(`${rewardBase(storeId)}/${segment(promotionId)}`);
}

// Slot markdown rules (TASK-028 slice 1; backend E05-T09, ADR-046; `SlotMarkdownController`, `pricing.manage` in the path
// store or `platform.pricing.manage`). A rule changes through a full replace (`PATCH`) that carries its `version` (409 when
// stale). Resource kinds are `FACILITY` and `SESSION` only; weekdays 1 (Monday) to 7 (Sunday); discounts, occupancy and
// multipliers are in basis points (1/100 of a percent). Lists answer `{ data, meta }`.

/** `GET /slot-markdown-rules?page=&limit=`: rules with their tiers (`SlotMarkdownRuleView`). */
export async function listSlotMarkdownRules(client, storeId, params = {}, signal) {
  return toPage(await client.get(`${base(storeId)}/pricing/slot-markdown-rules`, { query: clean({ page: 0, limit: 20, ...params }), signal }));
}

/** `GET /slot-markdown-rules/{id}`. */
export async function fetchSlotMarkdownRule(client, storeId, ruleId, signal) {
  const { data } = await client.get(`${base(storeId)}/pricing/slot-markdown-rules/${segment(ruleId)}`, { signal });
  return data;
}

/** `POST /slot-markdown-rules`: not replay-safe (a replay is a second rule; overlapping tiers of one rule are refused, two rules are not). */
export async function createSlotMarkdownRule(client, storeId, body) {
  const { data } = await client.post(`${base(storeId)}/pricing/slot-markdown-rules`, body);
  return data;
}

/** `PATCH /slot-markdown-rules/{id}`: replaces every field; `version` is required. */
export async function updateSlotMarkdownRule(client, storeId, ruleId, body) {
  const { data } = await client.patch(`${base(storeId)}/pricing/slot-markdown-rules/${segment(ruleId)}`, body);
  return data;
}

/** `DELETE /slot-markdown-rules/{id}`. */
export async function deleteSlotMarkdownRule(client, storeId, ruleId) {
  await client.delete(`${base(storeId)}/pricing/slot-markdown-rules/${segment(ruleId)}`);
}

/**
 * `POST /slot-markdown-rules/preview`: the price of one slot for the given facts; nothing is saved. Answers `{ amount,
 * currencyCode, source (BASE | OVERRIDE | MARKDOWN), ruleId, tierId, overrideId, discountBp, multiplierBp, occupancyBp,
 * excludesPromotions, evaluatedAt, nextChangeAt }`.
 */
export async function previewSlotPrice(client, storeId, body) {
  const { data } = await client.post(`${base(storeId)}/pricing/slot-markdown-rules/preview`, body);
  return data;
}

// Slot price overrides (TASK-028 slice 2; backend E05-T09, ADR-046 D6; same controller, same codes as the rules). An
// override sets a fixed price (`FIXED`) or turns the markdown off (`NO_MARKDOWN`) for slots whose local date falls in a
// range. Null kinds or resource IDs match all. `PATCH` replaces every field and carries `version` (409 when stale).

/** `GET /slot-price-overrides?page=&limit=` (`SlotPriceOverrideView`). */
export async function listSlotPriceOverrides(client, storeId, params = {}, signal) {
  return toPage(await client.get(`${base(storeId)}/pricing/slot-price-overrides`, { query: clean({ page: 0, limit: 20, ...params }), signal }));
}

/** `GET /slot-price-overrides/{id}`. */
export async function fetchSlotPriceOverride(client, storeId, overrideId, signal) {
  const { data } = await client.get(`${base(storeId)}/pricing/slot-price-overrides/${segment(overrideId)}`, { signal });
  return data;
}

/** `POST /slot-price-overrides`: not replay-safe (a replay is a second override). */
export async function createSlotPriceOverride(client, storeId, body) {
  const { data } = await client.post(`${base(storeId)}/pricing/slot-price-overrides`, body);
  return data;
}

/** `PATCH /slot-price-overrides/{id}`: replaces every field; `version` is required. */
export async function updateSlotPriceOverride(client, storeId, overrideId, body) {
  const { data } = await client.patch(`${base(storeId)}/pricing/slot-price-overrides/${segment(overrideId)}`, body);
  return data;
}

/** `DELETE /slot-price-overrides/{id}`. */
export async function deleteSlotPriceOverride(client, storeId, overrideId) {
  await client.delete(`${base(storeId)}/pricing/slot-price-overrides/${segment(overrideId)}`);
}
