// The reconciliation worklist kind filter (TASK-053, store E07-T35). The store accepts only the lowercase values
// `capture` and `refund`; anything else is a 400, so nothing else is ever sent.
export const WORKLIST_KINDS = Object.freeze(['capture', 'refund']);

/** The URL or select value as a kind the store accepts, or '' (All) for anything else, an edited URL included. */
export function normalizeWorklistKind(value) {
  return WORKLIST_KINDS.includes(value) ? value : '';
}

/** The query of one worklist page: `operationKind` only for a valid kind. */
export function worklistQuery({ page = 0, limit = 30, operationKind } = {}) {
  const kind = normalizeWorklistKind(operationKind);
  return kind ? { page, limit, operationKind: kind } : { page, limit };
}
