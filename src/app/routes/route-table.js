// The admin route table (TASK-005): one entry per route with its layout, access rule, availability and nav placement.
// Source: CONTEXT.md §4 (proposed). Changes, recorded in TASK-005 (and TASK-009 for /settings):
// - Access rules use backend permission codes (ADR-028 store, ADR-036 platform), not the proposed role names, which
//   do not exist in the backend. Most domains have no permission code, so they are `SESSION` and the backend
//   decides per request.
// - Routes whose backend accepts only API keys are `unavailable` (decision D2) and stay out of navigation.
// - Added /login/device (ADR-029 new-device check) and /auth/callback (OIDC redirect).
import { Access } from '@features/iam';
import { StoreKind } from '@features/storeconfig';

export const Layout = Object.freeze({ PUBLIC: 'public', OPERATIONAL: 'operational', SETTINGS: 'settings' });

// Claims and exchanges are phase 2 (user decision 2026-12-04 S1, backend E08-T04): there is no route to call.
// Staff fulfillment routes and read-only shipping profiles/options exist since backend E09-T06, and the providers each
// stock location serves since E09-T11.
const ORDER_WRITES_PLANNED = Object.freeze({
  reason: 'Claims and exchanges are phase 2 (user decision 2026-12-04): buyers return items through the return flow and place a new order. The order summary, change history and returns are available.',
  request: 'ADMIN-REQ-2026-11-17-admin-api-inventory §4; backend E08-T04',
});
const ORDER_READ = Access.store('order.read');
// Backend E09-T06: any one of the three fulfillment codes reads; the pages decide each action from the exact code.
const FULFILLMENT_READ = Access.store('fulfillment.warehouse', 'fulfillment.self_delivery', 'fulfillment.risk_clearance');

// Staff payment reads exist per order only (TASK-012, backend E07-T12): no store-wide lists of collections,
// captures or refunds, and no blockchain views in the backend plan.
const PAYMENT_LISTS_PLANNED = Object.freeze({
  reason: "The backend has no store-wide payment lists yet. Each order's collections, captures and refunds are on its Payments tab.",
  request: 'ADMIN-REQ-2026-11-17-admin-api-inventory §5 (not in backend E07-T12)',
});
const BLOCKCHAIN_PLANNED = Object.freeze({
  reason: 'The backend has no blockchain transaction views for staff, and none are planned.',
  request: 'ADMIN-REQ-2026-11-17-admin-api-inventory §5',
});

// Local market (TASK-022, backend E19-T02/E19-T03). Platform staff review stalls (TASK-022) and manage clusters (TASK-031, E19-T13 reads).
const LOCALMARKET_PLATFORM = Access.platform('platform.localmarket.manage');

const CATALOG_READ = Access.any(Access.store('catalog.read'), Access.platform('platform.catalog.read'));
const CATALOG_MANAGE = Access.any(Access.store('catalog.manage'), Access.platform('platform.catalog.manage'));
const INVENTORY_READ = Access.any(Access.store('inventory.read'), Access.platform('platform.inventory.read'));
// Shared pricing (TASK-008 slice 2, backend E05-T11): reads need the write code, so the code admits the caller. A
// market stall also needs the platform code; the pages explain that instead of hiding the entry (RULES §8).
const PRICING_MANAGE = Access.any(Access.store('pricing.manage'), Access.platform('platform.pricing.manage'));
const PROMOTION_MANAGE = Access.any(Access.store('promotion.manage'), Access.platform('platform.promotion.manage'));
// Booking (TASK-027): booking.manage does not imply booking.read (backend D3), so the read code admits the caller.
const BOOKING_READ = Access.store('booking.read');
// Warehouse area (TASK-056, user decision 2026-12-04 (E12), backend ADR-102): any one of these admits the caller; each screen
// and action then decides from the exact code (stock needs inventory.read, picking and packing fulfillment.warehouse, ...).
const WAREHOUSE_ANY = Access.store('inventory.read', 'fulfillment.warehouse', 'fulfillment.self_delivery');
const CUSTOMER_FIELD_POLICY = Access.any(Access.store('customer.read'), Access.platform('platform.customer.field_policy.manage'));

// `icon`: a Material Design Icons name listed in src/styles/icons.scss (navigation entries only).
// `storeKind`: listed in navigation only when the current store is of that kind (TASK-026). The route itself stays
// reachable, and its page explains another kind.
const route = (path, title, layout, access, extra = {}) => Object.freeze({ path, title, layout, access, unavailable: null, nav: null, icon: null, storeKind: null, ...extra });
const op = (path, title, access, extra) => route(path, title, Layout.OPERATIONAL, access, extra);
const settings = (path, title, access, extra) => route(path, title, Layout.SETTINGS, access, extra);

/** Public auth steps. Their pages live in the iam feature; see router.jsx. */
export const publicRoutes = Object.freeze([
  route('/login', 'Sign in', Layout.PUBLIC, Access.PUBLIC),
  route('/login/mfa', 'Two-step verification', Layout.PUBLIC, Access.PUBLIC),
  route('/login/device', 'Verify this device', Layout.PUBLIC, Access.PUBLIC),
  route('/accept-invite', 'Accept invitation', Layout.PUBLIC, Access.PUBLIC),
  route('/auth/callback', 'Signing in', Layout.PUBLIC, Access.PUBLIC),
  route('/unauthorized', 'Access denied', Layout.PUBLIC, Access.PUBLIC),
]);

/** Protected feature routes. `nav` = the navigation section; null = not listed (detail/sub pages). */
export const protectedRoutes = Object.freeze([
  op('/', 'Dashboard', Access.SESSION, { icon: 'view-dashboard-outline', nav: 'Overview' }),
  // Workflow runs (TASK-013, backend E13-T06 slice B): platform.workflows.read OR platform.workflows.operate (user decision 2026-12-04, follow-up 5), empty without MFA. Resume and Cancel need operate (the page decides).
  op('/system/workflows', 'Workflows', Access.platform('platform.workflows.read', 'platform.workflows.operate'), { icon: 'sitemap-outline', nav: 'System' }),
  op('/system/workflows/:workflowId/:transactionId/:runId', 'Workflow run', Access.platform('platform.workflows.read', 'platform.workflows.operate')),
  // Chat moderation queue (TASK-039, backend E21-T03, ADR-084 A7): platform.chat.moderate, empty without MFA.
  op('/system/chat-reports', 'Chat reports', Access.platform('platform.chat.moderate'), { icon: 'flag-outline', nav: 'System' }),
  op('/system/chat-reports/:reportId', 'Chat report', Access.platform('platform.chat.moderate')),
  // Platform roles (TASK-032, backend E02-T15; mnd-iam-api after the cutover): platform.roles.grant, empty without MFA.
  op('/system/roles', 'Platform roles', Access.platform('platform.roles.grant'), { icon: 'shield-check-outline', nav: 'System' }),
  op('/system/roles/audit', 'Role audit', Access.platform('platform.roles.grant')),
  op('/system/roles/:roleId', 'Platform role', Access.platform('platform.roles.grant')),
  // Read-only operations views (TASK-013, store E11-T07/T08): platform codes are store ASSUMPTIONs (ADR-086 D2), empty without MFA.
  op('/system/search-indexes', 'Search indexes', Access.platform('platform.search.read'), { icon: 'database-search-outline', nav: 'System' }),
  op('/system/notifications', 'Notifications', Access.platform('platform.notifications.read'), { icon: 'bell-ring-outline', nav: 'System' }),
  // Survey reward assignments (TASK-029, backend E05-T08): platform.promotion.manage, which is empty without MFA.
  op('/system/pricing/survey-rewards', 'Survey rewards', Access.platform('platform.promotion.manage'), { icon: 'sale-outline', nav: 'System' }),
  // Platform surveys and templates (TASK-029, backend E16-T10/E16-T15): platform.feedback.surveys.manage, empty without MFA.
  op('/system/feedback/surveys', 'Platform surveys', Access.platform('platform.feedback.surveys.manage'), { icon: 'clipboard-text-outline', nav: 'System' }),
  op('/system/feedback/surveys/new', 'New platform survey', Access.platform('platform.feedback.surveys.manage')),
  op('/system/feedback/surveys/:id', 'Platform survey', Access.platform('platform.feedback.surveys.manage')),
  op('/system/feedback/surveys/:id/questions', 'Edit platform survey questions', Access.platform('platform.feedback.surveys.manage')),
  op('/system/feedback/surveys/:id/results', 'Platform survey results', Access.platform('platform.feedback.surveys.manage')),
  op('/system/feedback/surveys/:id/follow-ups', 'Platform survey follow-ups', Access.platform('platform.feedback.surveys.manage')),
  op('/system/feedback/surveys/:id/shares', 'Platform survey results links', Access.platform('platform.feedback.surveys.manage')),
  op('/system/feedback/surveys/:id/responses', 'Platform survey responses', Access.platform('platform.feedback.surveys.manage')),
  op('/system/feedback/survey-templates/new', 'New survey template', Access.platform('platform.feedback.surveys.manage')),
  op('/system/feedback/survey-templates/:code/versions/new', 'New template version', Access.platform('platform.feedback.surveys.manage')),
  op('/system/feedback/survey-templates', 'Survey templates', Access.platform('platform.feedback.surveys.manage'), { icon: 'receipt-text-outline', nav: 'System' }),
  // Idea box (TASK-030, backend E16-T11): store queue and categories need feedback.ideas.manage; the platform queue needs platform.feedback.ideas.manage (empty without MFA).
  op('/system/feedback/ideas', 'Platform ideas', Access.platform('platform.feedback.ideas.manage'), { icon: 'message-reply-text-outline', nav: 'System' }),
  op('/system/local-market/stalls', 'Market stalls', LOCALMARKET_PLATFORM, { icon: 'storefront-check-outline', nav: 'Local market' }),
  op('/system/local-market/stall-photos', 'Stall photos', LOCALMARKET_PLATFORM, { icon: 'storefront-check-outline', nav: 'Local market' }),
  op('/system/local-market/intent-rules', 'Intent rules', LOCALMARKET_PLATFORM, { icon: 'storefront-check-outline', nav: 'Local market' }),
  op('/system/local-market/clusters', 'Market clusters', LOCALMARKET_PLATFORM, { icon: 'map-marker-radius-outline', nav: 'Local market' }),
  op('/system/local-market/clusters/new', 'New market cluster', LOCALMARKET_PLATFORM),
  op('/system/local-market/clusters/:id', 'Market cluster', LOCALMARKET_PLATFORM),

  // Catalog and inventory (TASK-007, backend E04-T08/E04-T09): shared by every store, so the store code or its
  // platform equivalent admits the caller (ADR-038 D6). The pages check write codes in the current store.
  op('/catalog/products', 'Products', CATALOG_READ, { icon: 'package-variant-closed', nav: 'Catalog' }),
  op('/catalog/products/new', 'New product', CATALOG_MANAGE),
  op('/catalog/products/:id', 'Product', CATALOG_READ),
  op('/catalog/categories', 'Categories', CATALOG_READ, { icon: 'shape-outline', nav: 'Catalog' }),
  op('/catalog/collections', 'Collections', CATALOG_READ, { icon: 'folder-multiple-outline', nav: 'Catalog' }),
  op('/inventory/items', 'Inventory items', INVENTORY_READ, { icon: 'package-variant', nav: 'Inventory' }),
  op('/inventory/items/:id', 'Inventory item', INVENTORY_READ),
  op('/inventory/stock-levels', 'Stock levels', INVENTORY_READ, { icon: 'warehouse', nav: 'Inventory' }),
  op('/inventory/locations', 'Stock locations', INVENTORY_READ, { icon: 'map-marker-outline', nav: 'Inventory' }),
  op('/inventory/reservations', 'Reservations', INVENTORY_READ, { icon: 'timer-sand', nav: 'Inventory' }),

  op('/pricing/price-lists', 'Price lists', PRICING_MANAGE, { icon: 'tag-outline', nav: 'Pricing' }),
  op('/pricing/price-lists/new', 'New price list', PRICING_MANAGE),
  op('/pricing/price-lists/:id', 'Price list', PRICING_MANAGE),
  op('/pricing/slot-markdown', 'Slot markdown', PRICING_MANAGE, { icon: 'clock-outline', nav: 'Pricing' }),
  op('/pricing/slot-markdown/new', 'New markdown rule', PRICING_MANAGE),
  op('/pricing/slot-markdown/:id', 'Markdown rule', PRICING_MANAGE),
  op('/pricing/slot-overrides', 'Slot price overrides', PRICING_MANAGE),
  op('/pricing/slot-overrides/new', 'New price override', PRICING_MANAGE),
  op('/pricing/slot-overrides/:id', 'Price override', PRICING_MANAGE),
  op('/pricing/promotions', 'Promotions', PROMOTION_MANAGE, { icon: 'sale-outline', nav: 'Pricing' }),
  op('/pricing/promotions/new', 'New promotion', PROMOTION_MANAGE),
  op('/pricing/promotions/:id', 'Promotion', PROMOTION_MANAGE),
  op('/pricing/campaigns', 'Campaigns', PROMOTION_MANAGE, { icon: 'bullhorn-outline', nav: 'Pricing' }),
  op('/pricing/campaigns/new', 'New campaign', PROMOTION_MANAGE),
  op('/pricing/campaigns/:id', 'Campaign', PROMOTION_MANAGE),

  // Booking (TASK-027, backend E17-T02/E17-T06): store staff with booking.read; the pages decide writes from booking.manage.
  op('/booking/resources', 'Booking resources', BOOKING_READ, { icon: 'calendar-month-outline', nav: 'Booking' }),
  op('/booking/resources/new', 'New booking resource', BOOKING_READ),
  op('/booking/resources/:id', 'Booking resource', BOOKING_READ),
  op('/booking/slots', 'Booking slots', BOOKING_READ, { icon: 'calendar-clock-outline', nav: 'Booking' }),
  op('/booking/bookings', 'Bookings', BOOKING_READ, { icon: 'calendar-check-outline', nav: 'Booking' }),
  op('/booking/check-in', 'Ticket check-in', BOOKING_READ, { icon: 'login', nav: 'Booking' }),

  // Customers (TASK-010, backend E06-T12): read only, gated by the store permission customer.read. The store's
  // customer field policy decides further fields; contact fields also need customer.contact.read (masked otherwise).
  op('/customers', 'Customers', Access.store('customer.read'), { icon: 'account-multiple-outline', nav: 'Customers' }),
  // Customer groups (TASK-010, backend E06-T07): customer.groups.manage in the current store. Member names also need
  // customer.read; without it members are listed by ID.
  op('/customers/groups', 'Customer groups', Access.store('customer.groups.manage'), { icon: 'account-group-outline', nav: 'Customers' }),
  op('/customers/groups/:groupId', 'Customer group', Access.store('customer.groups.manage')),
  op('/customers/:id', 'Customer', Access.store('customer.read')),

  // Warehouse (TASK-056, backend E12 phase 1): stock per location now; picking and dispatch follow.
  op('/warehouse/stock', 'Warehouse stock', WAREHOUSE_ANY, { icon: 'warehouse', nav: 'Warehouse' }),
  // Picking and packing need fulfillment.warehouse (self_delivery only sees dispatch, TASK-058); the page decides each action.
  op('/warehouse/picking', 'Pick list', Access.store('fulfillment.warehouse', 'fulfillment.self_delivery'), { icon: 'package-variant-closed', nav: 'Warehouse' }),
  // Hand over, ship and deliver (TASK-058): the pages decide each action from the exact code (self_delivery for SELF_DELIVERY).
  op('/warehouse/dispatch', 'Dispatch', Access.store('fulfillment.warehouse', 'fulfillment.self_delivery'), { icon: 'truck-delivery-outline', nav: 'Warehouse' }),
  // Who may work at which location (TASK-058, ADR-102 D2): store.roles.manage.
  op('/warehouse/staff', 'Warehouse staff', Access.store('store.roles.manage'), { icon: 'account-group-outline', nav: 'Warehouse' }),
  op('/warehouse/fulfillments/:id', 'Warehouse fulfillment', Access.store('fulfillment.warehouse', 'fulfillment.self_delivery')),

  // Orders (TASK-011, backend E08-T06-A): read only, gated by the store permission order.read.
  op('/orders', 'Orders', ORDER_READ, { icon: 'receipt-text-outline', nav: 'Orders' }),
  op('/orders/:id', 'Order', ORDER_READ),
  op('/orders/:id/changes', 'Change history', ORDER_READ),
  // Payments (TASK-012, backend E07-T12): payment.read in the current store; order.read does not include it.
  op('/orders/:id/payments', 'Payments', Access.store('payment.read')),
  op('/orders/:id/messages', 'Messages', ORDER_READ),
  // Fulfillments (TASK-011, backend E09-T06): the order's tab also needs order.read for the order itself.
  op('/orders/:id/fulfillments', 'Fulfillments', FULFILLMENT_READ),
  op('/orders/:id/claims', 'Claims', ORDER_READ, { unavailable: ORDER_WRITES_PLANNED }),
  // Returns (TASK-038, backend order returns routes): order.read lists and reads; the pages decide the writes from order.manage.
  op('/returns', 'Returns', ORDER_READ, { icon: 'package-variant', nav: 'Orders' }),
  op('/returns/:id', 'Return', ORDER_READ),
  op('/fulfillments', 'Fulfillments', FULFILLMENT_READ, { icon: 'truck-delivery-outline', nav: 'Orders' }),
  // Read only (OP1 = A); the backend serves them with fulfillment.warehouse.
  op('/fulfillments/shipping-profiles', 'Shipping profiles', Access.store('fulfillment.warehouse'), { icon: 'truck-outline', nav: 'Orders' }),
  op('/fulfillments/providers', 'Fulfillment providers', Access.store('fulfillment.warehouse'), { icon: 'transit-connection-variant', nav: 'Orders' }),
  op('/fulfillments/:id', 'Fulfillment', FULFILLMENT_READ),

  // Feedback (TASK-019): real staff APIs, gated by the store permission feedback.moderate.
  op('/feedback/reviews', 'Reviews', Access.store('feedback.moderate'), { icon: 'star-outline', nav: 'Feedback' }),
  op('/feedback/reports', 'Review reports', Access.store('feedback.moderate'), { icon: 'flag-outline', nav: 'Feedback' }),
  // Surveys (TASK-029, backend E16-T08): feedback.surveys.manage in the current store, for reads too.
  op('/feedback/surveys', 'Surveys', Access.store('feedback.surveys.manage'), { icon: 'clipboard-text-outline', nav: 'Feedback' }),
  op('/feedback/surveys/new', 'New survey', Access.store('feedback.surveys.manage')),
  op('/feedback/surveys/:id', 'Survey', Access.store('feedback.surveys.manage')),
  op('/feedback/surveys/:id/questions', 'Edit survey questions', Access.store('feedback.surveys.manage')),
  op('/feedback/surveys/:id/results', 'Survey results', Access.store('feedback.surveys.manage')),
  op('/feedback/surveys/:id/follow-ups', 'Survey follow-ups', Access.store('feedback.surveys.manage')),
  op('/feedback/surveys/:id/shares', 'Survey results links', Access.store('feedback.surveys.manage')),
  op('/feedback/surveys/:id/responses', 'Survey responses', Access.store('feedback.surveys.manage')),
  op('/feedback/benchmarks', 'Benchmarks', Access.store('feedback.surveys.manage'), { icon: 'star-outline', nav: 'Feedback' }),
  op('/feedback/ideas', 'Ideas', Access.store('feedback.ideas.manage'), { icon: 'message-reply-text-outline', nav: 'Feedback' }),
  op('/feedback/ideas/categories', 'Idea categories', Access.store('feedback.ideas.manage')),

  // Captures and refunds awaiting the provider (TASK-046, backend E07-T34): payment.read lists; the page checks payment.manage for the action.
  op('/payments/reconciliation', 'Awaiting reconciliation', Access.store('payment.read'), { icon: 'refresh', nav: 'Payments' }),
  op('/payments/collections', 'Payment collections', Access.store('payment.read'), { icon: 'credit-card-outline', nav: 'Payments', unavailable: PAYMENT_LISTS_PLANNED }),
  op('/payments/captures', 'Captures', Access.store('payment.read'), { icon: 'cash-check', nav: 'Payments', unavailable: PAYMENT_LISTS_PLANNED }),
  op('/payments/refunds', 'Refunds', Access.store('payment.read'), { icon: 'cash-refund', nav: 'Payments', unavailable: PAYMENT_LISTS_PLANNED }),
  op('/payments/blockchain-transactions', 'Blockchain transactions', Access.SESSION, { icon: 'bitcoin', nav: 'Payments', unavailable: BLOCKCHAIN_PLANNED }),

  // Store configuration (TASK-009): any member reads; the pages check write permissions in the current store.
  settings('/settings/store', 'Store', Access.SESSION, { icon: 'store-cog-outline', nav: 'Settings' }),
  settings('/settings/regions', 'Regions', Access.SESSION, { icon: 'earth', nav: 'Settings' }),
  settings('/settings/sales-channels', 'Sales channels', Access.SESSION, { icon: 'storefront-outline', nav: 'Settings' }),
  // Team (TASK-047 slice 1, backend ADR-028): roles and their permissions, read only; the read needs a roles code.
  settings('/settings/team', 'Team', Access.any(Access.store('store.roles.manage'), Access.store('store.roles.grant')), { icon: 'account-group-outline', nav: 'Settings' }),
  // Customer field policy (TASK-010, backend E06-T12 OD6): read with customer.read in the store or the platform code,
  // which alone edits it (with STORE_SETTINGS_CHANGE step-up).
  settings('/settings/customer-fields', 'Customer fields', CUSTOMER_FIELD_POLICY, { icon: 'account-eye-outline', nav: 'Settings' }),
  // Stall profile (TASK-022): localmarket.read in the current store; the page edits with localmarket.manage. The
  // default roles grant both in every store, so the entry is listed only in a market stall (store kind, TASK-026).
  settings('/settings/stall', 'Stall profile', Access.store('localmarket.read'), { icon: 'store-marker-outline', nav: 'Settings', storeKind: StoreKind.MARKET_STALL }),
  settings('/settings/stall/calendar', 'Operating calendar', Access.store('localmarket.read'), { storeKind: StoreKind.MARKET_STALL }),
  settings('/settings/stall/fees', 'Fee balance and ledger', Access.store('localmarket.read'), { storeKind: StoreKind.MARKET_STALL }),
  settings('/settings/stall/photos', 'Stall photos', Access.store('localmarket.read'), { storeKind: StoreKind.MARKET_STALL }),
  // Payee account for direct VietQR payments (TASK-048, backend E07-T18): payment.manage reads and writes it; listed only in a market stall.
  settings('/settings/stall/payee', 'Payee account', Access.store('payment.manage'), { storeKind: StoreKind.MARKET_STALL }),
  // Publishable keys (TASK-043, backend E02-T19): the store code in a standard store or the platform code; a stall's store code does not count (the page explains).
  settings('/settings/api-keys', 'API keys', Access.any(Access.store('store.api_keys.manage'), Access.platform('platform.api_keys.manage')), { icon: 'key-outline', nav: 'Settings' }),
]);

export const allRoutes = Object.freeze([...publicRoutes, ...protectedRoutes]);

/**
 * Navigation entries, grouped by section, for a given access evaluator. Unavailable and denied routes are left out;
 * 'unverified' ones are listed: grants are unknown only while GET /iam/me loads or after it failed, and then the
 * backend decides (TASK-005 D1, TASK-020). A route with a `storeKind` is listed only when `storeKind` matches it
 * (unknown kind: not listed).
 * @param {(rule: object) => 'allowed'|'unverified'|'denied'} evaluate
 * @param {string} [layout] limit to one layout
 * @param {{ storeKind?: string|null }} [options] the current store's kind (`useCurrentStore().kind`)
 */
export function navigationFor(evaluate, layout, { storeKind = null } = {}) {
  const sections = new Map();
  for (const entry of protectedRoutes) {
    if (!entry.nav || entry.unavailable || (layout && entry.layout !== layout)) continue;
    if (entry.storeKind && entry.storeKind !== storeKind) continue;
    if (evaluate(entry.access) === 'denied') continue;
    if (!sections.has(entry.nav)) sections.set(entry.nav, []);
    sections.get(entry.nav).push(entry);
  }
  return [...sections].map(([section, items]) => ({ section, items }));
}
