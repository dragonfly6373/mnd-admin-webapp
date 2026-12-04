import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { createQueryKeys } from '@common/query/query-keys.js';
import * as api from '../api/catalog-api.js';
import { inventoryKeys } from './useInventory.js';

/**
 * Catalog keys. Lists: `list({ kind, storeId, …params })`; details: `detail({ kind, id, storeId })`. TanStack matches
 * object keys partially, so `detail({ kind: 'product', id })` refreshes that product for every store.
 */
export const catalogKeys = createQueryKeys('catalog');

const PICKER_STALE_MS = 60_000;

export function useProducts(storeId, params) {
  const client = useApiClient();
  return useQuery({
    queryKey: catalogKeys.list({ kind: 'products', storeId, ...params }),
    queryFn: ({ signal }) => api.listProducts(client, storeId, params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useProduct(storeId, productId, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: catalogKeys.detail({ kind: 'product', id: productId, storeId }),
    queryFn: ({ signal }) => api.fetchProduct(client, storeId, productId, signal),
    enabled: enabled && Boolean(productId),
  });
}

/** Every category (up to 1,000), for the tree and the pickers. */
export function useAllCategories(storeId, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: catalogKeys.list({ kind: 'categories-all', storeId }),
    queryFn: ({ signal }) => api.listAllCategories(client, storeId, signal),
    staleTime: PICKER_STALE_MS,
    enabled,
  });
}

export function useCollections(storeId, params, { enabled = true, picker = false } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: catalogKeys.list({ kind: 'collections', storeId, ...params }),
    queryFn: ({ signal }) => api.listCollections(client, storeId, params, signal),
    placeholderData: keepPreviousData,
    staleTime: picker ? PICKER_STALE_MS : 0,
    enabled,
  });
}

/**
 * A catalog write. On success it refreshes what `invalidate(variables, result)` names; after a 404 or 409 the screen
 * is known to be stale, so it does the same.
 */
function useCatalogMutation(mutationFn, invalidate) {
  const queryClient = useQueryClient();
  const refresh = (variables, result) =>
    Promise.all(invalidate(variables, result).map((queryKey) => queryClient.invalidateQueries({ queryKey })));
  return useMutation({
    mutationFn,
    onSuccess: (result, variables) => refresh(variables, result),
    onError: (error, variables) => {
      if (error?.kind === 'conflict' || error?.kind === 'not-found') refresh(variables);
    },
  });
}

const productDetail = (id) => catalogKeys.detail({ kind: 'product', id });

export function useCreateProduct(storeId) {
  const client = useApiClient();
  return useCatalogMutation((body) => api.createProduct(client, storeId, body), () => [catalogKeys.lists()]);
}

export function useUpdateProduct(storeId) {
  const client = useApiClient();
  return useCatalogMutation(
    ({ productId, body }) => api.updateProduct(client, storeId, productId, body),
    ({ productId }) => [productDetail(productId), catalogKeys.lists()],
  );
}

/** A deleted product's variants leave the inventory items that they required. */
export function useDeleteProduct(storeId) {
  const client = useApiClient();
  return useCatalogMutation(
    ({ productId }) => api.deleteProduct(client, storeId, productId),
    ({ productId }) => [productDetail(productId), catalogKeys.lists(), inventoryKeys.details()],
  );
}

/** Variant writes change the product detail and its list row (`variantCount`). */
export function useSaveVariant(storeId, productId) {
  const client = useApiClient();
  return useCatalogMutation(
    ({ variantId, body }) => (variantId ? api.updateVariant(client, storeId, productId, variantId, body) : api.createVariant(client, storeId, productId, body)),
    () => [productDetail(productId), catalogKeys.lists()],
  );
}

export function useDeleteVariant(storeId, productId) {
  const client = useApiClient();
  return useCatalogMutation(
    ({ variantId }) => api.deleteVariant(client, storeId, productId, variantId),
    () => [productDetail(productId), catalogKeys.lists(), inventoryKeys.details()],
  );
}

/** A variant's base prices (TASK-008). Only asked for when `enabled` (the caller holds `pricing.manage`). */
export const variantPricesKey = (variantId, storeId) => catalogKeys.detail({ kind: 'variant-prices', id: variantId, ...(storeId && { storeId }) });

export function useVariantPrices(storeId, productId, variantId, { enabled = true } = {}) {
  const client = useApiClient();
  return useQuery({
    queryKey: variantPricesKey(variantId, storeId),
    queryFn: ({ signal }) => api.fetchVariantPrices(client, storeId, productId, variantId, signal),
    enabled: enabled && Boolean(variantId),
  });
}

/** Prices are not part of the product detail or its list row, so a save refreshes only the variant's prices. */
export function useReplaceVariantPrices(storeId, productId) {
  const client = useApiClient();
  return useCatalogMutation(
    ({ variantId, body }) => api.replaceVariantPrices(client, storeId, productId, variantId, body),
    ({ variantId }) => [variantPricesKey(variantId)],
  );
}

/** Category and collection changes show in product details and filters, so they refresh the whole catalog. */
export function useSaveCategory(storeId) {
  const client = useApiClient();
  return useCatalogMutation(
    ({ categoryId, body }) => (categoryId ? api.updateCategory(client, storeId, categoryId, body) : api.createCategory(client, storeId, body)),
    () => [catalogKeys.all],
  );
}

export function useDeleteCategory(storeId) {
  const client = useApiClient();
  return useCatalogMutation(({ categoryId }) => api.deleteCategory(client, storeId, categoryId), () => [catalogKeys.all]);
}

export function useSaveCollection(storeId) {
  const client = useApiClient();
  return useCatalogMutation(
    ({ collectionId, body }) => (collectionId ? api.updateCollection(client, storeId, collectionId, body) : api.createCollection(client, storeId, body)),
    () => [catalogKeys.all],
  );
}

export function useDeleteCollection(storeId) {
  const client = useApiClient();
  return useCatalogMutation(({ collectionId }) => api.deleteCollection(client, storeId, collectionId), () => [catalogKeys.all]);
}

/**
 * Sellability diagnostics of one variant (TASK-045, store E04-T11). Read only and sent on the person's action: the query
 * is disabled until a `request` ({ channelId, regionId }) exists, and a result is never reused (`staleTime: 0`, no focus refetch).
 */
export function useVariantDiagnostics(storeId, productId, variantId, request) {
  const client = useApiClient();
  return useQuery({
    queryKey: catalogKeys.detail({ kind: 'variant-diagnostics', id: variantId, storeId, channelId: request?.channelId ?? '', regionId: request?.regionId ?? '' }),
    queryFn: ({ signal }) => api.fetchVariantDiagnostics(client, storeId, productId, variantId, request, signal),
    enabled: Boolean(request),
    staleTime: 0,
    refetchOnWindowFocus: false,
    retry: false,
  });
}
