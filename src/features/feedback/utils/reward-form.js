// The reward promotion of a store customer survey (TASK-029, backend E16-T20). The promotion ID is typed because no
// store route lists the promotions the platform assigned to the store (ADMIN-REQ-2026-12-03-assigned-reward-promotions).

const MAX_ID = 255;

/** Checks the typed promotion ID; returns `{ promotionId }` as a message, or `{}`. Empty is valid only as "no reward". */
export function validateReward(draft) {
  const id = draft.trim();
  if (id.length > MAX_ID) return { promotionId: `Use at most ${MAX_ID} characters.` };
  return {};
}

/** The body for `PUT …/reward`: the settings version on screen and the promotion ID, or `null` to clear. */
export function toRewardBody(draft, version) {
  const id = draft.trim();
  return { version, promotionId: id === '' ? null : id };
}
