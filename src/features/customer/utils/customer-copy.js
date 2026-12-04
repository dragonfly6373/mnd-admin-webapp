// Labels, permission codes and filter helpers for staff customer reads and store groups (TASK-010, backend E06-T12,
// E06-T07).
import { ErrorKind, isApiRequestError } from '@common/api/api-error.js';
import { describeError } from '@common/components/feedback/ErrorState.jsx';

/** Backend permission codes (E06-T12 V053; E08-T06-A V048; E06-T07). */
export const Codes = Object.freeze({
  CUSTOMER_READ: 'customer.read',
  CUSTOMER_CONTACT_READ: 'customer.contact.read',
  CUSTOMER_GROUPS_MANAGE: 'customer.groups.manage',
  ORDER_READ: 'order.read',
  /** Platform code (ADR-036): edits any store's customer field policy. */
  PLATFORM_FIELD_POLICY_MANAGE: 'platform.customer.field_policy.manage',
});

/** `relation`: how a customer is related to the store (OD7). Empty = either. */
export const RELATION_OPTIONS = [
  { value: '', label: 'Ordered or in a group' },
  { value: 'order', label: 'Has ordered here' },
  { value: 'group', label: 'In a store group' },
];

/** `hasAccount` (OD7). Empty = either. */
export const ACCOUNT_OPTIONS = [
  { value: '', label: 'Any' },
  { value: 'true', label: 'Has an account' },
  { value: 'false', label: 'Guest' },
];

export const ACCOUNT_LABEL = { true: 'Account', false: 'Guest' };

/** "Lan Nguyen", the company, or the ID when the customer has neither. */
export function customerName(customer) {
  if (!customer) return '';
  const name = [customer.firstName, customer.lastName].filter(Boolean).join(' ');
  return name || customer.companyName || customer.id;
}

export const SEARCH_MIN = 2;
export const SEARCH_MAX = 100;

/**
 * `q` must be 2 to 100 characters after trimming on the backend (OD7). Keep the trimmed text in the URL, and send it
 * only once it is long enough: a one-letter search would be a 400.
 */
export const normalizeSearch = (text) => text.trim().slice(0, SEARCH_MAX);
export const searchToSend = (q) => (q && q.length >= SEARCH_MIN ? q : undefined);

/** `hasAccount` from the URL ('true' | 'false' | ''), as the backend's boolean or nothing. */
export const accountFilter = (value) => (value === 'true' ? true : value === 'false' ? false : undefined);

/**
 * The fields a store's field policy adds beyond the base set (OD3), with labels. Contact fields also need
 * `customer.contact.read` to be shown in full (OD4-A); the backend masks them otherwise.
 */
export const POLICY_FIELDS = [
  { key: 'email', label: 'Email', contact: true, help: "The customer's email address." },
  { key: 'phone', label: 'Phone', contact: true, help: "The customer's phone number." },
  { key: 'addresses', label: 'Addresses', contact: true, help: 'Saved addresses: recipient names, street lines, city and postal code.' },
  {
    key: 'addressPhone',
    label: 'Address phones',
    contact: true,
    requires: 'addresses',
    help: 'The phone number on each address and when it was verified. Needs Addresses.',
  },
  { key: 'riskScore', label: 'Risk score', contact: false, help: 'The risk score and when it was last updated. Not contact data.' },
];

/** Labels of the policy fields that are on (`true`) or off (`false`). A missing policy counts as all off. */
export function policyFields(policy, on = true) {
  return POLICY_FIELDS.filter((f) => Boolean(policy?.[f.key]) === on).map((f) => f.label);
}

/** True when the policy shows at least one contact field. */
export const showsContact = (policy) => POLICY_FIELDS.some((f) => f.contact && policy?.[f.key]);

/** The policy's five flags as an editable draft. A missing policy counts as all off (base fields only). */
export const policyDraft = (policy) => Object.fromEntries(POLICY_FIELDS.map((f) => [f.key, Boolean(policy?.[f.key])]));

/**
 * The draft with one flag changed. `addressPhone` needs `addresses` (backend S2-a: a 400 otherwise), so turning
 * addresses off turns address phones off too, and address phones cannot be turned on alone.
 */
export function withPolicyFlag(draft, key, on) {
  const next = { ...draft, [key]: on };
  for (const field of POLICY_FIELDS) {
    if (field.requires && !next[field.requires]) next[field.key] = false;
  }
  return next;
}

/** True when both drafts allow the same fields. */
export const samePolicy = (a, b) => POLICY_FIELDS.every((f) => Boolean(a?.[f.key]) === Boolean(b?.[f.key]));

/** `CustomerGroupCreateRequest.name`: required, at most 255 characters. Customer IDs are 1–255 characters. */
export const GROUP_NAME_MAX = 255;
export const CUSTOMER_ID_MAX = 255;

const FAILURE_BY_KIND = {
  [ErrorKind.FORBIDDEN]: 'You do not have permission to manage customer groups in the current store.',
  [ErrorKind.NOT_FOUND]: 'No active customer has this ID, or the group was deleted. The page was refreshed.',
};

/** One sentence for a failed group action, for a toast or a dialog. Conflicts carry the backend's own message. */
export function describeGroupFailure(error) {
  if (!isApiRequestError(error)) return describeError(error).body;
  if (FAILURE_BY_KIND[error.kind]) return FAILURE_BY_KIND[error.kind];
  if (error.kind === ErrorKind.VALIDATION) {
    return error.formErrors[0] ?? Object.values(error.fieldErrors)[0]?.[0] ?? 'Check the details and try again.';
  }
  return describeError(error).body;
}

/** `contactType` of a staff-visible contact phone (backend E06-T09). */
export const CONTACT_TYPE_LABEL = { EMERGENCY: 'Emergency contact', NOTIFICATION: 'Important notifications' };
export const CONTACT_TYPE_ORDER = ['EMERGENCY', 'NOTIFICATION'];

/** The phones grouped by type in a fixed order; a type the backend adds later is listed after the known ones. */
export function groupContactPhones(phones) {
  const types = [...CONTACT_TYPE_ORDER, ...new Set((phones ?? []).map((p) => p.contactType))].filter((t, i, all) => all.indexOf(t) === i);
  return types
    .map((type) => ({ type, label: CONTACT_TYPE_LABEL[type] ?? type, phones: (phones ?? []).filter((p) => p.contactType === type) }))
    .filter((group) => group.phones.length > 0);
}
