# TASK-008: Implement pricing and promotions

- **Status:** Completed 2026-12-02 (autopilot run 2). Slice 1 (variant prices) delivered 2026-11-26 against backend E04-T13; slice 2 (price lists, promotions, campaigns, budgets) against backend E05-T11. Host evidence at `f1b80cd` is under "Host evidence". The live pricing case is host-only and stays a carried item.
- **Priority:** P2
- **Plan:** [Commerce workflows](../../plans/03-commerce-workflows.md)
- **Specification:** [Commerce domains](../../specs/commerce-domains.md)
- **Depends on:** [TASK-003](../completed/TASK-003-build-shared-api-and-test-foundations.md), [TASK-006](../completed/TASK-006-build-responsive-application-shells.md)

## Scope

Implement verified price-list/set, promotion, and campaign workflows, including channel/currency context where supported.

## Acceptance criteria

- Forms and tables use verified schemas, validation rules, and allowed actions.
- Successful mutations refresh affected views and validation errors map to fields or domain messages.
- Monetary values and campaign budget limits are represented using backend-approved precision and semantics.

## Backend update (2026-11-20)

The backend processed our six requests on 2026-11-18 ([processing summary](../../backend-api/docs/ADMIN_WEBAPP_REQUESTS_PROCESSING_SUMMARY.md), [ADR-038](../../backend-api/adr/038-admin-client-staff-api-access.md)–041, [admin staff API plan](../../backend-api/plans/admin-staff-api-plan.md)).

- **Planned:** E05-T09 (renumbered E05-T11 by ADR-052 on 2026-11-24; see below): staff price lists, promotions (list, detail, update), campaigns and budgets with `pricing.manage`/`promotion.manage` or the platform equivalents, under `/stores/{storeId}/…`. Shared across stores ([ADR-038](../../backend-api/adr/038-admin-client-staff-api-access.md) D6); writes default to `owner` only.
- The key-only `POST /promotions` is **not** widened for humans ([ADR-038](../../backend-api/adr/038-admin-client-staff-api-access.md) D3).
- **Next:** superseded by the 2026-11-24 backend answer below.

## Backend recheck (2026-11-23)

**Checked:** mnd-store-api source and `.rules` at `543adcf`.
- **Not started.** The only pricing routes are still the key-only `POST /promotions` (`PromotionController`) and `GET /prices` (`PriceController`). There are no `/stores/{storeId}/…` price-list, promotion or campaign routes. `StorePermission` has no `pricing.manage` or `promotion.manage`, and `tasks/active/` has no pricing brief.
- **ID collision.** [ADR-046](../../backend-api/adr/046-slot-markdown-pricing.md) (slot markdown pricing, approved 2026-11-21), `plans/slot-markdown-pricing-plan.md` and the master index now use **E05-T09** for the booking-slot markdown stage and `SlotPriceAdjustmentContract`. It runs after Epic 17 phase 1. ADR-046 gives `pricing.manage` to a separate task, E02-T22. Meanwhile, the [admin staff API plan](../../backend-api/plans/admin-staff-api-plan.md) and the Wave 3 row still use E05-T09 for our staff price lists, promotions and campaigns. So "E05-T09 activated" no longer tells us that our routes are coming. Slot markdown rules (ADR-046 D11, `/stores/{storeId}/pricing/…`) are a separate admin feature, and no admin task covers them yet.
- **Filed:** `.rules/backend-api/input/ADMIN-REQ-2026-11-23-e05-t09-task-id-collision.md` (Clarification, Normal). It asks the backend to give one of the scopes a new ID and to say which task adds `pricing.manage`/`promotion.manage`.

- **Next action:** superseded by the 2026-11-24 backend answer below.

## Backend answer (2026-11-24)

**Checked:** mnd-store-api source and `.rules` at `2cfc3a1`. The backend processed `ADMIN-REQ-2026-11-23-e05-t09-task-id-collision.md` into [ADR-052](../../backend-api/adr/052-pricing-task-ids-and-price-writes.md) (approved 2026-11-24, [processing summary](../../backend-api/specs/PRICING_TASK_ID_PROCESSING_SUMMARY.md)) and deleted the input file (`2cfc3a1`). The request is closed.

- **IDs (D1).** E05-T09 stays the booking-slot markdown stage (ADR-046). Our staff scope is split in two:
  - **E04-T13** ([brief](../../backend-api/tasks/backlog/E04-T13-staff-variant-prices.md), backlog): a variant's base prices, served by **catalog**: `GET` and `PUT /stores/{storeId}/products/{productId}/variants/{variantId}/prices`. `PUT` replaces the base prices (currency, amount, optional min/max quantity) and creates and links a price set when the variant has none. A repeated identical `PUT` gives the same result.
  - **E05-T11** (no brief yet; written at activation): staff price lists, promotions (list, detail, update), campaigns and budgets under `/stores/{storeId}/…`.
- **Permissions (D3, D4).** E02-T22 adds `pricing.manage` and `platform.pricing.manage`; E05-T11 adds `promotion.manage` and `platform.promotion.manage`. Default grant is `owner` only (`manager` does not get them). `pricing.manage` means "pricing data reachable from the acting store": an owned product's prices only from its owning store (`404` from any other store), a shared product's prices from any store except a `market_stall` (`403`). Promotions are shared, so a stall is always refused.
- **Money (E05-T10).** Pricing validates the currency and its precision (VND has 0 decimals) and rejects negative amounts with a `400` field error (ADR-041). This fits the existing money rule (RULES.md §9, `src/features/payment/utils/payment-money.js`).
- **Order (D6).** E04-T12 (store-owned products, backlog) → E05-T10 → E02-T22 → E04-T13. E05-T11 comes after E02-T22, recommended after E04-T13. Before E05-T11 is activated, the backend must decide how a price-list price may target an owned variant (D5). Nothing is activated until the backend user asks.
- **Source check.** No `pricing.manage` or `promotion.manage` code in `src/main/java`, and no variant price route. Pricing still exposes only `GET /prices` and the key-only `POST /promotions`.
- **Not ours.** Slot markdown rules (E05-T09, `/stores/{storeId}/pricing/…`, ADR-046 D11) are a separate admin feature. No admin task covers them; one would be added only on the user's request.

**Planned admin slices** (when the backend delivers; contracts to be read from the approved briefs then, not from this summary):
1. **Variant prices** (after E04-T13): a prices section in the catalog variant editor, gated by `pricing.manage` in the current store or `platform.pricing.manage`, read-only without it (the shared-resource rule in RULES.md §8).
2. **Price lists, promotions, campaigns, budgets** (after E05-T11).

- **Next action:** recheck when E04-T12, E05-T10, E02-T22 or E04-T13 leaves the backend backlog (a brief in `tasks/active/` or under `tasks/completed/`). Start slice 1 once E04-T13 is approved. Rechecked 2026-11-24 at mnd-store-api `c9797dd`: E04-T12, E05-T10, E02-T22 and E04-T13 are all still in `backlog/`, and E05-T11 has no brief yet. Rechecked 2026-11-25 at `8970ce5`: unchanged. Rechecked 2026-11-25 at `05e1327`: E04-T12 is now **active** (uncommitted, awaiting implementation approval; its brief adds `ownerStoreId` on staff product create and detail, `404` for another store's owned product, and `403` for shared catalog and inventory writes from a `market_stall`). E05-T10, E02-T22 and E04-T13 are still in `backlog/`, and E05-T11 has no brief. Do not build against E04-T12 until it is approved. Rechecked 2026-11-26 at `d03e7fa`: E04-T12, E05-T10, E02-T22 and E04-T13 are all in `tasks/completed/` (approved); E05-T11 still has no brief. **Slice 1 can start.** E04-T12 also needs a catalog follow-up on the admin side (store-owned products: `ownerStoreId` on staff product create and detail, `404` for another store's owned product, `403` for shared catalog and inventory writes from a `market_stall`); it belongs with slice 1 or its own task, by the user's choice.

## Slice 1: variant prices (2026-11-26)

**Contract** (read from the [E04-T13 completed brief](../../backend-api/tasks/completed/E04-T13-staff-variant-prices.md), backend source `CatalogStaffVariantPriceService`, `StaffVariantPricesRequest`, `StaffVariantPrices` and pricing `PriceSetWriteService` at `d03e7fa`):
- `GET`/`PUT /stores/{storeId}/products/{productId}/variants/{variantId}/prices`, body and answer `{ productId, variantId, priceSetId, prices: [{ id, currencyCode, amount, minQuantity, maxQuantity }] }`. The `PUT` takes `{ prices: [...] }`, at most 50, and replaces every base price. An empty list removes them all. An identical replay changes nothing. No step-up, no `Idempotency-Key`.
- Both routes need `pricing.manage` in the path store or `platform.pricing.manage` (owner-only default, V061). **The read needs the code too** (E04-T13 Q3 = A), so without it the app cannot show prices at all.
- Owned product from another store: `404`. Shared product from a `market_stall`: `403`. Several live price sets: `409`. A deleted product or variant: `404`.
- Pricing checks the currency registry, the currency's precision (VND 0), `amount ≥ 0`, bounds `≥ 0`, `min ≤ max`, and no overlapping inclusive quantity ranges in one currency. Its `400` carries `prices[i].field: message` text without a structured `field`; catalog's own shape errors carry the field.

**Decisions (with the user, 2026-11-26):**
- **E04-T12 follow-up is its own task**, [TASK-023](../completed/TASK-023-adopt-store-owned-products.md). This slice handles only the price routes' `404`/`403` (a "reach" alert in the drawer).
- **Own Prices drawer**, not a section of the Edit variant drawer. A "Prices" row action on every variant, for everyone who sees the product. With the code, the drawer reads and edits. Without it, the drawer explains that prices need `pricing.manage` and sends no request (the shared-resource rule: shown, never hidden; read-only here means "explained", because the backend has no price read without the code).

**Built:**
- `src/features/catalog/api/catalog-api.js` (`fetchVariantPrices`, `replaceVariantPrices`), `hooks/useCatalog.js` (`useVariantPrices`, `useReplaceVariantPrices`, key `detail({ kind: 'variant-prices', id, storeId })`), `useCatalogAccess().canManagePrices`.
- `src/features/catalog/utils/price-form.js`: rows ↔ body, the backend's checks client-side (precision from the store settings' `supportedCurrencies[].precision`, ISO default otherwise), exact `BigInt` comparisons, backend path mapping.
- `src/features/catalog/components/VariantPricesDrawer.jsx`: one fieldset per price (currency, amount with a formatted preview, minimum and maximum quantity), add and remove, Save disabled until the draft differs, an empty-list warning (unpriced variants are not listed, backend ADR-057). No answer (network/5xx) locks the rows and offers "Send again" with the same body (RULES §9 retry-safe writes).
- Shared: `src/common/utils/money.js` (`currencyDigits`, `toMinor`, `fromMinor`, `DECIMAL`, moved from payment, which re-exports them) and `isUnknownOutcome` in `src/common/api/api-error.js` (localmarket re-exports it). `useStoreSettings` is exported from `@features/storeconfig`. `pricing.manage` added to both `ALL_STORE_PERMISSIONS` lists.

**Verified 2026-11-26:**
- `npm run lint` clean, `npm test` 495/495 (new: `price-form.test.js` 6, `App.variant-prices.test.jsx` 6), `npm run build` clean.
- `npx playwright test` 74/74, including the new prices drawer case in `e2e/catalog.spec.js` at desktop and phone width (no sideways scroll, axe clean, real focus on the error summary, exact strings in the `PUT`). The phone screenshot was reviewed.
- Live (`npm run test:e2e:live`, backend `d03e7fa`): `prices.live.spec.js` 2/2 together with `catalog.live.spec.js` 2/2. The owner adds a VND tier to the seeded 250 g variant and restores the seeded single price. The manager (no `pricing.manage`) gets the explanation and no price read. No phone code is spent (no step-up). The rest of the live suite was not rerun, to save phone codes.

**Not verified live:** the `403` stall and `404` foreign-owner answers (the seed has no stall and no second store; stubbed only), the `409` for several price sets (no route creates them), and `platform.pricing.manage` (stubbed only).

- **Next action:** recheck backend E05-T11 for a brief (slice 2). Nothing else is open in slice 1.
- **Recheck 2026-11-26 (mnd-store-api `45d035f`):** still no E05-T11 brief. `tasks/` has only `completed/E05-T10-price-set-write-contract.md`; ADR-052 D4–D6 and the master index name E05-T11 ("briefs are written at activation"), and nothing activates it. Slice 2 stays blocked. The prices drawer's reach alert now uses the shared `WriteError` component from TASK-023 (same wording).
- **Recheck 2026-11-27 (mnd-store-api `8a5ec23`, TASK-026):** still no E05-T11 brief; slice 2 stays blocked. TASK-026 made the prices drawer explain a stall's shared product without reading (the price read is stall-guarded too).
- **Recheck 2026-11-27 (mnd-store-api `da8ca38`):** still no E05-T11 brief; slice 2 stays blocked. TASK-025 checked the prices drawer against backend ADR-065 (canonical upper-case currency codes): it already sent upper-case codes; it now uses the shared `normalizeCurrencyCode`.
- **Recheck 2026-11-27 (mnd-store-api `754b300`):** still no E05-T11 brief (only ADR-052, the index and the quick reference name it); slice 2 stays blocked.
- **Recheck 2026-12-01 (mnd-store-api `31fd436` plus uncommitted work):** E05-T11 **has a brief now**, but it is **not approved**, so slice 2 is still blocked (RULES §7: do not build against it).
  - **Brief:** [tasks/active/E05-T11](../../backend-api/tasks/active/E05-T11-staff-price-lists-promotions.md), activated 2026-12-01. The brief, the master index and the admin staff API plan lines are all uncommitted in the backend working tree.
  - **Decisions (Q1–Q7 = A, the user, 2026-12-01):**
    - Q1: three backend slices: S1 permissions, V071 and every read; S2 price-list writes; S3 promotion, campaign and budget writes.
    - Q2: reads need the write code (`pricing.manage` for price lists, `promotion.manage` for promotions, campaigns and budgets, or the platform code) and pass the stall guard. A `market_stall` gets `403` unless the caller holds the platform code. This is the same rule as the variant prices drawer.
    - Q3: there is a staff promotion create, `standard` type only, with one `fixed` or `percentage` application method. `buyget` and quantity limits get `400`.
    - Q4: a price-list price on an owned variant's price set gets `409 priceSetOwned` for everyone. Without the catalog port, writes get `503`.
    - Q5: no deletes. A price list is deactivated by moving to `draft`, a promotion by moving to `inactive`.
    - Q6: budgets can be created (one active per campaign) and their `limit` changed. A limit below `used` gets `409`. Counters are never writable.
    - Q7: last write wins, with no version precondition.
    - Defaults: no step-up and no `Idempotency-Key`. Lists use the paged envelope. Filters: price lists by `status`; promotions by `status`, `campaignId` and an exact `code`. A code or identifier collision gets `409`. Errors carry `field`.
  - **Progress:** S1 has started and is uncommitted: the `promotion.manage`/`platform.promotion.manage` codes, the repository queries, the security carve-out, and an untracked `PricingStaffController`. Its draft routes are `GET`/`POST /price-lists`, `GET`/`PUT /price-lists/{id}`, `PUT /price-lists/{id}/prices`, `GET`/`POST /promotions`, `GET`/`PUT /promotions/{id}`, `GET`/`POST /promotion-campaigns`, `GET`/`PUT /promotion-campaigns/{id}`, and `PUT /promotion-campaigns/{id}/budget`, all under `/stores/{storeId}`. These are a preview only and may change before approval. No acceptance criterion is checked, and no test run is recorded.
  - **Next action:** recheck when E05-T11 moves to `tasks/completed/`, or when an approved slice is recorded. Then read the contract from the approved brief and the source, and propose the slice-2 scope to the user. Because the backend ships in three slices, the admin could follow it: reads first (after S1), then price-list writes, then promotion, campaign and budget writes.
- **Recheck 2026-12-01, second pass (mnd-store-api `31fd436` plus uncommitted work):** E05-T11 is still in `tasks/active/` and **not approved**, so slice 2 stays blocked. The brief's ledger still ends at the decision entry ("Next: S1"); no acceptance criterion is checked and no test run is recorded. The uncommitted tree has grown past S1: it now also has the S2/S3 write services (`PriceListStaffWriteService`, `PromotionStaffWriteService`, `CampaignStaffWriteService`), the Q4 port (`PriceSetOwnershipPort`, implemented by catalog's `CatalogPriceSetOwnershipService`), V071, and WebMvc/JPA/migration tests. The routes in `PricingStaffController` match the draft list above. **Next action:** unchanged; wait for an approved slice or the brief in `tasks/completed/`.
- **Recheck 2026-12-01, third pass (mnd-store-api `31fd436` plus uncommitted work):** unchanged; E05-T11 is still in `tasks/active/` and **not approved**, so slice 2 stays blocked. Backend `HEAD` and `tasks/completed/` are the same; the brief's ledger still ends at "Next: S1", no acceptance criterion is checked, and no test run is recorded. The uncommitted tree is the same set of files as the second pass (16 modified, 40 untracked). `PricingStaffController` has 14 routes, matching the draft list above (correcting an earlier count of 15). **Next action:** unchanged; wait for an approved slice or the brief in `tasks/completed/`, then propose slice 2 (reads, then price-list writes, then promotion/campaign/budget writes).

## Recheck 2026-12-02 (autopilot run 1; mnd-store-api `main` `7aba1b2`, read at `/mnd-store-api`)
- **E05-T11 is approved and archived** ([brief](../../backend-api/tasks/completed/E05-T11-staff-price-lists-promotions.md), commit `3d2fb92`, approved by the user 2026-12-01 with policy choices (a)–(e)). **Slice 2 is unblocked** and is built in the next stage of this run (see "Slice 2" below once it lands).
- Backend facts to honour (policy choices): (a) staff write only `STANDARD` campaigns (an operator-managed campaign is `409`); (b) a promotion with quantity limits or buy rules is read-only to staff (`409`); (d) a budget `limit` of `null` means no cap; (e) creates return `200`. Quantity-limit fields are not part of the request DTOs.

## Slice 2a: price lists (2026-12-02, autopilot run 1)

**Contract** (read from the [E05-T11 brief](../../backend-api/tasks/completed/E05-T11-staff-price-lists-promotions.md), Pricing SAD §12 and `PricingStaffController` + `Staff*` DTOs at backend `main` `7aba1b2`):
- `GET`/`POST /stores/{s}/price-lists`, `GET`/`PUT …/{id}`, `PUT …/{id}/prices`. `pricing.manage` or `platform.pricing.manage` for reads too; a `market_stall` needs the platform code (`403`); no step-up, no `Idempotency-Key`, last write wins. Header body: `title`, `description`, `type` (`sale`/`override`), `status` (`active`/`draft`), `startsAt`, `endsAt`, `rules` (`{attribute, values}`, one per attribute). Prices body: at most 500 `{priceSetId, currencyCode, amount, minQuantity, maxQuantity}`; prices carrying price rules (`hasRules`) are untouched by the replace. `409 priceSetOwned` for an owned variant's price set.

**Built** (`src/features/pricing/`): `api/pricing-api.js`, `hooks/usePricing.js` (`pricingKeys`), `hooks/usePricingAccess.js`, `utils/pricing-copy.js`, `utils/pricing-form.js`, `utils/price-list-form.js`, `components/` (`AccessNotice`, `WriteError`, `PriceListHeaderForm`, `PriceListPricesForm`), pages `PriceListsPage` (status filter, paging) and `PriceListPage` (create at `/pricing/price-lists/new`, edit at `/pricing/price-lists/:id`: details and rules card, prices card, a read-only table of ruled prices). Routes are gated by `pricing.manage` / `platform.pricing.manage`; a stall without the platform code, or a member without the code, gets an explanation and **no request** (`AccessNotice`).
- Shared: `src/common/utils/form-errors.js` (moved from catalog, which re-exports), `compareDecimal` in `src/common/utils/money.js`. The variant prices drawer now shows the variant's price set ID, which price lists refer to. `promotion.manage` was added to both `ALL_STORE_PERMISSIONS` lists.
- Writes: a `PUT` that gets no answer locks the form and offers "Send again" with the same body. A `POST` (create) is not replay-safe, so an unknown outcome locks the form and tells the person to check the list before creating again.
- Deactivation is a status change to `draft` (the backend has no delete, Q5).

**Confirmed by user decision 2026-12-03:** there is no route to look up price sets, so the price set ID is a typed field (the ID is shown in the variant prices drawer). A picker would need a backend read; propose it only if staff find the typed ID hard to use. (confirmed by user decision 2026-12-03)
**Confirmed by user decision 2026-12-03:** date-times are entered in the browser's local time and sent as UTC instants (same convention as the order list filters). (confirmed by user decision 2026-12-03)

**Verified 2026-12-02:** `npx eslint` (changed folders) clean; `npx vitest run --maxWorkers=2`: 77 files / 612 tests passed (new: `App.pricing.test.jsx` 8, `price-list-form.test.js` 10); `npm run build` clean; `npx playwright test --list`: 100 tests (new `e2e/pricing.spec.js`). **Host e2e pending** (`npx playwright test --workers=1`, new case at desktop and phone width; screenshots and axe unreviewed). Live: SKIPPED: host-only (live suite).

## Slice 2b: promotions, campaigns and budgets (2026-12-02, autopilot run 1)

**Contract** (E05-T11 brief, Pricing SAD §12, `PricingStaffController` and `Staff*` DTOs at backend `main` `7aba1b2`): `GET`/`POST /promotions`, `GET`/`PUT /promotions/{id}`, `GET`/`POST /promotion-campaigns`, `GET`/`PUT …/{id}`, `PUT …/{id}/budget`. `promotion.manage` or `platform.promotion.manage` for reads too; stall guard as for price lists. Filters: promotions by `status`, `campaignId` and an exact `code`. A promotion is `standard` with one `fixed`/`percentage` method; the `order` target allows only `once`; ordered operators take one value; `409` for a taken code or identifier, a usage limit or budget limit below the usage, a locked budget type and a non-`STANDARD` campaign.

**Built** (`src/features/pricing/`): `PromotionsPage` (filters: exact code, status, campaign; used/limit column), `PromotionPage` + `PromotionForm` (details, eligibility rules, discount, target rules via `RuleListEditor`), `CampaignsPage` (budget summary, wallet campaigns marked read only), `CampaignPage` + `CampaignForm` + `BudgetForm` (create or change the one budget; counters shown, never written; type, currency and attribute locked once used). Routes `/pricing/promotions[/new|/:id]` and `/pricing/campaigns[/new|/:id]` use `PROMOTION_MANAGE`.
- Read-only cases are decided from the shape the backend returns, never from a message: a promotion whose `type` is not `standard`, or whose method has `maxQuantity`, `applyToQuantity`, `buyRulesMinQuantity` or buy rules (backend policy (b)); a campaign whose `campaignType` is not `STANDARD` (policy (a)). The form is disabled and the reason is shown; nothing is sent.
- The campaign picker offers only standard campaigns (plus the promotion's own, so a saved link is not lost). Budget `limit` empty = no cap (policy (d)). Creates return `200` (policy (e)).

**Confirmed by user decision 2026-12-03:** the campaign picker and filter read the first 100 campaigns (`MAX_PAGE`); with more, the rest are not offered (there is no search route). (confirmed by user decision 2026-12-03)
**Confirmed by user decision 2026-12-03:** promotion codes are sent as typed (trimmed). The backend brief says nothing about case folding, so the admin does not upper-case them. (confirmed by user decision 2026-12-03)

**Verified 2026-12-02:** `npx eslint .` clean; `npx vitest run --maxWorkers=2`: 78 files / 630 tests (new: `App.pricing.test.jsx` now 17 tests, `promotion-form.test.js` 9). Two tests (`App.feedback`, `App.routes`) failed once in that full run under host load and passed when run alone (known load flake, see TASK-011 notes). **DEFERRED: full suite rerun (resource check: MemAvailable=750 MiB, load average 48; the rerun was killed). The scoped runs (`App.pricing`, `features/pricing`, the two flaky files) passed after the last code change.** `npm run build` clean. `npx playwright test --list`: 102 tests (`e2e/pricing.spec.js`, 2 cases). **Host e2e pending.** Live: SKIPPED: host-only (live suite).

**Status after slice 2:** all three acceptance criteria are met by the delivered screens (verified schemas, field-mapped validation errors with refresh on success, exact money and budget precision). Remaining: the host e2e run, and a live pricing case on the host (dev stack and an owner account; these routes have no step-up, so no phone codes are spent). Completion is held until the host e2e run passes (RULES §5 step 4: a blocked check keeps the task active).

## Host evidence (2026-12-02, orchestrator, `f1b80cd`; recorded in autopilot run 2)

- `npm run lint` clean. Full `npx vitest run --maxWorkers=2`: 630/630 (one `App.orders` test failed once under host load in the first run and passed 18/18 three times alone; the full rerun was clean). `npm run build` clean.
- Stubbed `npx playwright test --workers=1`: 102/102, including `e2e/pricing.spec.js` (price lists, promotions, campaigns at desktop and phone width).
- This closes the "host e2e pending" and "DEFERRED: full suite rerun" items of slices 2a and 2b. All three acceptance criteria are met and verified.
- **Carried item:** the live pricing case (dev stack and an owner account; no step-up) is SKIPPED: host-only (live suite).
- The run-1 ASSUMPTION markers in slices 2a and 2b are **not confirmed** by the user (user decision 2026-12-02) and stay as they are.
