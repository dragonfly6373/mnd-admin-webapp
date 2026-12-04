import { lazy, Suspense } from 'react';
import { LoadingState } from '@common/components/feedback/LoadingState.jsx';
import { createBrowserRouter, Navigate, Outlet } from 'react-router';
import {
  AccessDeniedPage,
  AuthStepRoute,
  CallbackRoute,
  DeviceVerificationPage,
  InvitePage,
  MfaPage,
  RequireAccess,
  RequireSession,
  SignInPage,
} from '@features/iam';
import { ApiKeysPage, RegionsPage, SalesChannelsPage, StoreSettingsPage, TeamPage } from '@features/storeconfig';
import { OperationalLayout, SettingsLayout } from '../layouts/OperationalLayout.jsx';
import { NotFoundPage, RootErrorPage, RouteErrorPage } from '../pages/RouteErrorPage.jsx';
import { UnavailablePage } from '../pages/UnavailablePage.jsx';
import { Layout, protectedRoutes } from './route-table.js';

// Feature pages load on demand. Until TASK-008…013 deliver them, the remaining protected routes show the planned-page
// stand-in. A feature registers its page here by path, e.g. '/orders': lazy(() => import(...)).
const PlannedPage = lazy(() => import('../pages/PlannedPage.jsx'));

// DEV ONLY (Plan 6): widget review page at /__ui. In production builds import.meta.env.DEV is false, so this branch
// and the page module are removed. Public (no session) so it works without an identity provider.
const UiReviewPage = import.meta.env.DEV ? lazy(() => import('../pages/UiReviewPage.jsx')) : null;
const devRoutes = UiReviewPage
  ? [{ path: '__ui', element: <Suspense fallback={<LoadingState />}><UiReviewPage /></Suspense>, handle: { title: 'UI widgets' } }]
  : [];
const catalogPage = (name) => lazy(() => import('@features/catalog').then((m) => ({ default: m[name] })));
const customerPage = (name) => lazy(() => import('@features/customer').then((m) => ({ default: m[name] })));
const omsPage = (name) => lazy(() => import('@features/oms').then((m) => ({ default: m[name] })));
const paymentPage = (name) => lazy(() => import('@features/payment').then((m) => ({ default: m[name] })));
const localmarketPage = (name) => lazy(() => import('@features/localmarket').then((m) => ({ default: m[name] })));
const bookingPage = (name) => lazy(() => import('@features/booking').then((m) => ({ default: m[name] })));
const warehousePage = (name) => lazy(() => import('@features/warehouse').then((m) => ({ default: m[name] })));
const pricingPage = (name) => lazy(() => import('@features/pricing').then((m) => ({ default: m[name] })));
const pageComponents = {
  '/warehouse/stock': warehousePage('WarehouseStockPage'),
  '/warehouse/picking': warehousePage('WarehousePickPage'),
  '/warehouse/dispatch': warehousePage('WarehouseDispatchPage'),
  '/warehouse/staff': warehousePage('WarehouseStaffPage'),
  '/warehouse/fulfillments/:id': warehousePage('WarehouseFulfillmentPage'),
  '/booking/resources': bookingPage('ResourcesPage'),
  '/booking/resources/new': bookingPage('ResourcePage'),
  '/booking/resources/:id': bookingPage('ResourcePage'),
  '/booking/slots': bookingPage('SlotsPage'),
  '/booking/bookings': bookingPage('BookingsPage'),
  '/booking/check-in': bookingPage('TicketCheckInPage'),
  '/pricing/price-lists': pricingPage('PriceListsPage'),
  '/pricing/price-lists/new': pricingPage('PriceListPage'),
  '/pricing/price-lists/:id': pricingPage('PriceListPage'),
  '/pricing/promotions': pricingPage('PromotionsPage'),
  '/pricing/promotions/new': pricingPage('PromotionPage'),
  '/pricing/promotions/:id': pricingPage('PromotionPage'),
  '/pricing/slot-markdown': pricingPage('SlotMarkdownRulesPage'),
  '/pricing/slot-markdown/new': pricingPage('SlotMarkdownRulePage'),
  '/pricing/slot-markdown/:id': pricingPage('SlotMarkdownRulePage'),
  '/pricing/slot-overrides': pricingPage('SlotPriceOverridesPage'),
  '/pricing/slot-overrides/new': pricingPage('SlotPriceOverridePage'),
  '/pricing/slot-overrides/:id': pricingPage('SlotPriceOverridePage'),
  '/pricing/campaigns': pricingPage('CampaignsPage'),
  '/pricing/campaigns/new': pricingPage('CampaignPage'),
  '/pricing/campaigns/:id': pricingPage('CampaignPage'),
  '/catalog/products': catalogPage('ProductsPage'),
  '/catalog/products/new': catalogPage('ProductPage'),
  '/catalog/products/:id': catalogPage('ProductPage'),
  '/catalog/categories': catalogPage('CategoriesPage'),
  '/catalog/collections': catalogPage('CollectionsPage'),
  '/inventory/items': catalogPage('InventoryItemsPage'),
  '/inventory/items/:id': catalogPage('InventoryItemPage'),
  '/inventory/stock-levels': catalogPage('StockLevelsPage'),
  '/inventory/locations': catalogPage('StockLocationsPage'),
  '/inventory/reservations': catalogPage('ReservationsPage'),
  '/customers': customerPage('CustomersPage'),
  '/customers/:id': customerPage('CustomerPage'),
  '/customers/groups': customerPage('CustomerGroupsPage'),
  '/customers/groups/:groupId': customerPage('CustomerGroupPage'),
  '/settings/customer-fields': customerPage('CustomerFieldPolicyPage'),
  '/orders': omsPage('OrdersPage'),
  '/orders/:id': omsPage('OrderPage'),
  '/orders/:id/changes': omsPage('OrderChangesPage'),
  '/orders/:id/payments': omsPage('OrderPaymentsPage'),
  '/orders/:id/messages': omsPage('OrderMessagesPage'),
  '/orders/:id/fulfillments': omsPage('OrderFulfillmentsPage'),
  '/returns': omsPage('ReturnsPage'),
  '/returns/:id': omsPage('ReturnPage'),
  '/fulfillments': omsPage('FulfillmentsPage'),
  '/fulfillments/:id': omsPage('FulfillmentPage'),
  '/fulfillments/shipping-profiles': omsPage('ShippingProfilesPage'),
  '/fulfillments/providers': omsPage('FulfillmentProvidersPage'),
  '/feedback/reviews': lazy(() => import('@features/feedback').then((m) => ({ default: m.ReviewsPage }))),
  '/feedback/surveys': lazy(() => import('@features/feedback').then((m) => ({ default: m.SurveysPage }))),
  '/feedback/surveys/new': lazy(() => import('@features/feedback').then((m) => ({ default: m.NewSurveyPage }))),
  '/feedback/surveys/:id': lazy(() => import('@features/feedback').then((m) => ({ default: m.SurveyPage }))),
  '/feedback/surveys/:id/questions': lazy(() => import('@features/feedback').then((m) => ({ default: m.SurveyQuestionsPage }))),
  '/feedback/surveys/:id/results': lazy(() => import('@features/feedback').then((m) => ({ default: m.SurveyResultsPage }))),
  '/feedback/surveys/:id/follow-ups': lazy(() => import('@features/feedback').then((m) => ({ default: m.FollowUpsPage }))),
  '/feedback/surveys/:id/shares': lazy(() => import('@features/feedback').then((m) => ({ default: m.SharesPage }))),
  '/feedback/surveys/:id/responses': lazy(() => import('@features/feedback').then((m) => ({ default: m.ResponsesPage }))),
  '/system/feedback/surveys': lazy(() => import('@features/feedback').then((m) => ({ default: m.PlatformSurveysPage }))),
  '/system/feedback/surveys/new': lazy(() => import('@features/feedback').then((m) => ({ default: m.NewSurveyPage }))),
  '/system/feedback/surveys/:id': lazy(() => import('@features/feedback').then((m) => ({ default: m.SurveyPage }))),
  '/system/feedback/surveys/:id/questions': lazy(() => import('@features/feedback').then((m) => ({ default: m.SurveyQuestionsPage }))),
  '/system/feedback/surveys/:id/results': lazy(() => import('@features/feedback').then((m) => ({ default: m.SurveyResultsPage }))),
  '/system/feedback/surveys/:id/follow-ups': lazy(() => import('@features/feedback').then((m) => ({ default: m.FollowUpsPage }))),
  '/system/feedback/surveys/:id/shares': lazy(() => import('@features/feedback').then((m) => ({ default: m.SharesPage }))),
  '/system/feedback/surveys/:id/responses': lazy(() => import('@features/feedback').then((m) => ({ default: m.ResponsesPage }))),
  '/system/feedback/survey-templates/new': lazy(() => import('@features/feedback').then((m) => ({ default: m.SurveyTemplateEditorPage }))),
  '/system/feedback/survey-templates/:code/versions/new': lazy(() => import('@features/feedback').then((m) => ({ default: m.SurveyTemplateEditorPage }))),
  '/system/feedback/survey-templates': lazy(() => import('@features/feedback').then((m) => ({ default: m.SurveyTemplatesPage }))),
  '/feedback/ideas': lazy(() => import('@features/feedback').then((m) => ({ default: m.IdeasPage }))),
  '/feedback/ideas/categories': lazy(() => import('@features/feedback').then((m) => ({ default: m.IdeaCategoriesPage }))),
  '/system/feedback/ideas': lazy(() => import('@features/feedback').then((m) => ({ default: m.IdeasPage }))),
  '/system/workflows': lazy(() => import('@features/system').then((m) => ({ default: m.WorkflowsPage }))),
  '/': lazy(() => import('@features/system').then((m) => ({ default: m.DashboardPage }))),
  '/system/chat-reports': lazy(() => import('@features/system').then((m) => ({ default: m.ChatReportsPage }))),
  '/system/chat-reports/:reportId': lazy(() => import('@features/system').then((m) => ({ default: m.ChatReportPage }))),
  '/system/roles': lazy(() => import('@features/system').then((m) => ({ default: m.PlatformRolesPage }))),
  '/system/roles/audit': lazy(() => import('@features/system').then((m) => ({ default: m.PlatformRoleAuditPage }))),
  '/system/roles/:roleId': lazy(() => import('@features/system').then((m) => ({ default: m.PlatformRolePage }))),
  '/system/search-indexes': lazy(() => import('@features/system').then((m) => ({ default: m.SearchIndexesPage }))),
  '/system/notifications': lazy(() => import('@features/system').then((m) => ({ default: m.NotificationsPage }))),
  '/system/workflows/:workflowId/:transactionId/:runId': lazy(() => import('@features/system').then((m) => ({ default: m.WorkflowRunPage }))),
  '/feedback/benchmarks': lazy(() => import('@features/feedback').then((m) => ({ default: m.BenchmarksPage }))),
  '/feedback/reports': lazy(() => import('@features/feedback').then((m) => ({ default: m.ReportsPage }))),
  '/system/pricing/survey-rewards': pricingPage('SurveyRewardAssignmentsPage'),
  '/system/local-market/stalls': localmarketPage('StallReviewPage'),
  '/system/local-market/clusters': localmarketPage('ClustersPage'),
  '/system/local-market/clusters/new': localmarketPage('ClusterFormPage'),
  '/system/local-market/clusters/:id': localmarketPage('ClusterFormPage'),
  '/settings/stall': localmarketPage('StallProfilePage'),
  '/settings/stall/calendar': localmarketPage('OperatingCalendarPage'),
  '/settings/stall/fees': localmarketPage('StallFeesPage'),
  '/settings/stall/photos': localmarketPage('StallPhotosPage'),
  '/payments/reconciliation': paymentPage('ReconciliationWorklistPage'),
  '/settings/stall/payee': paymentPage('PayeeAccountPage'),
  '/system/local-market/stall-photos': localmarketPage('StallPhotoReviewPage'),
  '/system/local-market/intent-rules': localmarketPage('IntentRulesPage'),
  // storeconfig loads with the shell, so its pages are lazy inside the feature (TASK-009).
  '/settings/store': StoreSettingsPage,
  '/settings/regions': RegionsPage,
  '/settings/sales-channels': SalesChannelsPage,
  '/settings/team': TeamPage,
  '/settings/api-keys': ApiKeysPage,
};

function protectedElement(entry) {
  if (entry.unavailable) return <UnavailablePage route={entry} />;
  const Page = pageComponents[entry.path] ?? PlannedPage;
  return (
    <RequireAccess rule={entry.access}>
      <Page />
    </RequireAccess>
  );
}

const toChild = (entry, base = '') => ({
  path: base ? entry.path.slice(base.length + 1) : entry.path === '/' ? undefined : entry.path.slice(1),
  index: entry.path === '/' || undefined,
  element: protectedElement(entry),
  handle: { route: entry },
});

/**
 * The route tree. Exported so tests can build a memory router from the same definition.
 * @param {object} [options]
 * @param {import('react-router').RouteObject[]} [options.extraProtected]  more routes inside the operational shell
 *   (behind RequireSession and the shell's error boundary); used by tests to mount probe pages.
 */
export function buildRoutes({ extraProtected = [] } = {}) {
  const operational = protectedRoutes.filter((r) => r.layout === Layout.OPERATIONAL);
  const settings = protectedRoutes.filter((r) => r.layout === Layout.SETTINGS);
  const firstSettingsPath = (settings.find((r) => !r.unavailable) ?? settings[0]).path;
  const authStep = (path, Page) => ({
    path: path.slice(1),
    element: (
      <AuthStepRoute path={path}>
        <Page />
      </AuthStepRoute>
    ),
  });

  return [
    {
      element: <Outlet />,
      errorElement: <RootErrorPage />,
      children: [
        ...devRoutes,
        authStep('/login', SignInPage),
        authStep('/login/mfa', MfaPage),
        authStep('/login/device', DeviceVerificationPage),
        authStep('/accept-invite', InvitePage),
        { path: 'auth/callback', element: <CallbackRoute /> },
        {
          path: 'unauthorized',
          element: (
            <main id="main-content" className="auth-layout">
              <div className="auth-panel">
                <AccessDeniedPage standalone />
              </div>
            </main>
          ),
        },
        {
          element: <RequireSession />,
          children: [
            {
              element: <OperationalLayout />,
              children: [
                {
                  // Pathless boundary: a failing page renders its error inside the shell, so navigation stays usable.
                  errorElement: <RouteErrorPage />,
                  children: [
                    ...operational.map((entry) => toChild(entry)),
                    ...extraProtected,
                    {
                      path: 'settings',
                      element: <SettingsLayout />,
                      children: [
                        { index: true, element: <Navigate to={firstSettingsPath} replace /> },
                        ...settings.map((entry) => toChild(entry, '/settings')),
                      ],
                    },
                    { path: '*', element: <NotFoundPage />, handle: { title: 'Page not found' } },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ];
}

export function createAppRouter() {
  return createBrowserRouter(buildRoutes());
}
