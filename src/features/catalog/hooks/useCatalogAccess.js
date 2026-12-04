import { useAccess } from '@features/iam';
import { useCurrentStore } from '@features/storeconfig';
import { Codes } from '../utils/catalog-copy.js';
import { Ownership, ownershipOf } from '../utils/ownership.js';

/**
 * What the caller may do in the current store (rendering hints; the backend decides). Catalog and inventory are
 * shared resources: the store code in the current store, or its platform equivalent, admits the caller (backend
 * ADR-038 D6). `.manage` does not imply `.read`.
 *
 * With a `product`, the write flags follow its owner (backend E04-T12): another store's owned product, its variants,
 * their prices and their inventory links can be written only with a platform code. Reads are unchanged.
 *
 * In a market stall (store kind, TASK-026) the store codes do not reach shared data, but the platform codes do
 * (backend `CatalogOwnerGuard.shared`). So a shared product's write flags need the platform code there, and
 * `canManageSharedCatalog` (categories, collections, a shared product create) and `canCreateSharedItem` (an item
 * not linked to a variant) are the flags for data that is always shared, as is `canManageLocations` (stock-location
 * create and edit; backend E09-T08 stall guard). `stallShared` says the product is shared
 * and the store is a stall, for the read-only note. An item's owner is not in the API, so item edits and stock
 * levels keep the general flags and the screens explain the 403.
 */
export function useCatalogAccess(product = null) {
  const { storeId, permissions, isMarketStall, kindPending } = useCurrentStore();
  const { grants } = useAccess();
  const ownership = product ? ownershipOf(product.ownerStoreId, storeId) : null;
  const ownedElsewhere = ownership === Ownership.OTHER_STORE;
  const stallShared = isMarketStall && ownership === Ownership.SHARED;
  const has = (code) => permissions.includes(code);
  const read = (storeCode, platformCode) => has(storeCode) || grants.platform.has(platformCode);
  // While the store kind loads (`kindPending`) a store code does not reach shared data: a stall would be refused.
  const sharedPending = kindPending && ownership === Ownership.SHARED;
  const write = (storeCode, platformCode) => (!ownedElsewhere && !stallShared && !sharedPending && has(storeCode)) || grants.platform.has(platformCode);
  const sharedWrite = (storeCode, platformCode) => (!kindPending && !isMarketStall && has(storeCode)) || grants.platform.has(platformCode);
  return {
    canReadCatalog: read(Codes.CATALOG_READ, Codes.PLATFORM_CATALOG_READ),
    canManageCatalog: write(Codes.CATALOG_MANAGE, Codes.PLATFORM_CATALOG_MANAGE),
    canReadInventory: read(Codes.INVENTORY_READ, Codes.PLATFORM_INVENTORY_READ),
    canManageInventory: write(Codes.INVENTORY_MANAGE, Codes.PLATFORM_INVENTORY_MANAGE),
    // Reading a variant's prices needs this code too (backend E04-T13 Q3 = A).
    canManagePrices: write(Codes.PRICING_MANAGE, Codes.PLATFORM_PRICING_MANAGE),
    canManageSharedCatalog: sharedWrite(Codes.CATALOG_MANAGE, Codes.PLATFORM_CATALOG_MANAGE),
    canCreateSharedItem: sharedWrite(Codes.INVENTORY_MANAGE, Codes.PLATFORM_INVENTORY_MANAGE),
    canManageLocations: sharedWrite(Codes.INVENTORY_MANAGE, Codes.PLATFORM_INVENTORY_MANAGE),
    isMarketStall,
    stallShared,
    ownership,
    ownedElsewhere,
  };
}
