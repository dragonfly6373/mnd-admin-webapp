import { describe, expect, it } from 'vitest';
import { createProductBody, toProductDraft, updateProductBody, validateProduct } from './product-form.js';
import { createVariantBody, describeSelection, toVariantDraft, updateVariantBody, validateVariant } from './variant-form.js';

const PRODUCT = {
  id: 'p1',
  title: 'Tee',
  handle: 'tee',
  subtitle: null,
  description: 'Soft',
  status: 'draft',
  thumbnail: 'https://img.test/b.jpg',
  giftcard: false,
  discountable: true,
  weight: 200,
  length: null,
  height: null,
  width: null,
  originCountry: null,
  hsCode: null,
  midCode: null,
  material: 'Cotton',
  collectionId: 'col1',
  typeId: null,
  tagIds: [],
  categories: [{ id: 'c1', name: 'Shirts', handle: 'shirts', active: true, internal: false }],
  images: [
    { id: 'i2', url: 'https://img.test/b.jpg', rank: 1 },
    { id: 'i1', url: 'https://img.test/a.jpg', rank: 0 },
  ],
  options: [{ id: 'o1', title: 'Size', exclusive: true, values: [{ id: 'v2', value: 'M', rank: 1 }, { id: 'v1', value: 'S', rank: 0 }] }],
  variants: [{ id: 'var1', title: 'Small', sku: 'TEE-S', barcode: null, ean: null, upc: null, thumbnail: null, rank: 0, manageInventory: true, allowBackorder: false, weight: null, length: null, height: null, width: null, originCountry: null, hsCode: null, midCode: null, material: null, options: [{ id: 'v1', value: 'S', rank: 0 }], images: [] }],
  salesChannelIds: ['sc1'],
};

describe('product form', () => {
  it('drafts a saved product with images and option values in display order', () => {
    const draft = toProductDraft(PRODUCT);
    expect(draft.images).toEqual(['https://img.test/a.jpg', 'https://img.test/b.jpg']);
    expect(draft.options).toEqual([{ title: 'Size', values: 'S, M' }]);
    expect(draft.weight).toBe('200');
    expect(draft.length).toBe('');
    expect(updateProductBody(PRODUCT, draft)).toBeNull();
  });

  it('a create sends only what was filled in, with derived defaults left to the backend', () => {
    const draft = { ...toProductDraft(null), title: ' Mug ', options: [{ title: 'Colour', values: 'Red, Blue,' }], weight: '1.5' };
    expect(createProductBody(draft, 's1')).toEqual({ title: 'Mug', status: 'draft', giftcard: false, discountable: true, weight: 1.5, options: [{ title: 'Colour', values: ['Red', 'Blue'] }] });
  });

  it('a create is shared by default; owned names the current store (E04-T12), and an edit never sends an owner', () => {
    const draft = { ...toProductDraft(null), title: 'Mug' };
    expect(draft.ownership).toBe('shared');
    expect(createProductBody(draft, 's1')).not.toHaveProperty('ownerStoreId');
    expect(createProductBody({ ...draft, ownership: 'owned' }, 's1').ownerStoreId).toBe('s1');
    expect(toProductDraft({ ...PRODUCT, ownerStoreId: 's1' })).not.toHaveProperty('ownership');
    expect(updateProductBody({ ...PRODUCT, ownerStoreId: 's1' }, { ...toProductDraft(PRODUCT), title: 'Shirt' })).toEqual({ title: 'Shirt' });
  });

  it('an update sends changed fields only; "" clears; lists are sent whole when they change', () => {
    const draft = toProductDraft(PRODUCT);
    draft.description = '';
    draft.collectionId = '';
    draft.categoryIds = ['c1', 'c2'];
    draft.images = ['https://img.test/b.jpg', 'https://img.test/a.jpg'];
    draft.status = 'published';
    expect(updateProductBody(PRODUCT, draft)).toEqual({
      description: '',
      collectionId: '',
      categoryIds: ['c1', 'c2'],
      images: ['https://img.test/b.jpg', 'https://img.test/a.jpg'],
      status: 'published',
    });
  });

  it('options are compared by name and values in order', () => {
    const draft = toProductDraft(PRODUCT);
    draft.options = [{ title: 'Size', values: 'S, M, L' }];
    expect(updateProductBody(PRODUCT, draft)).toEqual({ options: [{ title: 'Size', values: ['S', 'M', 'L'] }] });
    draft.options = [];
    expect(updateProductBody(PRODUCT, draft)).toEqual({ options: [] });
  });

  it('validates what the backend would reject', () => {
    const draft = { ...toProductDraft(PRODUCT), title: ' ', handle: 'Bad Handle', thumbnail: 'https://elsewhere.test/x.jpg', length: '-1', weight: '' };
    draft.options = [{ title: 'Size', values: 'S' }, { title: 'size', values: 'M' }];
    expect(validateProduct(draft, PRODUCT)).toEqual({
      title: 'Enter a title.',
      handle: 'Use lowercase letters and digits, with single hyphens between words.',
      thumbnail: 'Choose one of the product images, or none.',
      length: 'Enter a number of 0 or more.',
      weight: 'A saved value cannot be removed. Enter 0 instead.',
      options: 'Option names must differ (ignoring case).',
    });
    expect(validateProduct({ ...toProductDraft(null), title: 'New', images: ['http://insecure.test/a.jpg'] })).toEqual({ images: 'Each image must be an https:// address.' });
    expect(validateProduct({ ...toProductDraft(null), title: 'New', options: [{ title: 'Size', values: ' , ' }] })).toEqual({ options: 'Every option needs 1 to 100 values.' });
  });
});

describe('variant form', () => {
  const variant = PRODUCT.variants[0];

  it('drafts the selection per option and finds no change', () => {
    const draft = toVariantDraft(PRODUCT, variant);
    expect(draft.selection).toEqual({ o1: 'v1' });
    expect(updateVariantBody(PRODUCT, variant, draft)).toBeNull();
    expect(describeSelection(PRODUCT, variant)).toBe('Size: S');
  });

  it('creates with the chosen values and updates only what changed', () => {
    const draft = { ...toVariantDraft(PRODUCT, null), title: 'Medium', sku: 'TEE-M', selection: { o1: 'v2' } };
    expect(createVariantBody(draft)).toEqual({ title: 'Medium', manageInventory: true, allowBackorder: false, sku: 'TEE-M', optionValueIds: ['v2'] });
    const edit = { ...toVariantDraft(PRODUCT, variant), sku: '', selection: { o1: 'v2' }, allowBackorder: true };
    expect(updateVariantBody(PRODUCT, variant, edit)).toEqual({ allowBackorder: true, sku: '', optionValueIds: ['v2'] });
  });

  it('validates positions, thumbnails and dimensions', () => {
    const draft = { ...toVariantDraft(PRODUCT, variant), rank: '', thumbnail: 'ftp://x', weight: 'heavy' };
    expect(validateVariant(draft, variant)).toEqual({
      rank: 'A saved position cannot be removed. Enter 0 instead.',
      thumbnail: 'Enter an https:// address.',
      weight: 'Enter a number of 0 or more.',
    });
  });
});
