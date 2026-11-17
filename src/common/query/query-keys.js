// Query-key convention (see .rules/RULES.md §9). Every feature builds its keys with this factory
// and exports them from its index.js so other features can invalidate them without reaching inside.
//
//   [feature]                          all     -> invalidate everything the feature caches
//   [feature, 'list']                  lists() -> invalidate every list (after create/delete)
//   [feature, 'list', params]          list(params)
//   [feature, 'detail']                details()
//   [feature, 'detail', id]            detail(id) -> invalidate one record (after update)

export function createQueryKeys(feature) {
  if (typeof feature !== 'string' || !feature) throw new TypeError('createQueryKeys(feature) needs a feature name');
  const all = Object.freeze([feature]);
  return Object.freeze({
    all,
    lists: () => [feature, 'list'],
    list: (params = {}) => [feature, 'list', params],
    details: () => [feature, 'detail'],
    detail: (id) => [feature, 'detail', id],
  });
}
