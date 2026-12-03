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

/**
 * The picker options: "No reward", then every promotion assigned to the store (code, and the budget used so far), then,
 * when the saved promotion is no longer assigned, the saved ID so the form does not silently drop it.
 */
export function rewardOptions(assigned, savedId) {
  const options = [{ value: '', label: 'No reward' }];
  for (const item of assigned) {
    const budget = item.usageLimit == null ? '' : ` (${item.used ?? 0} of ${item.usageLimit} used)`;
    options.push({ value: item.promotionId, label: `${item.code}${budget}` });
  }
  if (savedId && !assigned.some((item) => item.promotionId === savedId)) {
    options.push({ value: savedId, label: `${savedId} (no longer assigned to this store)` });
  }
  return options;
}
