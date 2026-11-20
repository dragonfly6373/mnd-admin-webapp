// Public API of the `storeconfig` feature. Other features and src/app may import ONLY from this file
// (as '@features/storeconfig'). Everything else in this folder is private. See .rules/RULES.md §8.

// Current store context (TASK-020): the caller's stores from GET /iam/me, the choice remembered per browser.
export { StoreProvider } from './components/StoreProvider.jsx';
export { useCurrentStore } from './hooks/store-context.js';
export { StorePicker } from './components/StorePicker.jsx';
export { RequireStore } from './components/RequireStore.jsx';
export { StoreStatus } from './utils/store-selection.js';
export { createStorePreference, STORE_ID_KEY } from './utils/store-preference.js';
export { storeconfigKeys } from './api/store-api.js';
