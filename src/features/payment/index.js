// Public API of the `payment` feature. Other features and src/app may import ONLY from this file
// (as '@features/payment'). Everything else in this folder is private. See .rules/RULES.md §8.

// Staff payment operations per order (TASK-012, backend E07-T11/E07-T12). The order page lives in `oms`, which
// owns the order tabs; it renders these with its own load and error states.
export { OrderPayments } from './components/OrderPayments.jsx';
export { paymentKeys, useOrderPayments, usePaymentAccess } from './hooks/usePayments.js';
