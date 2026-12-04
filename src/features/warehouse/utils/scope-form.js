// The staff location scope form (TASK-058, backend ADR-102 D2). A person is either unrestricted (no scope rows, `[]`) or
// limited to a chosen set of locations. The set is replaced as a whole, so the body is always the full list.

/** `{ restricted, ids }` draft from a saved scope (`{ restricted, locationIds }`). */
export function toScopeDraft(scope) {
  return { restricted: Boolean(scope?.restricted), ids: [...(scope?.locationIds ?? [])].sort() };
}

/** The `PUT` body: `[]` clears the restriction. Sorted, so equal sets give equal bodies (and the same retry key check). */
export function scopeBody(draft) {
  return draft.restricted ? [...new Set(draft.ids)].sort() : [];
}

/** True when the draft would change what is saved (Save stays disabled otherwise). */
export function scopeChanged(saved, draft) {
  return JSON.stringify(scopeBody(toScopeDraft(saved))) !== JSON.stringify(scopeBody(draft));
}

/** `{ error }` or `{ locationIds }`. Limited to nobody is not a scope: say so instead of sending `[]` (which unrestricts). */
export function checkScope(draft, knownIds) {
  if (!draft.restricted) return { locationIds: [] };
  const ids = scopeBody(draft);
  if (ids.length === 0) return { error: 'Choose at least one location, or choose "All locations". An empty list would remove the limit.' };
  if (knownIds && ids.some((id) => !knownIds.includes(id))) return { error: 'One of the chosen locations is not available to you any more. Reload and choose again.' };
  return { locationIds: ids };
}

/** Locations in a saved scope that the caller's own list does not offer (shown, kept, and named by id). */
export function hiddenScopeIds(saved, offeredIds) {
  return (saved?.locationIds ?? []).filter((id) => !offeredIds.includes(id));
}
