// The store's idea category list as a form (TASK-030, backend E16-T11 D3 = A): replace-all, at most 20 codes, each code
// `[a-z0-9_]{1,40}` and unique, with a vi and/or en label of 1-60 characters.
export const CATEGORY_MAX = 20;
export const LABEL_MAX = 60;
const CODE = /^[a-z0-9_]{1,40}$/;

/** Form rows from the backend list; every row has a local `key` so reordering keeps its inputs. */
export function categoryRows(list) {
  return (list?.categories ?? []).map((c, i) => ({ key: `c${i}-${c.code}`, code: c.code, vi: c.labels?.vi ?? '', en: c.labels?.en ?? '' }));
}

/** Returns `{ errors: { [key]: { code?, label? }, list? }, categories }`; `categories` is null while a check fails. */
export function checkCategories(rows) {
  const errors = {};
  if (rows.length > CATEGORY_MAX) errors.list = `At most ${CATEGORY_MAX} categories are allowed.`;
  const seen = new Set();
  const categories = [];
  for (const row of rows) {
    const code = row.code.trim();
    const vi = row.vi.trim();
    const en = row.en.trim();
    const rowErrors = {};
    if (!CODE.test(code)) rowErrors.code = 'Use 1 to 40 lowercase letters, digits or underscores.';
    else if (seen.has(code)) rowErrors.code = 'This code is already in the list.';
    seen.add(code);
    if (!vi && !en) rowErrors.label = 'Give a label in Vietnamese or English.';
    else if (vi.length > LABEL_MAX || en.length > LABEL_MAX) rowErrors.label = `A label can be at most ${LABEL_MAX} characters.`;
    if (Object.keys(rowErrors).length) errors[row.key] = rowErrors;
    const labels = {};
    if (vi) labels.vi = vi;
    if (en) labels.en = en;
    categories.push({ code, labels });
  }
  return { errors, categories: Object.keys(errors).length ? null : categories };
}

/** Whether the rows differ from the saved list (so Save stays off for a no-op). */
export function sameCategories(rows, list) {
  const check = checkCategories(rows);
  if (!check.categories) return false;
  const saved = categoryRows(list);
  return JSON.stringify(check.categories) === JSON.stringify(checkCategories(saved).categories);
}
