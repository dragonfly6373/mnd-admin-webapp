// Public API of the `oms` feature. Other features and src/app may import ONLY from this file
// (as '@features/oms'). Everything else in this folder is private. See .rules/RULES.md §8.

// Staff order reads (TASK-011, backend E08-T06-A). Pages are lazy-loaded by src/app/routes/router.jsx.
export { OrdersPage } from './pages/OrdersPage.jsx';
export { OrderPage } from './pages/OrderPage.jsx';
export { OrderChangesPage } from './pages/OrderChangesPage.jsx';
// The order's Payments tab (TASK-012): the payment feature's view inside the order shell.
export { OrderPaymentsPage } from './pages/OrderPaymentsPage.jsx';
export { OrderMessagesPage } from './pages/OrderMessagesPage.jsx';
// Staff fulfillments (TASK-011, backend E09-T06): the store's list, one fulfillment with its actions, the order's
// Fulfillments tab with "Plan fulfillment", and the read-only shipping profiles and options.
export { FulfillmentsPage } from './pages/FulfillmentsPage.jsx';
export { FulfillmentPage } from './pages/FulfillmentPage.jsx';
export { OrderFulfillmentsPage } from './pages/OrderFulfillmentsPage.jsx';
export { ShippingProfilesPage } from './pages/ShippingProfilesPage.jsx';
export { FulfillmentProvidersPage } from './pages/FulfillmentProvidersPage.jsx';
export { orderKeys } from './hooks/useOrders.js';
// Staff order returns (TASK-038): the store's list, one return with the inspection form and cancel.
export { ReturnsPage } from './pages/ReturnsPage.jsx';
export { ReturnPage } from './pages/ReturnPage.jsx';
// Pieces the Warehouse area reuses (TASK-057, TASK-058): the action dialog (pack, ship, deliver, handoff, cancel, with an
// optional If-Match version), the status labels and the rules for what each status allows.
export { useFulfillments } from './hooks/useFulfillments.js';
export { FulfillmentActionDialog } from './components/FulfillmentActionDialog.jsx';
export { FULFILLMENT_ACTIONS, FULFILLMENT_STATE, FulfillmentCodes, SELF_DELIVERY_PROVIDER, nextSteps } from './utils/fulfillment-copy.js';
