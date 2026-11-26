import { useAccess } from '@features/iam';
import { useCurrentStore } from '@features/storeconfig';
import { Codes } from '../utils/catalog-copy.js';

/**
 * What the caller may do in the current store (rendering hints; the backend decides). Catalog and inventory are
 * shared resources: the store code in the current store, or its platform equivalent, admits the caller (backend
 * ADR-038 D6). `.manage` does not imply `.read`.
 */
export function useCatalogAccess() {
  const { permissions } = useCurrentStore();
  const { grants } = useAccess();
  const has = (storeCode, platformCode) => permissions.includes(storeCode) || grants.platform.has(platformCode);
  return {
    canReadCatalog: has(Codes.CATALOG_READ, Codes.PLATFORM_CATALOG_READ),
    canManageCatalog: has(Codes.CATALOG_MANAGE, Codes.PLATFORM_CATALOG_MANAGE),
    canReadInventory: has(Codes.INVENTORY_READ, Codes.PLATFORM_INVENTORY_READ),
    canManageInventory: has(Codes.INVENTORY_MANAGE, Codes.PLATFORM_INVENTORY_MANAGE),
    // Reading a variant's prices needs this code too (backend E04-T13 Q3 = A).
    canManagePrices: has(Codes.PRICING_MANAGE, Codes.PLATFORM_PRICING_MANAGE),
  };
}
