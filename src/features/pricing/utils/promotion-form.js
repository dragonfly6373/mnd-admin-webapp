// Promotion form (TASK-008 slice 2, backend E05-T11 `StaffPromotionRequest`, `StaffApplicationMethodInput`,
// `StaffPromotionRuleInput`; Pricing SAD §8, §12). A staff write is a `standard` promotion with one `fixed` or
// `percentage` method; anything else is read only. The backend checks everything again and is final.
import { compareDecimal, currencyDigits, DECIMAL, fromMinor, normalizeCurrencyCode, toMinor } from '@common/utils/money.js';
import { ATTRIBUTE, ATTRIBUTE_HELP, errorKey, joinValues, newKey, RULE_MAX, splitValues, textOrNull, VALUES_MAX } from './pricing-form.js';

export const CODE_MAX = 255;
export const OPERATORS = [
  { value: 'eq', label: 'is equal to' },
  { value: 'ne', label: 'is not equal to' },
  { value: 'in', label: 'is one of' },
  { value: 'gte', label: 'is at least' },
  { value: 'gt', label: 'is above' },
  { value: 'lte', label: 'is at most' },
  { value: 'lt', label: 'is below' },
];
const ORDERED = new Set(['gte', 'gt', 'lte', 'lt']);
export const METHOD_TYPES = [{ value: 'fixed', label: 'Fixed amount off' }, { value: 'percentage', label: 'Percentage off' }];
export const TARGET_TYPES = [{ value: 'order', label: 'The order' }, { value: 'items', label: 'Items' }, { value: 'shipping_methods', label: 'Shipping methods' }];
export const ALLOCATIONS = [{ value: 'each', label: 'Each item' }, { value: 'across', label: 'Shared across items' }, { value: 'once', label: 'Once' }];
export const PROMOTION_STATUS_OPTIONS = [{ value: 'draft', label: 'Draft' }, { value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }];
const text = (v) => (v === null || v === undefined ? '' : String(v).trim());

export const newRule = () => ({ key: newKey('prule'), attribute: '', operator: 'eq', description: '', values: '' });
const toRules = (rules) => (rules ?? []).map((r) => ({ key: newKey('prule'), attribute: r.attribute, operator: r.operator, description: r.description ?? '', values: joinValues(r.values) }));

/**
 * Why staff cannot write this promotion (backend E05-T11 policy (b): `buyget`, quantity limits and buy rules are read
 * only, `409`), or null when they can. Decided from the shape the backend returns, never from a message.
 */
export function readOnlyReason(promotion) {
  if (!promotion) return null;
  const method = promotion.applicationMethod;
  if (promotion.type !== 'standard') return 'This promotion is not a standard promotion (for example buy-and-get). Staff can read it, but only the system changes it.';
  if (method && (method.type === 'buyget' || method.maxQuantity != null || method.applyToQuantity != null || method.buyRulesMinQuantity != null || method.buyRules?.length)) {
    return 'This promotion has quantity limits or buy rules. Staff can read it, but changing it here would clear them, so the backend refuses.';
  }
  return null;
}

/** A saved promotion (or nothing, for a new one) -> the form. */
export function toForm(promotion, precisions = new Map()) {
  const method = promotion?.applicationMethod;
  const digits = method?.currencyCode ? (precisions.get(method.currencyCode) ?? currencyDigits(method.currencyCode)) : null;
  const minor = digits === null || digits === undefined ? null : toMinor(method.value, digits);
  return {
    code: promotion?.code ?? '',
    status: promotion?.status ?? 'draft',
    automatic: promotion?.automatic ?? false,
    taxInclusive: promotion?.taxInclusive ?? false,
    campaignId: promotion?.campaignId ?? '',
    usageLimit: promotion?.usageLimit == null ? '' : String(promotion.usageLimit),
    rules: toRules(promotion?.rules),
    method: {
      type: method?.type ?? 'fixed',
      targetType: method?.targetType ?? 'order',
      allocation: method?.allocation ?? 'once',
      value: method ? (minor === null ? text(method.value) : fromMinor(minor, digits)) : '',
      currencyCode: method?.currencyCode ?? '',
      targetRules: toRules(method?.targetRules),
    },
  };
}

const ruleSig = (rules) => rules.map((r) => [text(r.attribute), r.operator, text(r.description), splitValues(r.values)]);
export const formSignature = (f) =>
  JSON.stringify([text(f.code), f.status, f.automatic, f.taxInclusive, f.campaignId, text(f.usageLimit), ruleSig(f.rules), f.method.type, f.method.targetType, f.method.allocation, text(f.method.value), text(f.method.currencyCode).toUpperCase(), ruleSig(f.method.targetRules)]);

function checkRules(rules, list, errors) {
  if (rules.length > RULE_MAX) errors[list] = `Use at most ${RULE_MAX} rules.`;
  rules.forEach((rule, index) => {
    const attribute = text(rule.attribute);
    if (!ATTRIBUTE.test(attribute)) errors[errorKey(list, index, 'attribute')] = attribute ? ATTRIBUTE_HELP : 'Enter an attribute.';
    const values = splitValues(rule.values);
    const key = errorKey(list, index, 'values');
    if (!values.length) errors[key] = 'Enter at least one value.';
    else if (values.length > VALUES_MAX) errors[key] = `Use at most ${VALUES_MAX} values.`;
    else if (values.some((v) => v.length > 255)) errors[key] = 'Each value has at most 255 characters.';
    else if (ORDERED.has(rule.operator)) {
      if (values.length !== 1) errors[key] = 'A comparison takes exactly one value.';
      else if (!DECIMAL.test(values[0].replace(',', '.'))) errors[key] = 'Enter a number, such as 100000.';
    }
    if (text(rule.description).length > 500) errors[errorKey(list, index, 'description')] = 'Use at most 500 characters.';
  });
}

const ruleBody = (rules) => rules.map((r) => ({ attribute: text(r.attribute), operator: r.operator, description: textOrNull(r.description), values: splitValues(r.values).map((v) => (ORDERED.has(r.operator) ? v.replace(',', '.') : v)) }));

/** @returns {{ errors: Record<string, string>, body: object | null }} */
export function checkPromotion(f, precisions = new Map()) {
  const errors = {};
  const code = text(f.code);
  if (!code) errors.code = 'Enter a code.';
  else if (code.length > CODE_MAX) errors.code = `Use at most ${CODE_MAX} characters.`;
  const limitText = text(f.usageLimit);
  if (limitText && !/^\d{1,9}$/.test(limitText)) errors.usageLimit = 'Enter a whole number of 0 or more, or leave it empty for no limit.';
  checkRules(f.rules, 'rules', errors);
  checkRules(f.method.targetRules, 'applicationMethod.targetRules', errors);

  const { type, targetType, allocation } = f.method;
  if (targetType === 'order' && allocation !== 'once') errors['applicationMethod.allocation'] = 'An order discount is applied once.';
  const valueText = text(f.method.value).replace(',', '.');
  let value = null;
  let currency = null;
  if (!valueText) errors['applicationMethod.value'] = 'Enter a value.';
  else if (!DECIMAL.test(valueText)) errors['applicationMethod.value'] = 'Enter a number of 0 or more, such as 50000 or 10.';
  else if (type === 'percentage') {
    if (compareDecimal(valueText, '100') > 0) errors['applicationMethod.value'] = 'A percentage is at most 100.';
    else value = valueText;
  } else {
    const typed = text(f.method.currencyCode);
    currency = normalizeCurrencyCode(typed);
    const digits = currency === null ? null : (precisions.get(currency) ?? currencyDigits(currency));
    if (!typed) errors['applicationMethod.currencyCode'] = 'Choose a currency.';
    else if (digits === null) errors['applicationMethod.currencyCode'] = 'Enter a three-letter currency code, such as VND.';
    else {
      const minor = toMinor(valueText, digits);
      if (minor === null) errors['applicationMethod.value'] = digits ? `${currency} amounts have at most ${digits} decimal places.` : `${currency} amounts have no decimal places.`;
      else value = fromMinor(minor, digits);
    }
  }
  if (Object.keys(errors).length) return { errors, body: null };
  return {
    errors,
    body: {
      code,
      status: f.status,
      automatic: f.automatic,
      taxInclusive: f.taxInclusive,
      campaignId: f.campaignId || null,
      usageLimit: limitText ? Number(limitText) : null,
      applicationMethod: { type, targetType, allocation, value, currencyCode: type === 'percentage' ? null : currency, targetRules: ruleBody(f.method.targetRules) },
      rules: ruleBody(f.rules),
    },
  };
}
