// Campaign and budget forms (TASK-008 slice 2, backend E05-T11 `StaffCampaignRequest`, `StaffCampaignBudgetRequest`;
// Pricing SAD §4, §12). Staff write only `STANDARD` campaigns; credit-retention campaigns fund wallet bonuses and stay
// operator-managed. The backend checks everything again and is final.
import { currencyDigits, DECIMAL, fromMinor, normalizeCurrencyCode, toMinor } from '@common/utils/money.js';
import { ATTRIBUTE, ATTRIBUTE_HELP, fromLocalInput, textOrNull, toLocalInput, windowError } from './pricing-form.js';

export const STANDARD = 'STANDARD';
export const NAME_MAX = 255;
export const IDENTIFIER_MAX = 255;
export const DESCRIPTION_MAX = 2000;
export const BUDGET_TYPES = [
  { value: 'spend', label: 'Total spend (money)' },
  { value: 'usage', label: 'Total uses (count)' },
  { value: 'spend_by_attribute', label: 'Spend per attribute value (money)' },
  { value: 'use_by_attribute', label: 'Uses per attribute value (count)' },
];
export const isSpend = (type) => type === 'spend' || type === 'spend_by_attribute';
export const isByAttribute = (type) => type === 'spend_by_attribute' || type === 'use_by_attribute';
const text = (v) => (v === null || v === undefined ? '' : String(v).trim());

export const isStaffWritable = (campaign) => !campaign || campaign.campaignType === STANDARD;

export function toCampaignForm(campaign) {
  return {
    name: campaign?.name ?? '',
    description: campaign?.description ?? '',
    campaignIdentifier: campaign?.campaignIdentifier ?? '',
    startsAt: toLocalInput(campaign?.startsAt),
    endsAt: toLocalInput(campaign?.endsAt),
  };
}
export const campaignSignature = (f) => JSON.stringify([text(f.name), text(f.description), text(f.campaignIdentifier), f.startsAt, f.endsAt]);

export function checkCampaign(f) {
  const errors = {};
  const name = text(f.name);
  if (!name) errors.name = 'Enter a name.';
  else if (name.length > NAME_MAX) errors.name = `Use at most ${NAME_MAX} characters.`;
  const identifier = text(f.campaignIdentifier);
  if (!identifier) errors.campaignIdentifier = 'Enter an identifier.';
  else if (identifier.length > IDENTIFIER_MAX) errors.campaignIdentifier = `Use at most ${IDENTIFIER_MAX} characters.`;
  if (text(f.description).length > DESCRIPTION_MAX) errors.description = `Use at most ${DESCRIPTION_MAX} characters.`;
  const window = windowError(f.startsAt, f.endsAt);
  if (window) errors[f.startsAt && !fromLocalInput(f.startsAt) ? 'startsAt' : 'endsAt'] = window;
  if (Object.keys(errors).length) return { errors, body: null };
  return {
    errors,
    body: { name, description: textOrNull(f.description), campaignIdentifier: identifier, startsAt: fromLocalInput(f.startsAt), endsAt: fromLocalInput(f.endsAt) },
  };
}

/** A saved budget (or none) -> the form. A limit of null means no cap. */
export function toBudgetForm(budget, precisions = new Map()) {
  const digits = budget?.currencyCode ? (precisions.get(budget.currencyCode) ?? currencyDigits(budget.currencyCode)) : null;
  const minor = digits === null || digits === undefined || budget?.limit == null ? null : toMinor(budget.limit, digits);
  return {
    type: budget?.type ?? 'spend',
    currencyCode: budget?.currencyCode ?? '',
    attribute: budget?.attribute ?? '',
    limit: budget?.limit == null ? '' : minor === null ? text(budget.limit) : fromMinor(minor, digits),
  };
}
export const budgetSignature = (f) => JSON.stringify([f.type, text(f.currencyCode).toUpperCase(), text(f.attribute), text(f.limit)]);

/** Budget rules (backend Q6): spend types need a currency and usage types none; by-attribute types need an attribute and the others none; a usage limit is whole. */
export function checkBudget(f, precisions = new Map()) {
  const errors = {};
  let currency = null;
  if (isSpend(f.type)) {
    const typed = text(f.currencyCode);
    currency = normalizeCurrencyCode(typed);
    if (!typed) errors.currencyCode = 'Choose a currency.';
    else if (currency === null) errors.currencyCode = 'Enter a three-letter currency code, such as VND.';
  }
  const attribute = text(f.attribute);
  if (isByAttribute(f.type) && !ATTRIBUTE.test(attribute)) errors.attribute = attribute ? ATTRIBUTE_HELP : 'Enter the attribute the cap applies to.';
  const limitText = text(f.limit).replace(',', '.');
  let limit = null;
  if (limitText) {
    if (!DECIMAL.test(limitText)) errors.limit = 'Enter a number of 0 or more, or leave it empty for no cap.';
    else if (isSpend(f.type)) {
      const digits = currency === null ? null : (precisions.get(currency) ?? currencyDigits(currency));
      const minor = digits === null ? null : toMinor(limitText, digits);
      if (digits !== null && minor === null) errors.limit = digits ? `${currency} amounts have at most ${digits} decimal places.` : `${currency} amounts have no decimal places.`;
      else if (minor !== null) limit = fromMinor(minor, digits);
    } else if (!/^\d+$/.test(limitText)) errors.limit = 'A usage limit is a whole number.';
    else limit = limitText.replace(/^0+(?=\d)/, '');
  }
  if (Object.keys(errors).length) return { errors, body: null };
  return {
    errors,
    body: { type: f.type, currencyCode: isSpend(f.type) ? currency : null, attribute: isByAttribute(f.type) ? attribute : null, limit },
  };
}
