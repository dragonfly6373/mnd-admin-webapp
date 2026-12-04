// Staff publishable-key management (TASK-043; backend E02-T19, ADR-038 D2/D8; PublishableKeyStaffController). Human sessions
// only. Every call needs `store.api_keys.manage` in the path store (not counted in a `market_stall`) or
// `platform.api_keys.manage`; the three writes also need one STORE_SETTINGS_CHANGE proof (target: the store) in
// `X-Step-Up-Token`. Secret keys are never reachable here.
// - GET    /stores/{storeId}/publishable-keys           -> [{ id, redacted, title, createdBy, createdAt, lastUsedAt, revokedAt, salesChannelIds }]
//   (every non-deleted key, revoked ones included, newest first). No token, digest or salt.
// - POST   same path { title (1-255), salesChannelIds? (<= 20, enabled channels) } -> the key with the full `token`, ONCE.
// - PATCH  …/{keyId} { addSalesChannelIds?, removeSalesChannelIds? } (<= 20 each, at least one, not the same ID in both,
//   a revoked key cannot gain links) -> the key.
// - DELETE …/{keyId} revokes (a repeat keeps the first revocation); 409 while the key still opens an enabled channel.

const base = (storeId) => `/stores/${encodeURIComponent(storeId)}/publishable-keys`;

export async function listApiKeys(client, storeId, signal) {
  const { data } = await client.get(base(storeId), { signal });
  return data ?? [];
}

/** @param {{ title: string, salesChannelIds?: string[] }} body */
export async function createApiKey(client, storeId, body, { headers } = {}) {
  const { data } = await client.post(base(storeId), body, { headers });
  return data;
}

/** @param {{ addSalesChannelIds?: string[], removeSalesChannelIds?: string[] }} body */
export async function updateApiKey(client, storeId, keyId, body, { headers } = {}) {
  const { data } = await client.patch(`${base(storeId)}/${encodeURIComponent(keyId)}`, body, { headers });
  return data;
}

export async function revokeApiKey(client, storeId, keyId, { headers } = {}) {
  const { data } = await client.delete(`${base(storeId)}/${encodeURIComponent(keyId)}`, { headers });
  return data;
}
