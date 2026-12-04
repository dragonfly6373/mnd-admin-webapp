// Public API of the `storeconfig` feature. Other features and src/app may import ONLY from this file
// (as '@features/storeconfig'). Everything else in this folder is private. See .rules/RULES.md §8.
import { lazy } from 'react';

// Current store context (TASK-020): the caller's stores from GET /iam/me, the choice remembered per browser.
export { StoreProvider } from './components/StoreProvider.jsx';
export { useCurrentStore } from './hooks/store-context.js';
export { StorePicker } from './components/StorePicker.jsx';
export { RequireStore } from './components/RequireStore.jsx';
export { StoreStatus } from './utils/store-selection.js';
// Store kind (TASK-026): `useCurrentStore().kind` / `.isMarketStall`; values for route entries and tests.
export { StoreKind } from './utils/store-kind.js';
// Store display names by ID, for features that name another store (catalog product owner, TASK-023).
export { useStoreSummaries } from './hooks/useStoreSummaries.js';
export { createStorePreference, STORE_ID_KEY } from './utils/store-preference.js';
export { storeconfigKeys } from './api/store-api.js';
// The shared sales channels, for features that link to them (catalog product channels, TASK-007).
export { useRegions, useSalesChannels } from './hooks/useStoreSettings.js';
// The store's currencies and their precision, for money inputs in other features (catalog variant prices, TASK-008).
export { useStoreSettings } from './hooks/useStoreSettings.js';
// The store's roles and who holds them (TASK-047), for the Warehouse staff location scope editor (TASK-058).
export { useStoreRoles } from './hooks/useStoreSettings.js';
export { groupMembers, hasHolders } from './utils/team-members.js';
// Stock-location names and the first page of locations (need inventory.read), for the fulfillment screens (TASK-011).
export { useStockLocationList, useStockLocationNames } from './hooks/useStoreSettings.js';

// Store configuration pages (TASK-009). This feature is loaded with the shell (store context, header switcher),
// so a lazy import of it from the router would not split anything: the pages are lazy here instead.
export const StoreSettingsPage = lazy(() => import('./pages/StoreSettingsPage.jsx'));
export const RegionsPage = lazy(() => import('./pages/RegionsPage.jsx'));
export const SalesChannelsPage = lazy(() => import('./pages/SalesChannelsPage.jsx'));
export const ApiKeysPage = lazy(() => import('./pages/ApiKeysPage.jsx'));
export const TeamPage = lazy(() => import('./pages/TeamPage.jsx'));
