// Public API of the `customer` feature. Other features and src/app may import ONLY from this file
// (as '@features/customer'). Everything else in this folder is private. See .rules/RULES.md §8.

// Staff customer reads (TASK-010, backend E06-T12). Pages are lazy-loaded by src/app/routes/router.jsx.
export { CustomersPage } from './pages/CustomersPage.jsx';
export { CustomerPage } from './pages/CustomerPage.jsx';
export { customerKeys } from './hooks/useCustomers.js';
