// Public API of the `oms` feature. Other features and src/app may import ONLY from this file
// (as '@features/oms'). Everything else in this folder is private. See .rules/RULES.md §8.

// Staff order reads (TASK-011, backend E08-T06-A). Pages are lazy-loaded by src/app/routes/router.jsx.
export { OrdersPage } from './pages/OrdersPage.jsx';
export { OrderPage } from './pages/OrderPage.jsx';
export { OrderChangesPage } from './pages/OrderChangesPage.jsx';
// The order's Payments tab (TASK-012): the payment feature's view inside the order shell.
export { OrderPaymentsPage } from './pages/OrderPaymentsPage.jsx';
export { orderKeys } from './hooks/useOrders.js';
