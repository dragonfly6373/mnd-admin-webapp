// Public API of the `warehouse` feature. Other features and src/app may import ONLY from this file
// (as '@features/warehouse'). Everything else in this folder is private. See .rules/RULES.md §8.

// The Warehouse area (user decision 2026-12-04 (E12), backend Epic 12 phase-1 slice, ADR-102). Pages are lazy-loaded by
// src/app/routes/router.jsx. It reuses the catalog stock screens (TASK-007) and the OMS fulfillment actions (TASK-011).
export { WarehouseStockPage } from './pages/WarehouseStockPage.jsx';
export { warehouseKeys } from './hooks/useWarehouse.js';
export { WarehousePickPage } from './pages/WarehousePickPage.jsx';
export { WarehouseFulfillmentPage } from './pages/WarehouseFulfillmentPage.jsx';
export { WarehouseDispatchPage } from './pages/WarehouseDispatchPage.jsx';
export { WarehouseStaffPage } from './pages/WarehouseStaffPage.jsx';
