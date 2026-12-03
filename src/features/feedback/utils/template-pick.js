// Picks what a store can copy from the template list (TASK-034 slice 1).

/** One entry per template code: its newest version that is not retired (the list is by code, newest first). */
export function copyableTemplates(list) {
  const seen = new Set();
  const result = [];
  for (const t of list ?? []) {
    if (t.retiredAt || t.status === 'retired' || seen.has(t.code)) continue;
    seen.add(t.code);
    result.push(t);
  }
  return result;
}
