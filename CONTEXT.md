# React Architecture and Page Routing Specification: admin-webapp

> **Verification status (2026-10-24):** This document is an architectural proposal, not a verified implementation or backend contract. Backend design documentation and partial IAM implementation are available in the sibling `../mnd-store-api/` repository, but no OpenAPI artifact was found. The API design matrix is not proof that every route is implemented. Treat its routes, roles, entities, payloads, and dependency choices as candidates except where the discovery record cites backend documentation and code. See [Platform Architecture](./.rules/specs/platform-architecture.md), [Identity and Routing](./.rules/specs/identity-and-routing.md), and [Data and API](./.rules/specs/data-and-api.md).

## 1. Executive Architecture Strategy & Modular Monolith Alignment

### Context & Strategic Importance

**Scope rule (user decision 2026-12-03, ADR-002 B):** new platform operations (security/IAM administration, audit, platform configuration, health, outbox operations, recovery) are built in mnd-system-webapp; the platform screens that already exist here stay here unchanged. New platform screens go to mnd-system-webapp unless the user decides otherwise.

The admin-webapp enterprise application functions as the primary administrative, merchant, and operational control plane for the com.mnd.store commerce platform. As e-commerce platforms expand in functional scope, client-side codebases often suffer from architectural decay, tight component coupling, state corruption, and cascading regression risks. To eliminate these vulnerabilities, the admin-webapp frontend architecture is deliberately designed as a client-side modular monolith that directly mirrors the bounded contexts and package layout (com.mnd.store.modules.*) of the backend Java system architecture.

By strictly mirroring backend domain boundaries within the React SPA, the system ensures that changes in one business domain—such as price set calculation rules or promotion campaign budgets—remain completely isolated from unrelated operational surfaces like fulfillment pick lists or identity access management. This structural alignment reduces the blast radius of client-side code modifications, limits testing scope, simplifies developer onboarding, and guarantees strict parity between client user interface components and the underlying domain entities, DTO contracts, and transactional boundaries of the core backend system.

### Architectural Principles & Domain Mapping

The frontend application architecture mirrors the nine functional backend domain modules defined in the system specification. Each domain is instantiated as an isolated client-side feature module within src/features/ with strict public interface boundaries:

* Identity & Access Management (iam): Governs administrative user authentication, multi-factor authentication (MFA) challenges against auth_mfa_factor, user invite acceptance (invite_rbac_role), secret and publishable API key management (api_key), and fine-grained role-based access control (RBAC).
* Customer & Relationship Management (customer): Manages customer profile metadata, address books (customer_address), customer account holder links, and customer group segmentations (customer_group).
* Product Catalog & Inventory (catalog): Controls product taxonomies (product_category, product_collection), multi-variant option matrices (product_variant), product tags, image assets, stock location allocations (stock_location), inventory item tracking (inventory_item), and real-time stock reservations (reservation_item).
* Pricing & Promotion Engine (pricing): Manages decoupled price sets (price_set), multi-currency price lists (price_list), volume pricing rules, promotional application methods, campaign structures (promotion_campaign), and campaign budget tracking (promotion_campaign_budget).
* Cart & Checkout (cart): Facilitates administrative session inspection, line item tax line and shipping method adjustments, manual cart troubleshooting, and checkout collection debugging (cart_payment_collection).
* Order Management System & Fulfillment (oms): Manages immutable order lifecycles (order), versioned order modifications (order_change, order_change_action), claims (order_claim), exchanges, returns (return), fulfillment packing slips (fulfillment), shipping profiles (shipping_profile), and stock location fulfillment mappings (location_fulfillment_provider).
* Payment & Financial Transactions (payment): Coordinates payment collections (payment_collection), payment sessions (payment_session), authorizations, captures (capture), refunds (refund), and real-time tracking of on-chain blockchain deposit addresses (blockchain_deposit_address) and transaction confirmations (blockchain_transaction).
* Store, Regions & Localization (storeconfig): Manages global store defaults (store), active currencies (store_currency), regional tax structures (tax_region, tax_rate), geographic service zones (service_zone), and sales channel bindings (sales_channel).
* System Infrastructure & Utilities (system): Provides operational visibility into asynchronous workflow orchestrations (workflow_execution), search index sync states (search_index_sync), custom grid layout preferences (layout_configuration), client view filters (view_configuration), and platform notifications.

To enforce domain isolation at build time, cross-feature imports are governed through explicit feature public API boundaries (src/features/<domain>/index.ts). Direct internal sub-directory imports across feature boundaries are strictly prohibited and enforced via ESLint import rules and TypeScript path aliases (@/features/<domain>).

### Proposed Core Technology Stack (Unverified)

| Layer / Component | Technology Choice | Architectural Purpose & Enforcement Strategy |
| --- | --- | --- |
| Frontend Framework | React 18 SPA | High-throughput concurrent rendering, automatic batching, dynamic transition management, and component layout tree encapsulation. |
| Routing Engine | React Router v6 (Data APIs) | Declarative nested routing, route-level data loaders/actions, dynamic code-splitting via React.lazy, higher-order guard layers, and error boundary encapsulation. |
| State Management | TanStack Query v5 + Zustand / React Context | Complete decoupling of asynchronous server state caching (React Query) from client-only UI state, active filter contexts, and layout configurations (Zustand). |
| Form & Validation Engine | React Hook Form + Zod | Uncontrolled form performance with zero-re-render field validation. Zod schemas mirror backend DTO validation requirements (com.mnd.store.modules.<domain>.dto.*). |
| UI & Layout Framework | Tailwind CSS / Headless UI | Design-token-driven layout styling, highly responsive data tables, slide-over inspection drawers, accessible modal overlays, and dense operational grids. |
| HTTP Transport Layer | Axios / Fetch Wrappers | Centralized client transport providing interceptor-driven JWT handling, publishable/secret key header injection, and global backend response envelope parsing. |
| Type & Contract Sync | TypeScript 5.x + OpenAPI Generator | Strict compile-time type safety with automated schema sync converting Java DTO definitions into frontend TypeScript type interfaces. |

> **Transition**

With the strategic architecture and technology selection established, the concrete codebase directory layout physically enforces these module boundaries across the application repository.

## 2. Standardized Feature-First Directory Structure

### Context & Strategic Importance

To prevent codebase degradation, streamline multi-team developer workflows, and guarantee complete structural symmetry with the Java backend package structure (com.mnd.store.modules.*), admin-webapp mandates a strict feature-first folder organization. Co-locating components, state hooks, page views, types, and API callers within domain-specific feature folders ensures that technical implementations remain tightly aligned with business domain ownership.

### Directory Layout Tree

```text
admin-webapp/
├── public/
│   └── favicon.ico
├── src/
│   ├── app/
│   │   ├── config/
│   │   │   ├── env.config.ts
│   │   │   └── query-client.config.ts
│   │   ├── providers/
│   │   │   ├── AuthProvider.tsx
│   │   │   ├── QueryProvider.tsx
│   │   │   └── ThemeProvider.tsx
│   │   ├── router/
│   │   │   ├── app-router.tsx
│   │   │   └── routes.config.tsx
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── common/
│   │   ├── api/
│   │   │   ├── http-client.ts
│   │   │   └── response-envelope.dto.ts
│   │   ├── components/
│   │   │   ├── data-table/
│   │   │   ├── feedback/
│   │   │   ├── forms/
│   │   │   └── navigation/
│   │   ├── hooks/
│   │   │   ├── use-debounce.ts
│   │   │   └── use-toast.ts
│   │   ├── types/
│   │   │   ├── api-response.type.ts
│   │   │   └── pagination.type.ts
│   │   └── utils/
│   │       ├── currency-formatter.ts
│   │       └── date-formatter.ts
│   ├── features/
│   │   ├── iam/
│   │   │   ├── api/
│   │   │   ├── components/
│   │   │   ├── hooks/
│   │   │   ├── pages/
│   │   │   ├── types/
│   │   │   ├── utils/
│   │   │   └── index.ts
│   │   ├── customer/
│   │   │   ├── api/
│   │   │   ├── components/
│   │   │   ├── hooks/
│   │   │   ├── pages/
│   │   │   ├── types/
│   │   │   ├── utils/
│   │   │   └── index.ts
│   │   ├── catalog/
│   │   │   ├── api/
│   │   │   ├── components/
│   │   │   ├── hooks/
│   │   │   ├── pages/
│   │   │   ├── types/
│   │   │   ├── utils/
│   │   │   └── index.ts
│   │   ├── pricing/
│   │   │   ├── api/
│   │   │   ├── components/
│   │   │   ├── hooks/
│   │   │   ├── pages/
│   │   │   ├── types/
│   │   │   ├── utils/
│   │   │   └── index.ts
│   │   ├── cart/
│   │   │   ├── api/
│   │   │   ├── components/
│   │   │   ├── hooks/
│   │   │   ├── pages/
│   │   │   ├── types/
│   │   │   ├── utils/
│   │   │   └── index.ts
│   │   ├── oms/
│   │   │   ├── api/
│   │   │   ├── components/
│   │   │   ├── hooks/
│   │   │   ├── pages/
│   │   │   ├── types/
│   │   │   ├── utils/
│   │   │   └── index.ts
│   │   ├── payment/
│   │   │   ├── api/
│   │   │   ├── components/
│   │   │   ├── hooks/
│   │   │   ├── pages/
│   │   │   ├── types/
│   │   │   ├── utils/
│   │   │   └── index.ts
│   │   ├── storeconfig/
│   │   │   ├── api/
│   │   │   ├── components/
│   │   │   ├── hooks/
│   │   │   ├── pages/
│   │   │   ├── types/
│   │   │   ├── utils/
│   │   │   └── index.ts
│   │   └── system/
│   │       ├── api/
│   │       ├── components/
│   │       ├── hooks/
│   │       ├── pages/
│   │       ├── types/
│   │       ├── utils/
│   │       └── index.ts
│   └── index.css
├── package.json
├── tsconfig.json
└── vite.config.ts
```

### Structural Governance Rules

To preserve domain isolation, cross-feature interaction is strictly governed by the following engineering rules:

1. Public API Index Boundary: Every feature folder (src/features/<domain>) must expose a root index.ts barrel file acting as its public interface. External features are strictly forbidden from reaching into internal feature sub-directories (e.g., import { ProductTable } from '@/features/catalog/components/ProductTable'). Cross-feature imports must target the public API contract (e.g., import { ProductTable } from '@/features/catalog').
2. Enforcement via ESLint Restricted Paths: ESLint rules (import/no-restricted-paths) build-check and prevent deep internal cross-feature imports:

```json
{
  "rules": {
    "no-restricted-imports": ["error", {
      "patterns": [{
        "group": ["@/features/*/*"],
        "message": "Deep cross-feature imports are forbidden. Import solely from the feature root public API (@/features/<domain>)."
      }]
    }]
  }
}
```

1. Unidirectional Shared Layer Imports: Code inside src/features/ is permitted to import generic infrastructure, components, and HTTP clients from src/common/ or setup scripts from src/app/. However, src/common/ must remain pure and generic; it is strictly prohibited from importing any code from src/features/.
2. No Direct Cross-Feature State Mutation: A feature cannot directly mutate the local state or cache of another feature. If feature action sequence interactions occur (such as updating an inventory level inside catalog requiring an order detail refetch inside oms), the action must be coordinated through explicit Query Key invalidation or global event orchestration.

> **Transition**

With directory boundaries physically enforced, identity verification, authorization mechanics, and role-based route access controls can be securely integrated into the application routing layout.

## 3. Proposed Authentication, RBAC Route Guards, & Identity Management

The flows, role names, and policies below are candidates only. The backend IAM SAD and current controllers differ in several places; see the verification notes in `.rules/specs/identity-and-routing.md`.

### Context & Strategic Importance

Securing administrative merchant portals requires centralized token handling, precise identity verification, proactive route guarding, and granular request sign-offs. Protecting core operational views prevents unauthenticated actors or low-privilege roles from exposing sensitive corporate data or mutating underlying database records.

### Authentication Flow Architecture

The administrative authentication pipeline uses a multi-tier identity and token authorization architecture:

```text
 Unauthenticated Client               API Gateway / Auth Service          IAM Database Domain
 ┌──────────────────────┐             ┌────────────────────────┐          ┌──────────────────────┐
 │ POST /auth/login     ├────────────►│ Validate Credentials   ├─────────►│ auth_identity / user │
 └──────────────────────┘             └───────────┬────────────┘          └──────────────────────┘
                                                  │
                                                  ▼
                                      ┌────────────────────────┐          ┌──────────────────────┐
                                      │ MFA Required Check     ├─────────►│ auth_mfa_factor      │
                                      └───────────┬────────────┘          └──────────────────────┘
                                                  │
                                                  ▼
 ┌──────────────────────┐             ┌────────────────────────┐
 │ In-Memory JWT Store  │◄────────────┤ Issue Short-Lived JWT  │
 └──────────────────────┘             └────────────────────────┘
```

* Authentication & MFA Lifecycle: Initial login requests submit user credentials to POST /auth/login validating against backend auth_identity records. If multi-factor authentication is configured, the gateway responds with a partial session token requiring secondary passcode verification via POST /auth/mfa against auth_mfa_factor before issuing a full administrative JSON Web Token (JWT).
* Token Storage & In-Memory Lifecycle: Issued short-lived JWT access tokens are stored strictly in-memory within the React application AuthProvider state to prevent Cross-Site Scripting (XSS) token extraction. Silent token refresh procedures utilize HttpOnly, Secure cookies to request fresh JWTs prior to expiration.
* Header & Key Injection Context:
  * Authorization: Bearer <JWT>: Attached automatically by HTTP interceptors to all standard administrative user session requests to establish authenticated identity and verify active user_rbac_role links.
  * X-Secret-Key: Reserved for elevated server-to-server or high-privilege administrative system actions validated directly against backend api_key records.
  * X-Publishable-Key: Injected into catalog and pricing queries when filtering contextual data by a specific sales channel (publishable_api_key_sales_channel mapped to sales_channel_id).

### RBAC Permission Matrix & Guard Model

| Administrative Persona | Permitted HTTP Methods | Accessible UI Feature Domains | Backing Schema / Persistence Scope |
| --- | --- | --- | --- |
| Admin | GET, POST, PUT, PATCH, DELETE | Full platform control across all 9 feature modules, including system configurations, security keys, user invites, and workflow execution monitoring. | account_holder, api_key, user_rbac_role, invite, workflow_execution, all system tables. |
| Editor | GET, POST, PUT, PATCH | Full catalog creation/updates, multi-location stock balance adjustments, price sets, campaigns, and OMS modifications. Excluded from security keys (/keys) and IAM administration. | product, product_variant, inventory_level, price_set, promotion, order, order_change, fulfillment. |
| Viewer | GET | Read-only inspection across catalog, pricing, orders, customer lists, store configurations, and workflow dashboards. All write/mutation actions are stripped from the UI. | All platform domain entities (read-only query model scope). |
| Customer Support | GET, POST, PATCH | Customer profile management, order change tracking, manual return creation, claim processing, line-item adjustments, and store credit allocation. | customer, customer_address, order, order_change, order_claim, return, order_credit_line. |
| Warehouse Manager | GET, POST, PATCH | Stock location management, physical inventory counts, fulfillment label generation, pick list operations, and shipping provider updates. | inventory_item, inventory_level, stock_location, fulfillment, fulfillment_label, shipping_option. |

### Guard Component Specification

Client-side protection relies on layered Higher-Order Components (HOCs) wrapping React Router v6 child routes:

* <RequireAuth />: Verifies the existence of a valid, unexpired administrative JWT session in the AuthProvider state. Unauthenticated access attempts redirect to /login, preserving the attempted path location state for post-login navigation.
* <RequireRole allowedRoles={['ADMIN', 'EDITOR']} />: Inspects the claims embedded inside the active user's user_rbac_role mappings. If the active role does not match the permitted roles, rendering halts and redirects the user to /unauthorized.
* <InviteCompletionGuard />: Inspects user identity state for pending invite_rbac_role records. Users navigating with uncompleted onboarding invites are strictly isolated to the /accept-invite route, blocking access to main portal views until account onboarding completes.

5. Transition

These authorization controls serve as the foundational security perimeter for the declarative router layout and code-split component map.

## 4. React Router v6 Route Map & Component Hierarchy

### Context & Strategic Importance

A declarative, nested routing architecture built on React Router v6 (using Data APIs) enables clean layout inheritance, automated error boundary catching, dynamic breadcrumbs, deep-linking, and performance optimization through route-level code splitting (React.lazy).

### Proposed Route Table (Not Verified Against Implemented Backend Routes)

| Route Path URL | Page Component Name | Primary Backend API Endpoint & Gateway Method | Allowed RBAC Role Scope | Primary Database Entities | Layout Assignment |
| --- | --- | --- | --- | --- | --- |
| /login | LoginPage | POST /auth/login | Public | auth_identity, user | Unauthenticated |
| /login/mfa | MfaChallengePage | POST /auth/mfa | Partial Auth | auth_mfa_factor | Unauthenticated |
| /accept-invite | AcceptInvitePage | GET /invites | Invite Token | invite, invite_rbac_role | Unauthenticated |
| /unauthorized | UnauthorizedPage | None | Public | None | Unauthenticated |
| / | DashboardOverviewPage | GET /orders, GET /workflows | Viewer, Editor, Admin | order, workflow_execution | Operational |
| /system/workflows | WorkflowMonitoringPage | GET /workflows | Admin | workflow_execution | Operational |
| /system/search-indexes | SearchIndexStatusPage | GET /search | Admin | search_index, search_postgres_index | Operational |
| /system/notifications | NotificationCenterPage | GET /notifications | Viewer, Editor, Admin | notification, notification_provider | Operational |
| /settings/store | StoreSettingsPage | GET /store | Admin | store, store_currency, store_locale | Settings Shell |
| /settings/regions | RegionSettingsPage | GET /regions | Admin | region, region_country, tax_region | Settings Shell |
| /settings/sales-channels | SalesChannelPage | GET /sales-channels | Admin | sales_channel, sales_channel_stock_location | Settings Shell |
| /settings/api-keys | ApiKeyManagementPage | GET /keys | Admin | api_key, publishable_api_key_sales_channel | Settings Shell |
| /catalog/products | ProductListPage | GET /products | Viewer, Editor, Admin | product, product_category | Operational |
| /catalog/products/new | ProductCreatePage | POST /products | Editor, Admin | product, product_variant, price_set | Operational |
| /catalog/products/:id | ProductDetailPage | GET /products/{id}, PATCH /products/{id} | Viewer, Editor, Admin | product, product_variant, image | Operational |
| /catalog/categories | CategoryTreePage | GET /categories | Viewer, Editor, Admin | product_category | Operational |
| /catalog/collections | CollectionListPage | GET /collections | Viewer, Editor, Admin | product_collection | Operational |
| /inventory/stock-levels | StockLevelListPage | GET /inventory | Warehouse, Editor, Admin | inventory_item, inventory_level | Operational |
| /inventory/locations | StockLocationPage | GET /inventory/locations | Warehouse, Admin | stock_location, stock_location_address | Operational |
| /pricing/price-lists | PriceListPage | GET /prices | Editor, Admin | price_list, price_set, price_rule | Operational |
| /pricing/promotions | PromotionListPage | GET /promotions, POST /promotions | Editor, Admin | promotion, promotion_rule | Operational |
| /pricing/campaigns | CampaignListPage | GET /campaigns | Editor, Admin | promotion_campaign, promotion_campaign_budget | Operational |
| /customers | CustomerListPage | GET /customers | Customer Support, Editor, Admin | customer | Operational |
| /customers/:id | CustomerDetailPage | GET /customers/{id} | Customer Support, Editor, Admin | customer, customer_address, customer_group | Operational |
| /customers/groups | CustomerGroupPage | POST /customer-groups | Editor, Admin | customer_group, customer_group_customer | Operational |
| /orders | OrderListPage | GET /orders | Customer Support, Editor, Admin | order, order_summary | Operational |
| /orders/:id | OrderDetailPage | GET /orders/{id} | Customer Support, Editor, Admin | order, order_item, order_address | Operational |
| /orders/:id/changes | OrderChangeHistoryPage | GET /orders/{id}/changes | Customer Support, Editor, Admin | order_change, order_change_action | Operational |
| /orders/:id/returns | OrderReturnPage | POST /orders/{id}/returns | Customer Support, Editor, Admin | return, return_item, return_reason | Operational |
| /orders/:id/claims | OrderClaimPage | POST /orders/{id}/claims | Customer Support, Editor, Admin | order_claim, order_claim_item | Operational |
| /fulfillments | FulfillmentListPage | GET /fulfillments, POST /fulfillments | Warehouse, Editor, Admin | fulfillment, fulfillment_item | Operational |
| /fulfillments/shipping-profiles | ShippingProfilePage | GET /shipping-profiles | Admin | shipping_profile, shipping_option | Operational |
| /fulfillments/providers | FulfillmentProviderPage | GET /fulfillment-providers | Admin | fulfillment_provider, location_fulfillment_provider | Operational |
| /payments/collections | PaymentCollectionPage | GET /payment-sessions | Customer Support, Admin | payment_collection, payment_session | Operational |
| /payments/captures | PaymentCapturePage | POST /payments/capture | Admin | capture, payment | Operational |
| /payments/refunds | PaymentRefundPage | POST /payments/refund | Customer Support, Admin | refund, refund_reason | Operational |
| /payments/blockchain-transactions | BlockchainTxMonitorPage | GET /blockchain-transactions | Admin | blockchain_transaction, blockchain_deposit_address | Operational |

### Nested Route Code Specimen

```jsx
import React, { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate, Outlet } from 'react-router-dom';
import { RootLayout } from '@/app/layouts/RootLayout';
import { OperationalDashboardLayout } from '@/app/layouts/OperationalDashboardLayout';
import { SettingsFormShellLayout } from '@/app/layouts/SettingsFormShellLayout';
import { RequireAuth } from '@/features/iam/components/RequireAuth';
import { RequireRole } from '@/features/iam/components/RequireRole';
import { InviteCompletionGuard } from '@/features/iam/components/InviteCompletionGuard';
import { PageLoadingSpinner } from '@/common/components/feedback/PageLoadingSpinner';
import { RouteErrorBoundary } from '@/common/components/feedback/RouteErrorBoundary';

// Lazy-Loaded Feature Modules
const LoginPage = lazy(() => import('@/features/iam/pages/LoginPage'));
const MfaChallengePage = lazy(() => import('@/features/iam/pages/MfaChallengePage'));
const AcceptInvitePage = lazy(() => import('@/features/iam/pages/AcceptInvitePage'));
const UnauthorizedPage = lazy(() => import('@/features/iam/pages/UnauthorizedPage'));

const DashboardOverviewPage = lazy(() => import('@/features/system/pages/DashboardOverviewPage'));
const WorkflowMonitoringPage = lazy(() => import('@/features/system/pages/WorkflowMonitoringPage'));
const SearchIndexStatusPage = lazy(() => import('@/features/system/pages/SearchIndexStatusPage'));
const NotificationCenterPage = lazy(() => import('@/features/system/pages/NotificationCenterPage'));

const StoreSettingsPage = lazy(() => import('@/features/storeconfig/pages/StoreSettingsPage'));
const RegionSettingsPage = lazy(() => import('@/features/storeconfig/pages/RegionSettingsPage'));
const SalesChannelPage = lazy(() => import('@/features/storeconfig/pages/SalesChannelPage'));
const ApiKeyManagementPage = lazy(() => import('@/features/iam/pages/ApiKeyManagementPage'));

const ProductListPage = lazy(() => import('@/features/catalog/pages/ProductListPage'));
const ProductCreatePage = lazy(() => import('@/features/catalog/pages/ProductCreatePage'));
const ProductDetailPage = lazy(() => import('@/features/catalog/pages/ProductDetailPage'));
const CategoryTreePage = lazy(() => import('@/features/catalog/pages/CategoryTreePage'));
const CollectionListPage = lazy(() => import('@/features/catalog/pages/CollectionListPage'));
const StockLevelListPage = lazy(() => import('@/features/catalog/pages/StockLevelListPage'));
const StockLocationPage = lazy(() => import('@/features/catalog/pages/StockLocationPage'));

const PriceListPage = lazy(() => import('@/features/pricing/pages/PriceListPage'));
const PromotionListPage = lazy(() => import('@/features/pricing/pages/PromotionListPage'));
const CampaignListPage = lazy(() => import('@/features/pricing/pages/CampaignListPage'));

const CustomerListPage = lazy(() => import('@/features/customer/pages/CustomerListPage'));
const CustomerDetailPage = lazy(() => import('@/features/customer/pages/CustomerDetailPage'));
const CustomerGroupPage = lazy(() => import('@/features/customer/pages/CustomerGroupPage'));

const OrderListPage = lazy(() => import('@/features/oms/pages/OrderListPage'));
const OrderDetailPage = lazy(() => import('@/features/oms/pages/OrderDetailPage'));
const OrderChangeHistoryPage = lazy(() => import('@/features/oms/pages/OrderChangeHistoryPage'));
const OrderReturnPage = lazy(() => import('@/features/oms/pages/OrderReturnPage'));
const OrderClaimPage = lazy(() => import('@/features/oms/pages/OrderClaimPage'));

const FulfillmentListPage = lazy(() => import('@/features/oms/pages/FulfillmentListPage'));
const ShippingProfilePage = lazy(() => import('@/features/oms/pages/ShippingProfilePage'));
const FulfillmentProviderPage = lazy(() => import('@/features/oms/pages/FulfillmentProviderPage'));

const PaymentCollectionPage = lazy(() => import('@/features/payment/pages/PaymentCollectionPage'));
const PaymentCapturePage = lazy(() => import('@/features/payment/pages/PaymentCapturePage'));
const PaymentRefundPage = lazy(() => import('@/features/payment/pages/PaymentRefundPage'));
const BlockchainTxMonitorPage = lazy(() => import('@/features/payment/pages/BlockchainTxMonitorPage'));

export const appRouter = createBrowserRouter([
  {
    path: '/',
    element: (
      <Suspense fallback={<PageLoadingSpinner />}>
        <Outlet />
      </Suspense>
    ),
    errorElement: <RouteErrorBoundary />,
    children: [
      // Public Unauthenticated Authentication Routes
      { path: 'login', element: <LoginPage /> },
      { path: 'login/mfa', element: <MfaChallengePage /> },
      { path: 'accept-invite', element: <AcceptInvitePage /> },
      { path: 'unauthorized', element: <UnauthorizedPage /> },

      // Protected Administrative Portal Shell
      {
        element: (
          <RequireAuth>
            <InviteCompletionGuard>
              <RootLayout />
            </InviteCompletionGuard>
          </RequireAuth>
        ),
        children: [
          // Operational Layout Route Group
          {
            element: <OperationalDashboardLayout />,
            children: [
              { index: true, element: <DashboardOverviewPage /> },
              
              // System Infrastructure
              { path: 'system/workflows', element: <RequireRole allowedRoles={['ADMIN']}><WorkflowMonitoringPage /></RequireRole> },
              { path: 'system/search-indexes', element: <RequireRole allowedRoles={['ADMIN']}><SearchIndexStatusPage /></RequireRole> },
              { path: 'system/notifications', element: <RequireRole allowedRoles={['ADMIN', 'EDITOR', 'VIEWER']}><NotificationCenterPage /></RequireRole> },

              // Catalog & Inventory
              { path: 'catalog/products', element: <RequireRole allowedRoles={['ADMIN', 'EDITOR', 'VIEWER']}><ProductListPage /></RequireRole> },
              { path: 'catalog/products/new', element: <RequireRole allowedRoles={['ADMIN', 'EDITOR']}><ProductCreatePage /></RequireRole> },
              { path: 'catalog/products/:id', element: <RequireRole allowedRoles={['ADMIN', 'EDITOR', 'VIEWER']}><ProductDetailPage /></RequireRole> },
              { path: 'catalog/categories', element: <RequireRole allowedRoles={['ADMIN', 'EDITOR', 'VIEWER']}><CategoryTreePage /></RequireRole> },
              { path: 'catalog/collections', element: <RequireRole allowedRoles={['ADMIN', 'EDITOR', 'VIEWER']}><CollectionListPage /></RequireRole> },
              { path: 'inventory/stock-levels', element: <RequireRole allowedRoles={['ADMIN', 'EDITOR', 'WAREHOUSE_MANAGER']}><StockLevelListPage /></RequireRole> },
              { path: 'inventory/locations', element: <RequireRole allowedRoles={['ADMIN', 'WAREHOUSE_MANAGER']}><StockLocationPage /></RequireRole> },

              // Pricing & Promotions
              { path: 'pricing/price-lists', element: <RequireRole allowedRoles={['ADMIN', 'EDITOR']}><PriceListPage /></RequireRole> },
              { path: 'pricing/promotions', element: <RequireRole allowedRoles={['ADMIN', 'EDITOR']}><PromotionListPage /></RequireRole> },
              { path: 'pricing/campaigns', element: <RequireRole allowedRoles={['ADMIN', 'EDITOR']}><CampaignListPage /></RequireRole> },

              // Customer Management
              { path: 'customers', element: <RequireRole allowedRoles={['ADMIN', 'EDITOR', 'CUSTOMER_SUPPORT', 'VIEWER']}><CustomerListPage /></RequireRole> },
              { path: 'customers/:id', element: <RequireRole allowedRoles={['ADMIN', 'EDITOR', 'CUSTOMER_SUPPORT', 'VIEWER']}><CustomerDetailPage /></RequireRole> },
              { path: 'customers/groups', element: <RequireRole allowedRoles={['ADMIN', 'EDITOR']}><CustomerGroupPage /></RequireRole> },

              // OMS & Order Modifications
              { path: 'orders', element: <RequireRole allowedRoles={['ADMIN', 'EDITOR', 'CUSTOMER_SUPPORT', 'VIEWER']}><OrderListPage /></RequireRole> },
              { path: 'orders/:id', element: <RequireRole allowedRoles={['ADMIN', 'EDITOR', 'CUSTOMER_SUPPORT', 'VIEWER']}><OrderDetailPage /></RequireRole> },
              { path: 'orders/:id/changes', element: <RequireRole allowedRoles={['ADMIN', 'EDITOR', 'CUSTOMER_SUPPORT']}><OrderChangeHistoryPage /></RequireRole> },
              { path: 'orders/:id/returns', element: <RequireRole allowedRoles={['ADMIN', 'EDITOR', 'CUSTOMER_SUPPORT']}><OrderReturnPage /></RequireRole> },
              { path: 'orders/:id/claims', element: <RequireRole allowedRoles={['ADMIN', 'EDITOR', 'CUSTOMER_SUPPORT']}><OrderClaimPage /></RequireRole> },

              // Fulfillment & Logistics
              { path: 'fulfillments', element: <RequireRole allowedRoles={['ADMIN', 'EDITOR', 'WAREHOUSE_MANAGER']}><FulfillmentListPage /></RequireRole> },
              { path: 'fulfillments/shipping-profiles', element: <RequireRole allowedRoles={['ADMIN']}><ShippingProfilePage /></RequireRole> },
              { path: 'fulfillments/providers', element: <RequireRole allowedRoles={['ADMIN']}><FulfillmentProviderPage /></RequireRole> },

              // Payment & Financial Settlements
              { path: 'payments/collections', element: <RequireRole allowedRoles={['ADMIN', 'CUSTOMER_SUPPORT']}><PaymentCollectionPage /></RequireRole> },
              { path: 'payments/captures', element: <RequireRole allowedRoles={['ADMIN']}><PaymentCapturePage /></RequireRole> },
              { path: 'payments/refunds', element: <RequireRole allowedRoles={['ADMIN', 'CUSTOMER_SUPPORT']}><PaymentRefundPage /></RequireRole> },
              { path: 'payments/blockchain-transactions', element: <RequireRole allowedRoles={['ADMIN']}><BlockchainTxMonitorPage /></RequireRole> },
            ],
          },
          // Settings Form Shell Layout Group
          {
            path: 'settings',
            element: <RequireRole allowedRoles={['ADMIN']}><SettingsFormShellLayout /></RequireRole>,
            children: [
              { path: 'store', element: <StoreSettingsPage /> },
              { path: 'regions', element: <RegionSettingsPage /> },
              { path: 'sales-channels', element: <SalesChannelPage /> },
              { path: 'api-keys', element: <ApiKeyManagementPage /> },
            ],
          },
        ],
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);
```

> **Transition**

This declarative route map bridges UI rendering logic with the asynchronous state management and network integration layers.

## 5. State Management & Data Layer Architecture

### Context & Strategic Importance

To guarantee data consistency across high-throughput commerce operations, admin-webapp enforces a strict separation between asynchronous server cache (API read models) and client UI state. Mixing client layout controls with cached backend resources causes unnecessary network traffic, race conditions, and UI staleness.

### Server State Management Strategy (React Query)

Server data interactions rely on TanStack Query using standardized Query Key factories to establish deterministic cache keys:

```ts
// Query Key Factory Taxonomy
export const catalogKeys = {
  all: ['catalog'] as const,
  products: () => [...catalogKeys.all, 'products'] as const,
  productList: (filters: Record<string, unknown>) => [...catalogKeys.products(), 'list', filters] as const,
  productDetail: (id: string) => [...catalogKeys.products(), 'detail', id] as const,
};

export const omsKeys = {
  all: ['oms'] as const,
  orders: () => [...omsKeys.all, 'orders'] as const,
  orderList: (filters: Record<string, unknown>) => [...omsKeys.orders(), 'list', filters] as const,
  orderDetail: (id: string) => [...omsKeys.orders(), 'detail', id] as const,
  orderChanges: (id: string) => [...omsKeys.orderDetail(id), 'changes'] as const,
};
```

* Cache Policies:
  * Operational Workflows (Orders, Stock Balance): Configured with staleTime: 10_000 (10s) and active background polling to reflect fast-changing transactional data.
  * Static Configurations (Store Settings, Tax Regions): Configured with staleTime: 1_800_000 (30m) to minimize redundant gateway calls.
* Mutation & Multi-Cache Invalidation Pattern: When an operator adjusts physical stock balances on a product variant, the mutation must invalidate both the local catalog view cache and any dependent order details:

```ts
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { catalogKeys } from '../queries/catalogKeys';
import { omsKeys } from '@/features/oms/queries/omsKeys';
import { updateStockLevelApi } from '../api/inventoryApi';

export const useAdjustStockMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateStockLevelApi,
    onSuccess: (data, variables) => {
      // Invalidate Catalog Stock Caches
      queryClient.invalidateQueries({ queryKey: catalogKeys.products() });
      // Invalidate dependent OMS Order Cache if associated with an active order review
      if (variables.associatedOrderId) {
        queryClient.invalidateQueries({ queryKey: omsKeys.orderDetail(variables.associatedOrderId) });
      }
    },
  });
};
```

### Local UI State Strategy (Context / Zustand)

Client UI state is managed via lightweight Zustand stores completely isolated from React Query caches:

* Active Operational Context: Stores selected sales_channel_id filters, display currency toggles, active language locales, and navigation drawer states.
* Dynamic Grid & View Configurations (view_configuration & layout_configuration): Fetched from the backend system module on initialization and hydrated into a local Zustand store. When operators customize data table column visibility, density settings, or default filter presets, the client immediately applies the updated layout config to local data tables and asynchronously persists the changes back to POST /system/layouts.

### Standardized API Request/Response Lifecycle

```text
 Client HTTP Pipeline                   Backend Gateway Layer             Response Parsing Interceptor
 ┌──────────────────────────────┐       ┌────────────────────────┐       ┌──────────────────────────────┐
 │ Axios HTTP Client            │       │ API Gateway Boundary   │       │ ApiResponseEnvelope<T>       │
 │ - Bearer JWT Injection       ├──────►│ - Validates JWT/Key    ├──────►│ - Extracts payload data      │
 │ - X-Publishable-Key (Channel)│       │ - Applies RBAC Rules   │       │ - Extracts meta pagination   │
 │ - X-Secret-Key (System Ops)  │       │ - Route to Java Domain │       │ - Extracts errors array      │
 └──────────────────────────────┘       └────────────────────────┘       └──────────────┬───────────────┘
                                                                                        │
                                                                                        ▼
                                                                         ┌──────────────────────────────┐
                                                                         │ Global Exception Router      │
                                                                         │ 401 -> Redirect to /login    │
                                                                         │ 403 -> Access Denied Alert   │
                                                                         │ 422 -> Form Error Ingestion  │
                                                                         │ 500 -> Critical Toast Dialog │
                                                                         └──────────────────────────────┘
```

The gateway response wrapper maps directly to TypeScript interfaces matching backend response DTOs (com.mnd.store.common.api):

```ts
export interface ApiMetaPagination {
  total: number;
  page: number;
  limit: number;
  cursor?: string;
}

export interface ApiErrorPayload {
  code: string;
  message: string;
}

export interface ApiResponseEnvelope<T> {
  data: T;
  meta?: ApiMetaPagination;
  errors?: ApiErrorPayload[];
}
```

Axios Interceptor Implementation:

```ts
import axios, { AxiosError } from 'axios';
import { ApiResponseEnvelope } from '@/common/types/api-response.type';
import { useToast } from '@/common/hooks/use-toast';

export const httpClient = axios.create({
  baseURL: import.meta.env.VITE_API_GATEWAY_URL,
  headers: { 'Content-Type': 'application/json' },
});

httpClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiResponseEnvelope<unknown>>) => {
    const status = error.response?.status;
    const errorPayload = error.response?.data?.errors;
    const { toast } = useToast();

    switch (status) {
      case 401:
        window.location.href = '/login?expired=true';
        break;
      case 403:
        toast({ title: 'Access Denied', description: 'Insufficient RBAC privileges.', variant: 'destructive' });
        break;
      case 422:
        // Validation errors returned for form consumption
        break;
      case 500:
      default:
        toast({
          title: 'System Exception',
          description: errorPayload?.[0]?.message || 'A critical domain error occurred.',
          variant: 'destructive',
        });
        break;
    }
    return Promise.reject(error);
  }
);
```

5. Transition

Standardizing state layers and request interceptors ensures seamless data integration across all UI layout templates and feature components.

## 6. Layout Templates & Feature Component Specifications

### Context & Strategic Importance

Consistent structural layout templates reduce user cognitive overhead, enforce web accessibility compliance (WCAG 2.1 AA), and optimize workflow efficiency for store managers processing dense data grids and complex order modifications.

### Layout Template Specifications

```text
 ┌──────────────────────────────────────────────────────────────────────────────────────────────────────┐
 │ ROOT SHELL LAYOUT: Sales Channel Selector | Currency Display | User Profile | Global Notifications  │
 ├──────────────────────────┬───────────────────────────────────────────────────────────────────────────┤
 │ OPERATIONAL DASHBOARD    │ Page Header: Title, Dynamic Breadcrumbs & Primary CTA Buttons             │
 │ SIDEBAR NAVIGATION       ├───────────────────────────────────────────────────────────────────────────┤
 │                          │ Filter Bar: Search Input, Custom View Presets, Data Export Controls       │
 │ - Products & Catalog     ├───────────────────────────────────────────────────────────────────────────┤
 │ - Stock & Inventory      │ Dense Data Table Grid / Main Content Surface                              │
 │ - Orders & Claims        │                                                                           │
 │ - Payment Settlements    │                                                                           │
 │ - System Workflows       │                                                                           │
 └──────────────────────────┴───────────────────────────────────────────────────────────────────────────┘
```

* Root Shell Layout: Encloses all authenticated routes. Hosts top workspace switching, active sales channel context selectors (sales_channel_id), global toast alerts, and user identity profile menus.
* Operational Dashboard Layout: Multi-column grid containing a collapsable side-navigation menu, dynamic breadcrumb trails, filter toolbars, dense data tables with pagination controls, and slide-over side-drawers for entity inspection.
* Settings & Form Shell Layout: Optimized for complex store configuration. Features sticky action headers (Save/Cancel controls), anchor links for quick scrolling between form sections, and grouped section cards.

### Deep Dive Feature Component Specifications

#### A. Store Onboarding & Configuration

* UI Composition: Multi-section tabbed form rendering store locale preferences, active currency management tables (store_currency), a read-only list of regions (region; tax-rate writes deferred, user decision 2026-12-04 Q7), and sales channel stock location linkers (sales_channel_stock_location).
* Interactive Controls: Toggle switches for multi-currency activation, binding selectors linking publishable API keys to specific sales channels.
* Entities Mapped: store, store_currency, store_locale, region, tax_region, tax_rate, sales_channel, publishable_api_key_sales_channel.

#### B. Product Catalog & Variant Management

* UI Composition: Category tree selector, option set generator, multi-variant matrix builder, media gallery manager, and price set override assignment tables.
* Interactive Controls: Matrix generator creating product option combinations (product_option_value to product_variant), drag-and-drop category hierarchy builders, tag assignment auto-completes, and price set selectors.
* Entities Mapped: product, product_category, product_variant, product_option, product_option_value, price_set, image.

#### C. Inventory & Multi-Location Stock Control

* UI Composition: Stock location selector, variant stock level balance tables (inventory_level), physical stock allocation drawers, and threshold alert indicators.
* Interactive Controls: Manual stock adjustment forms with reason codes, low-stock threshold setters, location enablement toggles, and reservation item inspector panels (reservation_item).
* Entities Mapped: inventory_item, inventory_level, stock_location, stock_location_address, reservation_item.

#### D. Order Management & Versioned Order Changes

* UI Composition: Immutable order summary card, versioned line-item adjustment list, interactive timeline rendering order_change and order_change_action steps, return item processor, and claim trigger drawer.
* Interactive Controls: Action bar for initiating line-item additions/removals (order_change), return processing forms with dropdown return reasons (return_reason), claim filing selectors (order_claim), and credit line issuers (order_credit_line).
* Entities Mapped: order, order_summary, order_item, order_change, order_change_action, return, return_item, return_reason, order_claim, order_credit_line.

#### E. Shipping & Fulfillment Processing

* UI Composition: Fulfillment queue grid, packing slip generator, carrier shipping provider assignment drawers, and tracking label display overlays.
* Interactive Controls: Location fulfillment provider assigner (location_fulfillment_provider), parcel weight/dimension calculators, fulfillment label generation triggers (fulfillment_label), and shipping option rule editors.
* Entities Mapped: fulfillment, fulfillment_item, fulfillment_label, shipping_option, shipping_profile, stock_location.

#### F. Financial Operations & Payment Settlement

* UI Composition: Real-time payment session monitor, capture allocation grid, refund processing forms with dropdown refund reasons (refund_reason), and specialized on-chain blockchain deposit transaction logs.
* Interactive Controls: Manual payment capture triggers, partial/full refund tools, and on-chain transaction drawers rendering deposit address derivations (blockchain_deposit_address), block depth (block_height), network confirmation counters vs required thresholds (min_confirmations), transaction hashes, and status states (PENDING, UNCONFIRMED, CONFIRMED, FAILED, PARTIAL).
* Entities Mapped: payment, payment_collection, payment_session, capture, refund, refund_reason, blockchain_deposit_address, blockchain_transaction.

> **Transition**

These UI component specs map directly to backend API specifications and persistence schemas, forming complete end-to-end integration contracts.

## 7. Proposed Backend API Mapping & End-to-End Integration Matrix

The rows below are proposed integrations, not a complete or verified API contract. Use `.rules/specs/data-and-api.md` for the distinction between documented endpoint designs and current controller implementations.

### Context & Strategic Importance

To guarantee transactional integrity across the modular monolith, every client-side page action must explicitly map to its corresponding React Query hook, REST endpoint, backend domain module, and primary persistence entities.

### Comprehensive End-to-End Integration Matrix Table

| UI Feature Domain | Page Component / UI Action | Client Hook / Event | HTTP Method & Gateway Route | Backend Domain Module | Primary Persistence Entities |
| --- | --- | --- | --- | --- | --- |
| IAM | LoginPage / Authenticate User | useLoginMutation() | POST /auth/login | iam | auth_identity, user |
| IAM | MfaChallengePage / Verify MFA Passcode | useMfaVerifyMutation() | POST /auth/mfa | iam | auth_mfa_factor |
| IAM | ApiKeyManagementPage / Fetch Key List | useApiKeysQuery() | GET /keys | iam | api_key |
| Customer | CustomerListPage / Fetch Customers Grid | useCustomersQuery() | GET /customers | customer | customer, customer_group |
| Customer | CustomerDetailPage / Get Customer Profile | useCustomerDetailQuery() | GET /customers/{id} | customer | customer, customer_address |
| Customer | CustomerGroupPage / Create Group | useCreateGroupMutation() | POST /customer-groups | customer | customer_group |
| Catalog | ProductListPage / Fetch Catalog List | useProductsQuery() | GET /products | catalog | product, product_category |
| Catalog | ProductCreatePage / Submit Product Form | useCreateProductMutation() | POST /products | catalog | product, product_variant, price_set |
| Catalog | ProductDetailPage / Update Variant | useUpdateProductMutation() | PATCH /products/{id} | catalog | product, product_variant |
| Inventory | StockLevelListPage / Fetch Inventory Grid | useInventoryQuery() | GET /inventory | catalog | inventory_item, inventory_level |
| Inventory | StockLocationPage / Get Stock Locations | useStockLocationsQuery() | GET /inventory/locations | catalog | stock_location |
| Pricing | PriceListPage / Fetch Price Sets | usePricesQuery() | GET /prices | pricing | price_set, price_list |
| Pricing | PromotionListPage / Create Promotion | useCreatePromotionMutation() | POST /promotions | pricing | promotion, promotion_rule |
| OMS | OrderListPage / Fetch Orders Grid | useOrdersQuery() | GET /orders | oms | order, order_summary |
| OMS | OrderDetailPage / Get Order Details | useOrderDetailQuery() | GET /orders/{id} | oms | order, order_item |
| OMS | OrderChangeHistoryPage / Fetch Changes | useOrderChangesQuery() | GET /orders/{id}/changes | oms | order_change, order_change_action |
| OMS | OrderReturnPage / Submit Return Request | useCreateReturnMutation() | POST /orders/{id}/returns | oms | return, return_item, order_change |
| OMS | OrderClaimPage / Submit Order Claim | useCreateClaimMutation() | POST /orders/{id}/claims | oms | order_claim, order_claim_item |
| Fulfillment | FulfillmentListPage / Generate Fulfillment | useCreateFulfillmentMutation() | POST /fulfillments | oms | fulfillment, fulfillment_label |
| Payment | PaymentCollectionPage / Get Sessions | usePaymentSessionsQuery() | GET /payment-sessions | payment | payment_collection, payment_session |
| Payment | PaymentCapturePage / Capture Funds | useCaptureMutation() | POST /payments/capture | payment | capture, payment |
| Payment | PaymentRefundPage / Submit Refund | useRefundMutation() | POST /payments/refund | payment | refund, refund_reason |
| Payment | BlockchainTxMonitorPage / View Chain Txs | useBlockchainTxQuery() | GET /blockchain-transactions | payment | blockchain_transaction, blockchain_deposit_address |
| StoreConfig | StoreSettingsPage / Get Store Config | useStoreConfigQuery() | GET /store | storeconfig | store, store_currency |
| StoreConfig | RegionSettingsPage / Get Tax Regions | useRegionsQuery() | GET /regions | storeconfig | region, tax_region |
| StoreConfig | SalesChannelPage / Fetch Channels | useSalesChannelsQuery() | GET /sales-channels | storeconfig | sales_channel |
| System | SearchIndexStatusPage / Fetch Sync Status | useSearchStatusQuery() | GET /search | system | search_index, search_postgres_index |
| System | WorkflowMonitoringPage / View Workflows | useWorkflowsQuery() | GET /workflows | system | workflow_execution |
| System | NotificationCenterPage / Fetch Alerts | useNotificationsQuery() | GET /notifications | system | notification, notification_provider |

### Data Integrity & Failure Resolution Guidelines

#### A. Blockchain Underpayment & Delta Top-Up Resolution

* Operational Context: Incoming cryptocurrency deposits to assigned blockchain_deposit_address instances may fall short of required quote amounts due to fluctuating network transfer fees or unexpected exchange rate movements.
* Client Handling Workflow: When a blockchain_transaction record is received with a status of PARTIAL (or UNCONFIRMED with insufficient funds), the payment interface flags the deposit deficit delta. Operators can select between two resolution triggers:
  1. Delta Top-Up Request: Generates a top-up payment prompt maintaining the existing blockchain_deposit_address until the expiration timestamp (expires_at).
  2. Order Downscaling: Triggers an OMS order_change and order_change_action sequence to downscale line-item quantities to match confirmed funds. This updates order_summary without mutating historical records, avoiding order cancellation and preserving full auditability. UI status transitions from UNCONFIRMED to CONFIRMED only after the transaction achieves the required min_confirmations block height threshold.

#### B. Stock Reservation Expiration

* Operational Context: During manual order creation or customer support order editing, inventory reservations (reservation_item) held in catalog may expire before final payment submission.
* Client Handling Workflow: If the catalog service returns a stock reservation timeout (422 Unprocessable Entity), the client interceptor catches the exception. React Query invalidates the catalog query cache (catalogKeys.products()), flags expired line-item rows in red, and prompts the operator to re-reserve stock or adjust line-item allocations to alternate stock locations (stock_location).

#### C. Distributed Saga & Workflow Failure Recovery

* Operational Context: Asynchronous multi-module orchestrations (such as payment-to-fulfillment sagas) may pause or fail mid-execution due to external provider downtime.
* Client Handling Workflow: The WorkflowMonitoringPage renders persistent execution states tracked in the backend workflow_execution table (system module). When a saga enters a FAILED state, the UI displays diagnostic error payload codes, highlights the failed step (e.g., payment captured, but fulfillment label generation failed), and provides administrative retry buttons. These controls post to backend recovery endpoints to safely resume execution from the last confirmed checkpoint.

### Concluding Summary

This comprehensive React Architecture and Page Routing Specification establishes a production-grade, highly resilient blueprint for the admin-webapp control plane. By mirroring backend domain boundaries (com.mnd.store.modules.*), enforcing strict feature-first public API rules, implementing role-based route guards, decoupling server cache from local layout state, and mapping explicit end-to-end REST contracts, this specification guarantees long-term maintainability, operational efficiency, and fault tolerance across all commerce workflows.
