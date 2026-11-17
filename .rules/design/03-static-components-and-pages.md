# Design Plan 3: Shared Components and Static Pages

- **Status:** Complete (2026-11-17). All five batches are delivered and reviewed.
- **Depends on:** [Global SCSS Foundation](./01-global-styling.md), [Static Home Page](./02-static-home-page.md)
- **Output location:** `.rules/design/output/components/` and `.rules/design/output/pages/`

## Outcome

Cover every screen in the proposed route table with static HTML and reuse the same shell, component classes, and compiled stylesheet. These are visual designs, not API clients or an authorization implementation.

## Component reference page

Build `components/page.html` as one navigable showcase with section anchors:

| Family | Examples and states |
| --- | --- |
| Foundations | Token palette, type hierarchy, spacing, focus, contrast examples |
| Shell/navigation | Operational, settings, and auth layout specimens; sidebar, breadcrumbs, header, tabs, profile/context presentation |
| Actions | Primary/secondary/destructive buttons, links, disabled/pending presentation, grouped actions |
| Forms | Labeled input, textarea, select, checkbox, radio, switch presentation, help text, required and invalid states |
| Data display | Metric cards, key/value details, avatar, status badge, money/quantity text, timeline |
| Tables | Caption, headings, row links, selection, filter/search toolbar, pagination, overflow |
| Feedback | Loading, empty, validation error, service error, access denied, warning, and success examples |
| Inspection | Drawer, dialog, confirmation, and notification visual specimens |
| Domain patterns | Category tree, variant matrix, media placeholder, stock balance, order summary, return items, payment history |

Document the shared class names beside each example. Include default and relevant focus/disabled/error states. Keep static drawer/dialog examples in normal document flow with an explicit specimen label; do not add modal semantics or claim focus trapping until actual interactions are implemented.

Static HTML may repeat semantic shell markup between documents; this phase reuses CSS and documented patterns, not React components. Do not introduce a template engine solely to remove markup duplication. React extraction belongs to the existing implementation track.

## Stylesheet and linking contract

- `components/page.html` uses `../assets/css/styles.css`.
- Every domain document below uses `../../assets/css/styles.css`.
- Every domain document links home using `../../index.html` and the showcase using `../../components/page.html`.
- All paths in the inventory are relative to `.rules/design/output`. Use actual `.html` links, never dynamic `:id` routes or backend URLs.
- Detail pages use synthetic fixed records. Links from list rows point to the appropriate static detail document.
- Every page uses shared classes from `scss/styles.scss` and `scss/layout.scss`, with tokens from `scss/variables.scss`. Add justified reusable variants centrally instead of local styles.

## Page inventory

This inventory covers all 37 proposed routes in `CONTEXT.md` section 4. Route paths describe intended application screens only; they do not confirm backend support or permissions.

| Proposed application route | Planned static document | Main component patterns |
| --- | --- | --- |
| `/` | `index.html` | Dashboard metrics, recent orders, activity, attention cards |
| `/login` | `pages/identity/login.html` | Auth shell, OIDC sign-in explanation and disabled sample action |
| `/login/mfa` | `pages/identity/mfa.html` | MFA challenge/error specimen; pending backend contract |
| `/accept-invite` | `pages/identity/accept-invite.html` | Invitation details, verified-identity prerequisite, acceptance states |
| `/unauthorized` | `pages/identity/unauthorized.html` | Access-denied panel and safe navigation |
| `/system/workflows` | `pages/system/workflows.html` | Status table, execution timeline, failed-step inspection |
| `/system/search-indexes` | `pages/system/search-indexes.html` | Index status grid, sync feedback |
| `/system/notifications` | `pages/system/notifications.html` | Notification list and empty state |
| `/settings/store` | `pages/settings/store.html` | Settings shell, store/locale/currency section cards |
| `/settings/regions` | `pages/settings/regions.html` | Region/tax table and form specimens |
| `/settings/sales-channels` | `pages/settings/sales-channels.html` | Channel list, location bindings |
| `/settings/api-keys` | `pages/settings/api-keys.html` | Redacted key list and capability-boundary notice |
| `/catalog/products` | `pages/catalog/products.html` | Search/filter toolbar, product table |
| `/catalog/products/new` | `pages/catalog/product-new.html` | Product form, variant matrix, media placeholders |
| `/catalog/products/:id` | `pages/catalog/product-detail.html` | Product summary, variants, pricing sections |
| `/catalog/categories` | `pages/catalog/categories.html` | Category hierarchy and edit specimen |
| `/catalog/collections` | `pages/catalog/collections.html` | Collection list and details |
| `/inventory/stock-levels` | `pages/inventory/stock-levels.html` | Location filter, stock balances, adjustment specimen |
| `/inventory/locations` | `pages/inventory/locations.html` | Location list, address/detail cards |
| `/pricing/price-lists` | `pages/pricing/price-lists.html` | Currency/pricing table, effective dates |
| `/pricing/promotions` | `pages/pricing/promotions.html` | Promotion list, rule form specimen |
| `/pricing/campaigns` | `pages/pricing/campaigns.html` | Campaign cards, budgets, status badges |
| `/customers` | `pages/customers/customers.html` | Customer table, search and segmentation presentation |
| `/customers/:id` | `pages/customers/customer-detail.html` | Profile, addresses, groups, order links |
| `/customers/groups` | `pages/customers/groups.html` | Group list and membership specimen |
| `/orders` | `pages/orders/orders.html` | Operational table, status/date filters |
| `/orders/:id` | `pages/orders/order-detail.html` | Order summary, line items, fulfillment/payment sections |
| `/orders/:id/changes` | `pages/orders/order-changes.html` | Versioned change timeline and summary |
| `/orders/:id/returns` | `pages/orders/order-returns.html` | Return-item table, reasons, totals |
| `/orders/:id/claims` | `pages/orders/order-claims.html` | Claim items, reason fields, evidence placeholders |
| `/fulfillments` | `pages/fulfillments/fulfillments.html` | Queue, pick/pack details, label specimen |
| `/fulfillments/shipping-profiles` | `pages/fulfillments/shipping-profiles.html` | Profiles, shipping rule specimens |
| `/fulfillments/providers` | `pages/fulfillments/providers.html` | Provider/location assignments |
| `/payments/collections` | `pages/payments/collections.html` | Collection/session list and payment history |
| `/payments/captures` | `pages/payments/captures.html` | Capture allocations and disabled confirmation |
| `/payments/refunds` | `pages/payments/refunds.html` | Refund amounts/reasons and disabled confirmation |
| `/payments/blockchain-transactions` | `pages/payments/blockchain-transactions.html` | Candidate-design notice, transaction statuses and confirmation counters |

The source route table contains 37 routes: 1 dashboard, 4 identity, 3 system, 4 settings, 5 catalog, 2 inventory, 3 pricing, 3 customer, 5 order, 3 fulfillment, and 4 payment pages. Use this count as the acceptance inventory; the component showcase is one additional document.

## Delivery batches

1. Component showcase plus operational/settings/auth shell specimens.
2. Identity and settings pages.
3. Catalog, inventory, pricing, and customer pages.
4. Order, fulfillment, payment, and system pages.
5. Cross-page consistency, navigation, and accessibility review.

Within each batch, build list pages before detail/forms, reuse existing classes, and update home/sidebar links only when their destination documents exist. Keep a delivery checklist in this plan when implementation begins.

## Contract and safety limits

- Use synthetic sample names, totals, statuses, and identifiers; never real customer information, tokens, or keys.
- OIDC login is a visual handoff, not a local password grant. MFA, refresh, role restrictions, and financial workflows remain subject to the recorded backend/product decisions.
- API-key management currently requires server-side secret capability; the prototype must not request, store, or send secret credentials.
- Blockchain entities remain candidate backend design. Label these screens accordingly and do not imply implemented settlement or recovery.
- Do not simulate successful mutations or persist changes. Show unavailable behavior clearly, rather than creating controls that appear to save but silently do nothing.

## Acceptance criteria

- All 37 route-level documents in the inventory and `components/page.html` exist after implementation; every screen is reachable from home or its corresponding list/navigation page.
- Every document uses the same compiled stylesheet with no inline or page-local styling.
- Auth, operational, and settings pages have consistent shell markup and component class usage.
- Reference sections cover loading, empty, error, access-denied, disabled, and relevant validation states without requiring a live backend.
- All local links and assets resolve, and browser checks find no missing stylesheet or unexpected API requests.
- Representative auth, list, detail, settings, order, and payment screens pass 360/768/1440-pixel, keyboard, reduced-motion, and 200%-zoom checks.
- Root React entry/source remain intact. Product decisions and unavailable interactions are labeled rather than assumed.

## Verification

Compile the shared stylesheet once, serve the static directory locally, check the delivered files against this inventory, and validate relative links/assets. Inspect representative pages in a browser and recheck the dashboard/showcase for regressions after shared CSS updates. Run HTML validation using available tooling; record any unavailable validation rather than claiming it passed.

## Delivery checklist (2026-11-17)

- [x] **Batch 1:** `components/page.html` rebuilt with all nine families. New shared classes: `tabs`, `key-value`, `tree`, `media-grid`, `media-placeholder`, `drawer`, `specimen`, `swatch`.
- [x] **Batch 2:** identity (login, mfa, accept-invite, unauthorized, plus `device.html` for the ADR-029 new-device check) and settings (store, regions, sales channels, API keys).
- [x] **Batch 3:** catalog (5), inventory (2), pricing (3), customers (3).
- [x] **Batch 4:** orders (5), fulfillment (3), payments (4), system (3).
- [x] **Batch 5:** cross-page review of all 39 documents (see the record below).

Navigation entries and the Menu summary carry Material Design Icons, and the component reference has an icon gallery generated from `icons.scss` (ADR-001).

Every domain page carries a **backend status** note: it says whether a staff API exists and which ADMIN-REQ tracks it. The theme changed after batch 4 (see [Plan 4](./04-storefront-theme.md)); all pages share the stylesheet, so no page markup changed.

Static checks run after every batch: one `h1`, no inline styles or scripts, unique ids, a single stylesheet link, and every local link and fragment resolving. All 39 documents pass.

## Batch 5 review record (2026-11-17)

Every check covers **all 39 documents**: 37 routes, `pages/identity/device.html`, and the component reference.

- **HTML validation:** `html-validate` 11.18.0, run from a scratch directory, so it is not a project dependency.
  - Config: `html-validate:recommended`, with `doctype-style` off and `void-style` set to self-closing (the house style).
  - Result: **0 errors**, after these fixes:
    - 31 `div role="region"` table wrappers became named `<section>` elements (the React `DataTable` changed the same way);
    - 18 inputs gained an explicit `type`;
    - one deliberate suppression with its reason: the listbox popup of the combobox specimen (a filtering combobox cannot be a `<select>`).
- **Static checks** (generator `check.py`): one `h1`, no inline styles or scripts, unique ids, one stylesheet link, and every link and fragment resolving. No problems.
- **axe-core 4.14.0 in headless Chrome:** WCAG 2.1 A/AA **including colour contrast**. Results:
  - **No contrast failures**, and no other violations, except one known false positive: `scrollable-region-focusable` on the wide-screen sidebar of the 33 pages with a long navigation.
  - **Why it is a false positive:** the navigation sits in a `<details>` shown open through `::details-content`. Real Chrome reaches every link with Tab (skip link → Dashboard → Workflows → …), and all 30 links are in its accessibility tree, but axe's focusability check treats a closed `<details>` as hidden.
- **Structure:**
  - 30 operational, 4 settings and 5 auth documents classified correctly.
  - Operational and settings pages share the shell (sidebar `nav[aria-label=Main]` with 27 links, header, `main#main-content`), and the skip link is the first element and the first Tab stop.
  - Settings pages have their section nav; auth pages use `auth-layout` without the shell.
- **Keyboard and focus:** the first Tab stop on every page shows the 2 px focus ring.
- **Responsive and zoom:** no horizontal overflow at 360, 720 (≈200% zoom of 1440), 768 or 1440 px on any document. Order detail and store settings were also screenshotted at 768 px.
- **Reduced motion:** with `prefers-reduced-motion: reduce`, transitions compute to 0.01 ms.
- **Requests:** only local files (fonts included); no external requests and no 404s except the favicon probe.
- **Carried into the React app:** the same Chrome axe run on the app found `label-content-name-mismatch` (WCAG 2.5.3) on the shell's brand link (`aria-label` "MND Admin home" against the visible "MND Admin"). The `aria-label` was removed. The sign-in page, signed-in shell and `/__ui` are now axe-clean, contrast included.

**Not covered:** real assistive-technology testing (a screen reader on desktop and mobile) and Firefox/Safari rendering of `::details-content`; older browsers show the Menu disclosure on wide screens as well. Real browser zoom was approximated by viewport width.

