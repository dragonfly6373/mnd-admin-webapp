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
 * their prices and their inventory links can be written only with a platform code. Reads are unchanged. A market
 * stall's refusal of shared writes cannot be predicted (no store kind in `/iam/me`), so the screens explain its 403.
 */
export function useCatalogAccess(product = null) {
  const { storeId, permissions } = useCurrentStore();
  const { grants } = useAccess();
  const ownership = product ? ownershipOf(product.ownerStoreId, storeId) : null;
  const ownedElsewhere = ownership === Ownership.OTHER_STORE;
  const read = (storeCode, platformCode) => permissions.includes(storeCode) || grants.platform.has(platformCode);
  const write = (storeCode, platformCode) => (!ownedElsewhere && permissions.includes(storeCode)) || grants.platform.has(platformCode);
  return {
    canReadCatalog: read(Codes.CATALOG_READ, Codes.PLATFORM_CATALOG_READ),
    canManageCatalog: write(Codes.CATALOG_MANAGE, Codes.PLATFORM_CATALOG_MANAGE),
    canReadInventory: read(Codes.INVENTORY_READ, Codes.PLATFORM_INVENTORY_READ),
    canManageInventory: write(Codes.INVENTORY_MANAGE, Codes.PLATFORM_INVENTORY_MANAGE),
    // Reading a variant's prices needs this code too (backend E04-T13 Q3 = A).
    canManagePrices: write(Codes.PRICING_MANAGE, Codes.PLATFORM_PRICING_MANAGE),
    ownership,
    ownedElsewhere,
  };
}
