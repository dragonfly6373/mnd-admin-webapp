// Public API of the `customer` feature. Other features and src/app may import ONLY from this file
// (as '@features/customer'). Everything else in this folder is private. See .rules/RULES.md §8.

// Staff customer reads (TASK-010, backend E06-T12). Pages are lazy-loaded by src/app/routes/router.jsx.
export { CustomersPage } from './pages/CustomersPage.jsx';
export { CustomerPage } from './pages/CustomerPage.jsx';
// Store customer groups (TASK-010, backend E06-T07): list, create, members.
export { CustomerGroupsPage } from './pages/CustomerGroupsPage.jsx';
export { CustomerGroupPage } from './pages/CustomerGroupPage.jsx';
// The store's customer field policy (TASK-010, backend E06-T12 OD6): read, and edited by platform administrators.
export { CustomerFieldPolicyPage } from './pages/CustomerFieldPolicyPage.jsx';
// Group queries live under these keys too, so customerKeys.all refreshes customers and groups together.
export { customerKeys } from './hooks/useCustomers.js';
export { useCustomerGroups } from './hooks/useCustomerGroups.js';
