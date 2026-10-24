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
