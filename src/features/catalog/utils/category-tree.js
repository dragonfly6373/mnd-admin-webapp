// Category tree and form (TASK-007, backend E04-T08 S2). The backend keeps the tree (`parentCategoryId`, `depth`
// 0–9, sorted by rank); these helpers draw it and stop moves the backend would reject.
import { HANDLE_PATTERN, LIMITS } from './product-form.js';

export const MAX_DEPTH = 9;
const byRank = (a, b) => a.rank - b.rank || a.name.localeCompare(b.name);

/**
 * TreeView nodes from the flat list. A category whose parent is not in the list (beyond the loaded pages) is shown
 * as a root, so nothing disappears.
 */
export function buildTree(categories, label = (c) => c.name) {
  const ids = new Set(categories.map((c) => c.id));
  const children = new Map();
  for (const category of categories) {
    const parent = category.parentCategoryId && ids.has(category.parentCategoryId) ? category.parentCategoryId : null;
    if (!children.has(parent)) children.set(parent, []);
    children.get(parent).push(category);
  }
  const toNode = (category) => {
    const kids = (children.get(category.id) ?? []).sort(byRank).map(toNode);
    return { id: category.id, label: label(category), ...(kids.length && { children: kids }) };
  };
  return (children.get(null) ?? []).sort(byRank).map(toNode);
}

/** The category and every category below it. */
export function subtreeIds(categories, rootId) {
  const result = new Set([rootId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const c of categories) {
      if (c.parentCategoryId && result.has(c.parentCategoryId) && !result.has(c.id)) {
        result.add(c.id);
        grew = true;
      }
    }
  }
  return result;
}

/** How many levels lie below the category (0 for a leaf). */
export function heightBelow(categories, rootId) {
  const below = categories.filter((c) => c.id !== rootId && subtreeIds(categories, rootId).has(c.id));
  const root = categories.find((c) => c.id === rootId);
  return below.reduce((max, c) => Math.max(max, c.depth - (root?.depth ?? 0)), 0);
}

/**
 * Parents a category may take: not itself or a descendant, and deep enough room for its subtree.
 * `category` null = a new category (any parent above the last level).
 */
export function parentChoices(categories, category) {
  const blocked = category ? subtreeIds(categories, category.id) : new Set();
  const height = category ? heightBelow(categories, category.id) : 0;
  return categories.filter((c) => !blocked.has(c.id) && c.depth + 1 + height <= MAX_DEPTH);
}

/** Full path, for pickers: "Clothing › Men › Shirts". */
export function pathLabel(categories, category) {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const names = [];
  let current = category;
  const seen = new Set();
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    names.unshift(current.name);
    current = current.parentCategoryId ? byId.get(current.parentCategoryId) : null;
  }
  return names.join(' › ');
}

export function toCategoryDraft(category, parentId = '') {
  return {
    name: category?.name ?? '',
    handle: category?.handle ?? '',
    description: category?.description ?? '',
    parentCategoryId: category ? category.parentCategoryId ?? '' : parentId,
    active: category?.active ?? false,
    internal: category?.internal ?? false,
    rank: String(category?.rank ?? 0),
  };
}

const text = (v) => (v ?? '').trim();

export function createCategoryBody(draft) {
  const body = { name: text(draft.name), active: draft.active, internal: draft.internal, rank: Number(draft.rank) };
  if (text(draft.handle)) body.handle = text(draft.handle);
  if (text(draft.description)) body.description = text(draft.description);
  if (draft.parentCategoryId) body.parentCategoryId = draft.parentCategoryId;
  return body;
}

/** Only what changed, or null. `parentCategoryId: ""` moves it to the root; `description: ""` clears it. */
export function updateCategoryBody(category, draft) {
  const body = {};
  if (text(draft.name) !== category.name) body.name = text(draft.name);
  if (text(draft.handle) !== category.handle) body.handle = text(draft.handle);
  if (text(draft.description) !== (category.description ?? '')) body.description = text(draft.description);
  if (draft.parentCategoryId !== (category.parentCategoryId ?? '')) body.parentCategoryId = draft.parentCategoryId;
  if (draft.active !== category.active) body.active = draft.active;
  if (draft.internal !== category.internal) body.internal = draft.internal;
  if (Number(draft.rank) !== category.rank) body.rank = Number(draft.rank);
  return Object.keys(body).length ? body : null;
}

/** @returns {Record<string, string>} */
export function validateCategory(draft, category = null) {
  const errors = {};
  if (!text(draft.name)) errors.name = 'Enter a name.';
  else if (text(draft.name).length > LIMITS.text) errors.name = `Use at most ${LIMITS.text} characters.`;
  const handle = text(draft.handle);
  if (handle && !HANDLE_PATTERN.test(handle)) errors.handle = 'Use lowercase letters and digits, with single hyphens between words.';
  else if (!handle && category) errors.handle = 'Enter a handle.';
  if (text(draft.description).length > 5000) errors.description = 'Use at most 5000 characters.';
  if (!/^\d+$/.test(text(draft.rank))) errors.rank = 'Enter a whole number of 0 or more.';
  return errors;
}

export function toCollectionDraft(collection) {
  return { title: collection?.title ?? '', handle: collection?.handle ?? '' };
}

export function collectionBody(collection, draft) {
  const body = {};
  if (!collection || text(draft.title) !== collection.title) body.title = text(draft.title);
  if (collection ? text(draft.handle) !== collection.handle : text(draft.handle)) body.handle = text(draft.handle);
  return Object.keys(body).length ? body : null;
}

export function validateCollection(draft, collection = null) {
  const errors = {};
  if (!text(draft.title)) errors.title = 'Enter a title.';
  else if (text(draft.title).length > LIMITS.text) errors.title = `Use at most ${LIMITS.text} characters.`;
  const handle = text(draft.handle);
  if (handle && !HANDLE_PATTERN.test(handle)) errors.handle = 'Use lowercase letters and digits, with single hyphens between words.';
  else if (!handle && collection) errors.handle = 'Enter a handle.';
  return errors;
}
