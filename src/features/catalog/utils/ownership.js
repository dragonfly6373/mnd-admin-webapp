// Store-owned products (TASK-023, backend E04-T12 / ADR-047 D4). `ownerStoreId` on the staff product detail is the
// owning store, or null for a shared product (ADR-038 D6). It is set on create and never changes. Reads stay shared,
// so another store's owned product can be opened; only writes follow the owner rule.

export const Ownership = Object.freeze({ SHARED: 'shared', THIS_STORE: 'this-store', OTHER_STORE: 'other-store' });

/** How a product relates to the current store. */
export function ownershipOf(ownerStoreId, storeId) {
  if (!ownerStoreId) return Ownership.SHARED;
  return ownerStoreId === storeId ? Ownership.THIS_STORE : Ownership.OTHER_STORE;
}

/** The create form's choice. The backend accepts only the current store as the owner for store staff. */
export const OWNERSHIP_CHOICES = Object.freeze({ SHARED: 'shared', OWNED: 'owned' });
