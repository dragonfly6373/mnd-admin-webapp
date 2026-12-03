// Public API of the `localmarket` feature. Other features and src/app may import ONLY from this file
// (as '@features/localmarket'). Everything else in this folder is private. See .rules/RULES.md §8.

// Local market administration (TASK-022, backend epic 19). Pages are lazy-loaded by src/app/routes/router.jsx.
export { StallReviewPage } from './pages/StallReviewPage.jsx';
export { StallProfilePage } from './pages/StallProfilePage.jsx';
export { OperatingCalendarPage } from './pages/OperatingCalendarPage.jsx';
export { StallFeesPage } from './pages/StallFeesPage.jsx';
export { ClustersPage } from './pages/ClustersPage.jsx';
export { ClusterFormPage } from './pages/ClusterFormPage.jsx';
export { localmarketKeys } from './hooks/useLocalMarket.js';
// Stall photos (TASK-031 slice 3, backend E19-T15/E19-T16).
export { StallPhotosPage } from './pages/StallPhotosPage.jsx';
export { StallPhotoReviewPage } from './pages/StallPhotoReviewPage.jsx';
export { IntentRulesPage } from './pages/IntentRulesPage.jsx';
