# TASK-045: Why can this variant not be sold? (variant diagnostics)

- **Status:** Completed (autopilot run 25, 2026-12-04; proposed run 23, approved under autopilot). Host e2e pending.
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

## Built (run 25)
- `catalog`: `fetchVariantDiagnostics` (api), `useVariantDiagnostics` (disabled until a request exists; `staleTime: 0`, no focus refetch, no retry), `utils/diagnostics-copy.js` (wording for the nine check codes and the fourteen reasons read from `VariantDiagnosticsService`; unknown codes and reasons fall back to the raw text), `components/VariantDiagnosticsDrawer.jsx`, a "Check sellability" item on every variant row menu (read only: shown to everyone who sees the product page). `useRegions` is now exported from `@features/storeconfig`.
- The drawer picks a sales channel and a region (each optional: "No channel", "No region"), sends only on the button (a second press with the same choice asks again), and shows a headline (Sellable / Not sellable with counts), the checks as a table with a status badge in words (Passed / Failed / Could not be checked, never colour alone), the stock per location (names with `inventory.read`, else IDs) and the region price. A note says which checks were not run when a channel or region was not chosen. 403 and 404 have their own wording.

## ASSUMPTION (needs user confirmation)
- The action is available to every viewer of the product page, not only `catalog.read` holders as a separate check; the backend answers 403 and the drawer explains. `VariantsCard.jsx`.
- Check wording is ours, mapped from the store's fixed codes; the store sends no text. `diagnostics-copy.js`.

## Verified (run 25)
- vitest: `App.variant-diagnostics` (new, 4), `utils/diagnostics-copy` (3), `src/features/catalog`, `App.catalog`, `App.variant-prices`, `App.variant-items`, `App.product-owner`, `App.store-kind`, `tests/architecture`: 75 pass; `npm run lint` clean; `npm run build` passes. `e2e/variant-diagnostics.spec.js --list`: 2 cases (desktop + mobile); Playwright run host-only. Live: SKIPPED: host-only (live suite). Full suite: not run (scoped per testing plan).

## Run 26 evidence
- Included in the run 25 host gate at `97fe108` (Playwright 186/186, vitest 1059/1060; the failure was the `App.pricing` kindPending race, fixed in `f101396`).
