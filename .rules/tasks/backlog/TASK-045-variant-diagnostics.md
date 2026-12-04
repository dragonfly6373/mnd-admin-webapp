# TASK-045: Why can this variant not be sold? (variant diagnostics)

- **Status:** Proposed (autopilot, run 23, 2026-12-04). Backlog; unblocked, read-only, no product decision needed.
- **Priority:** P3
- **Depends on:** TASK-007 (completed), TASK-009 (regions and sales channels).
- **Source:** store E04-T11 (`/mnd-store-api/.rules/tasks/completed/E04-T11-variant-diagnostics.md`), `CatalogStaffController#variantDiagnostics`, `VariantDiagnostics`.

## Contract
`GET /stores/{storeId}/products/{productId}/variants/{variantId}/diagnostics?channelId=&regionId=` (`catalog.read`): runs every sellability check to the end. `{ productId, variantId, channelId, regionId, sellable, checks: [{ code, status: OK|FAILED|UNAVAILABLE, reason }], stock: [{ locationId, inventoryManaged, backorderAllowed, availableQuantity }], price: { currencyCode, amount } | null }`. `channelId` and `regionId` are optional: without them the checks, stock and price that need them are absent. `reason` is a fixed code, never a submitted value; the answer holds no personal data.

## Scope
1. A "Check sellability" drawer on the variant row of the product page: pick a sales channel and a region (from `@features/storeconfig`), then show the checks as a list with a non-colour-only status, the stock per location (names from the stock-location read) and the price.
2. A fixed wording per check `code` and `reason`; an unknown code falls back to the raw code (list the known codes from the backend when implementing).
3. `UNAVAILABLE` is shown as "could not be checked", never as failed.
4. Read only; the request is sent on the person's action, not on page load.

## Verification
Unit tests for the wording and API, app test (checks, partial answer without channel or region, 403 and 404), stubbed Playwright spec (desktop and phone, drawer inside the viewport). Live: host-only.
