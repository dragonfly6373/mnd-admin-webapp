// Form helpers for a survey's target (TASK-029 slice 4, backend E16-T17).
export const MAX_GROUPS = 50;

/** The saved target as form values. */
export function targetToDraft(target) {
  return {
    groupIds: target?.customerGroupIds ?? [],
    amount: target?.minOrderTotal ? String(target.minOrderTotal.amount) : '',
    currency: target?.minOrderTotal?.currencyCode ?? '',
  };
}

/** Field errors for a draft; `{}` when it can be sent. */
export function validateTarget(draft, { postDelivery }) {
  const errors = {};
  if (draft.groupIds.length > MAX_GROUPS) errors.groups = `Choose at most ${MAX_GROUPS} groups.`;
  const hasAmount = draft.amount.trim() !== '';
  const hasCurrency = draft.currency.trim() !== '';
  if (hasAmount || hasCurrency) {
    if (!postDelivery) errors.amount = 'A minimum order total is only for surveys sent after delivery.';
    else if (!hasAmount || !/^\d+(\.\d{1,4})?$/.test(draft.amount.trim()) || Number(draft.amount) <= 0) errors.amount = 'Enter an amount above 0 with at most 4 decimals.';
    if (!/^[A-Z]{3}$/.test(draft.currency.trim())) errors.currency = 'Enter a 3-letter upper-case currency code, such as VND.';
  }
  return errors;
}

/** The PUT body: both parts empty clears the target (the survey is for everyone again). */
export function toTargetBody(draft, version) {
  const body = { version };
  if (draft.groupIds.length) body.customerGroupIds = draft.groupIds;
  if (draft.amount.trim()) body.minOrderTotal = { amount: draft.amount.trim(), currencyCode: draft.currency.trim() };
  return body;
}

/** Link code rule: a lower-case letter, then letters, digits or `_` (1 to 40). */
export const CODE_PATTERN = /^[a-z][A-Za-z0-9_]{0,39}$/;

export function validateChannel({ code, label, maxResponses }) {
  const errors = {};
  if (!CODE_PATTERN.test(code.trim())) errors.code = 'Start with a lower-case letter, then letters, digits or _ (up to 40).';
  if (!label.trim() || label.trim().length > 100) errors.label = 'Enter a name of 1 to 100 characters.';
  if (maxResponses.trim() && !/^[1-9]\d{0,8}$/.test(maxResponses.trim())) errors.maxResponses = 'Enter a whole number above 0, or leave it empty for no limit.';
  return errors;
}

export function toChannelBody({ code, label, maxResponses }) {
  const body = { code: code.trim(), label: label.trim() };
  if (maxResponses.trim()) body.maxResponses = Number(maxResponses);
  return body;
}
