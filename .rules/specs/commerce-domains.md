# Commerce Domains

The workflows below are proposed by `CONTEXT.md`; endpoint paths, entities, role access, and UI details require confirmation against backend/API and product sources before implementation.

## Catalog and inventory

- Catalog: product list/detail/create, categories, collections, variants/options, images, tags, and price-set assignments.
- Inventory: stock levels by location, location management, adjustment reason/threshold, reservations, and reservation-expiry recovery.
- Source routes include `/catalog/products`, `/catalog/categories`, `/catalog/collections`, `/inventory/stock-levels`, and `/inventory/locations`.
- Confirm whether inventory is part of `catalog` or a separate feature and reconcile its role matrix.

## Pricing and promotions

- Price lists/sets, promotion rules, campaigns, and campaign budgets.
- Source routes include `/pricing/price-lists`, `/pricing/promotions`, and `/pricing/campaigns`.
- Confirm supported create/update operations, currencies, channel scoping, budget rules, and role permissions.

## Store configuration

- Store defaults, currencies/locales, regions/tax rates, sales channels, and stock-location/channel associations.
- Source routes include `/settings/store`, `/settings/regions`, `/settings/sales-channels`, and `/settings/api-keys`.
- Treat API-key management as IAM/security-owned even if surfaced in settings navigation.
- **Built (TASK-009, backend E03-T10/E03-T08/E03-T11):**
  - `/settings/store`: members read the current store's settings. Holders of `store.settings.manage` add currencies and locales, set the default currency, region, sales channel and stock location, and set or clear the reservation expiry. Each save is one `PATCH` with one `STORE_SETTINGS_CHANGE` step-up. There is no removal, no clearing of defaults, and no store-name change on the backend.
  - `/settings/sales-channels`: the shared channels. Holders of `store.sales_channels.manage` (owner) or `platform.sales_channels.manage` create and edit them (name, description, enabled, stock-location links), one step-up per save. The backend refuses (`409`) to disable a store's default channel or unlink its default location.
  - `/settings/regions`: read-only (`GET /regions`); no staff region or tax writes exist.
  - `/settings/api-keys`: unavailable. Publishable keys are planned (backend E02-T19); secret keys never reach the browser (ADR-038 D8).

## Customer management

- Customer list/detail/address information and customer groups.
- Source routes include `/customers`, `/customers/:id`, and `/customers/groups`.
- Confirm permitted support-agent operations and handling of personally identifiable information.

## Acceptance criteria

- Each implemented workflow has a verified route, role/action matrix, API contract, and loading/error/empty state.
- Mutations have explicit validation and cache invalidation behavior.
- Inventory reservation expiry and alternate-location recovery match backend semantics.

## Source mapping

`CONTEXT.md` sections 1, 3–4, 6, and 7.
