// Public API of the `catalog` feature. Other features and src/app may import ONLY from this file
// (as '@features/catalog'). Everything else in this folder is private. See .rules/RULES.md §8.

// Catalog and inventory (TASK-007). Pages are lazy-loaded by src/app/routes/router.jsx.
export { ProductsPage } from './pages/ProductsPage.jsx';
export { ProductPage } from './pages/ProductPage.jsx';
export { CategoriesPage } from './pages/CategoriesPage.jsx';
export { CollectionsPage } from './pages/CollectionsPage.jsx';
export { InventoryItemsPage } from './pages/InventoryItemsPage.jsx';
export { InventoryItemPage } from './pages/InventoryItemPage.jsx';
export { StockLevelsPage } from './pages/StockLevelsPage.jsx';
export { StockLocationsPage } from './pages/StockLocationsPage.jsx';
export { ReservationsPage } from './pages/ReservationsPage.jsx';
export { catalogKeys } from './hooks/useCatalog.js';
export { inventoryKeys } from './hooks/useInventory.js';
// Pieces the Warehouse area reuses instead of copying them (TASK-056): the levels table with its adjust, incoming and
// history actions, the level read (with polling options) and the write flags.
export { LevelsTable } from './components/LevelsTable.jsx';
export { useInventoryLevels } from './hooks/useInventory.js';
export { useCatalogAccess } from './hooks/useCatalogAccess.js';
