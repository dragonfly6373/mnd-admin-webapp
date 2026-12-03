// Public API of the `system` feature. Other features and src/app may import ONLY from this file
// (as '@features/system'). Everything else in this folder is private. See .rules/RULES.md §8.

// Workflow operations (TASK-013). Pages are lazy-loaded by src/app/routes/router.jsx.
export { WorkflowsPage } from './pages/WorkflowsPage.jsx';
export { WorkflowRunPage } from './pages/WorkflowRunPage.jsx';
export { NotificationsPage } from './pages/NotificationsPage.jsx';
export { SearchIndexesPage } from './pages/SearchIndexesPage.jsx';
export { DashboardPage } from './pages/DashboardPage.jsx';

// Platform roles (TASK-032).
export { PlatformRolesPage } from './pages/PlatformRolesPage.jsx';
export { PlatformRolePage } from './pages/PlatformRolePage.jsx';
export { PlatformRoleAuditPage } from './pages/PlatformRoleAuditPage.jsx';

// Chat moderation queue (TASK-039).
export { ChatReportsPage } from './pages/ChatReportsPage.jsx';
export { ChatReportPage } from './pages/ChatReportPage.jsx';
