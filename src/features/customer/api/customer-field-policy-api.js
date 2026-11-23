// The per-store customer field policy (TASK-010). Contract: mnd-store-api modules/customer
// CustomerFieldPolicyController, CustomerFieldPolicyService, CustomerFieldPolicyView and CustomerFieldPolicyRequest
// (backend E06-T12 OD3, OD6). Human sessions only; API keys get 403.
//
// - GET: `customer.read` in the path store or the platform code `platform.customer.field_policy.manage`. A store
//   that never saved a policy reads as every flag false with `updatedAt` null (base fields only).
// - PUT: the platform code only, then the body rule, an active store (404), and one STORE_SETTINGS_CHANGE step-up
//   proof bound to the store (X-Step-Up-Token). The proof is consumed even when nothing changed.

const policyPath = (storeId) => `/stores/${encodeURIComponent(storeId)}/customer-field-policy`;

/** The five flags, in the backend's order. */
export const POLICY_FLAGS = Object.freeze(['email', 'phone', 'addresses', 'addressPhone', 'riskScore']);

/** `{ storeId, email, phone, addresses, addressPhone, riskScore, updatedAt }`. */
export async function getFieldPolicy(client, storeId, signal) {
  const { data } = await client.get(policyPath(storeId), { signal });
  return data;
}

/**
 * Replaces the whole policy. Every flag is required (a missing one is a 400 with that field), and `addressPhone`
 * needs `addresses` (a 400 "addressPhone: requires addresses"). Returns the saved policy.
 */
export async function saveFieldPolicy(client, storeId, flags, { headers } = {}) {
  const body = Object.fromEntries(POLICY_FLAGS.map((key) => [key, Boolean(flags[key])]));
  const { data } = await client.put(policyPath(storeId), body, { headers });
  return data;
}
