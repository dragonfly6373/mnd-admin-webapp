import { describe, expect, it } from 'vitest';
import { buildTree, collectionBody, createCategoryBody, parentChoices, pathLabel, toCategoryDraft, updateCategoryBody, validateCategory } from './category-tree.js';

const cat = (id, name, parentCategoryId, depth, rank = 0) => ({ id, name, handle: id, description: '', parentCategoryId, depth, active: true, internal: false, rank });
const CATEGORIES = [cat('men', 'Men', null, 0, 1), cat('women', 'Women', null, 0, 0), cat('shirts', 'Shirts', 'men', 1), cat('tees', 'Tees', 'shirts', 2), cat('orphan', 'Orphan', 'gone', 3, 5)];

describe('category tree', () => {
  it('nests by parent, sorts by rank, and keeps categories whose parent is not loaded as roots', () => {
    expect(buildTree(CATEGORIES)).toEqual([
      { id: 'women', label: 'Women' },
      { id: 'men', label: 'Men', children: [{ id: 'shirts', label: 'Shirts', children: [{ id: 'tees', label: 'Tees' }] }] },
      { id: 'orphan', label: 'Orphan' },
    ]);
    expect(pathLabel(CATEGORIES, CATEGORIES[3])).toBe('Men › Shirts › Tees');
  });

  it('a category cannot move under itself or its descendants, or below the last level', () => {
    expect(parentChoices(CATEGORIES, CATEGORIES[0]).map((c) => c.id)).toEqual(['women', 'orphan']);
    const deep = [cat('a', 'A', null, 0), cat('b', 'B', 'a', 1), cat('z', 'Z', null, 8)];
    expect(parentChoices(deep, deep[0]).map((c) => c.id)).toEqual([]); // a has one level below it: under z it would reach depth 10
    expect(parentChoices(deep, null).map((c) => c.id)).toEqual(['a', 'b', 'z']);
  });

  it('builds create and update bodies; moving to the top level sends ""', () => {
    expect(createCategoryBody({ ...toCategoryDraft(null, 'men'), name: 'Hats' })).toEqual({ name: 'Hats', active: false, internal: false, rank: 0, parentCategoryId: 'men' });
    const shirts = CATEGORIES[2];
    expect(updateCategoryBody(shirts, toCategoryDraft(shirts))).toBeNull();
    expect(updateCategoryBody(shirts, { ...toCategoryDraft(shirts), parentCategoryId: '', rank: '3' })).toEqual({ parentCategoryId: '', rank: 3 });
    expect(validateCategory({ ...toCategoryDraft(shirts), handle: '', rank: '-1' }, shirts)).toEqual({ handle: 'Enter a handle.', rank: 'Enter a whole number of 0 or more.' });
  });

  it('collection bodies hold only what changed', () => {
    expect(collectionBody(null, { title: ' Summer ', handle: '' })).toEqual({ title: 'Summer' });
    expect(collectionBody({ title: 'Summer', handle: 'summer' }, { title: 'Summer', handle: 'summer-26' })).toEqual({ handle: 'summer-26' });
    expect(collectionBody({ title: 'Summer', handle: 'summer' }, { title: 'Summer', handle: 'summer' })).toBeNull();
  });
});
