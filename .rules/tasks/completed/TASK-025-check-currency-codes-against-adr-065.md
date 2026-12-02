# TASK-025: Check the admin's currency inputs against canonical upper-case codes (backend ADR-065)

- **Status:** Completed 2026-11-27 (created and activated the same day at the user's request, after TASK-024). Contract read at mnd-store-api `da8ca38`.
- **Priority:** P2
- **Plan:** [Commerce workflows](../../plans/03-commerce-workflows.md)
- **Depends on:** [TASK-009](../completed/TASK-009-implement-store-configuration.md) (store settings, regions), [TASK-008](../completed/TASK-008-implement-pricing-and-promotions.md) slice 1 (variant prices), [TASK-012](../completed/TASK-012-implement-payment-operations.md) (money helpers)

## Scope

Backend E03-T14 ([brief](../../backend-api/tasks/completed/E03-T14-canonical-currency-codes.md), [ADR-065](../../backend-api/adr/065-canonical-uppercase-currency-codes.md), approved 2026-11-27) makes a currency code three ASCII letters, stored and returned upper case. Check every admin place that sends or compares a currency code against it, and close the gaps.

## Acceptance criteria

- Every currency code the admin sends is trimmed, upper-cased and checked as `[A-Z]{3}` before the request, through one shared helper.
- A malformed code in the store settings form is refused in the form, before the save, so no step-up phone code is spent on a request the backend will refuse.
- The backend's `400` for a malformed code is shown at the field where it has a path (prices), and in the form summary where it has none (settings).
- Displays of snapshot rows (orders, payments) still upper-case, because ADR-065 D5 leaves those rows as stored.
- Stubbed Vitest and Playwright coverage. A live case only if it needs no phone code.

## Contract (mnd-store-api `da8ca38`)

- **Rule (ADR-065 D1, D2):** trim, `toUpperCase(Locale.ROOT)`, require `[A-Z]{3}`. Clients may send `vnd`; responses always say `VND`. `V063` upper-cased the configuration tables (`currency`, `region`, `store_currency`, `price`, promotions) and added validated `CHECK (… = upper(…))`. Snapshot and transactional rows (`order`, `payment`, `cart`, JSONB totals) are **not** rewritten (D5).
- **storeconfig** (`CurrencyCodes.normalize`, package-private): region create/configure, `addSupportedCurrency`, `setDefaultCurrency`, `requireActiveCurrency`, `requireStoreCurrency`, stall provisioning. A malformed code is `400 VALIDATION_ERROR` "Currency code must be three letters (ISO 4217)", with **no field path**, so the client sees a form-level error. `invalidCurrencyCode` is only the `INFO` log reason, not a response code.
- **Store settings PATCH order** (`StoreSettingsService.update`): `requireManage`, no-changes check, stall-defaults check, then **`stepUp.consume`**, then the currency adds. So a malformed or unknown code is refused only *after* the step-up: the person has already spent a phone code (ADR-029 budget: 2 per 5 minutes, 5 per day).
- **pricing** (`PriceSetWriteService`): upper-cases, then `400` "prices[i].currencyCode: must be three letters (ISO 4217)" (`invalidCurrencyCode`), or `unknownCurrency` for a code outside the registry. The path prefix maps to the row's field through `splitValidationErrors` and `priceFieldFor`.
- `StaffVariantPricesRequest.currencyCode` is still `@Size(max = 16)`.

## Inventory: every admin place that sends or compares a currency code

| # | Place | Sends / compares | State against ADR-065 |
|---|---|---|---|
| 1 | `storeconfig/utils/settings-form.js` `parseList(addCurrencies, { upperCase })` → `diffSettings` body `addCurrencies` | sends | Upper-cases and de-duplicates. **Gap:** no `[A-Z]{3}` check, so `vn`, `vndd`, `v1d` reach the backend after a step-up code. |
| 2 | `settings-form.js` `currencyOptions` (default currency choices) | compares | Offers malformed typed entries (`VN`) as a default. **Gap.** |
| 3 | `settings-form.js` `diffSettings` `existingCurrencies` set, `defaultCurrencyCode` diff | compares | Exact match against backend values, which are now canonical by `CHECK`. Correct; would mis-send only a pre-V063 lower-case row. |
| 4 | `StoreSettingsPage.jsx:183` default badge `c.code === settings.defaultCurrencyCode` | compares | Both backend values, canonical. Correct. |
| 5 | `StoreSettingsPage.jsx` "Add currencies" help text | copy | Says "ISO 4217 codes"; does not say the case does not matter. |
| 6 | `StoreSettingsPage.jsx` default-region options `${r.name} (${r.currencyCode})`, `RegionsPage.jsx` column | display | Backend values. Regions are read-only in the admin (no region write). No change. |
| 7 | `catalog/utils/price-form.js` `checkPrices` (`CURRENCY = /^[A-Z]{3}$/`, `.trim().toUpperCase()`), `priceSignature` | sends, compares | Matches D2 already. The regex is a local copy. |
| 8 | `VariantPricesDrawer.jsx` precisions `Map` by `c.code`, `currencyOptions(code)`, row `currency.trim().toUpperCase()`, `TextInput maxLength={16}` | compares, sends | Matches D2. The typed path (store with no supported currencies) upper-cases before the send. |
| 9 | `price-form.js` `toPriceRows` → `digitsFor(precisions, price.currencyCode)` | compares | Backend values, canonical. Correct. |
| 10 | `common/utils/money.js` `currencyDigits` (`.toUpperCase()` for Intl) | compares | Correct for any case. |
| 11 | `payment/components/OrderPayments.jsx`, `PaymentOperationDialog.jsx`, `payment/utils/payment-money.js`, `oms/utils/order-copy.js` `currencyOf` | display, money math | Read snapshot rows, which D5 does **not** rewrite. Their `.toUpperCase()` must stay. |
| 12 | `storeconfig/api/store-api.js` JSDoc | docs | Does not mention the canonical form. |
| 13 | Fixtures (`src/**/*.test.*`, `e2e/*.spec.js`, `render-app.jsx`) | test data | Backend answers already upper case. `payment-money.test.js` uses `usd` for a payment snapshot, which D5 still allows: keep it. |

No admin screen writes a region or a promotion currency, and nothing compares a currency code in a URL filter.

## Proposal (approved by the user 2026-11-27: items 1–6, the read-only live check, store kind as its own task)

1. **Shared helper** in `src/common/utils/money.js`: `CURRENCY_CODE = /^[A-Z]{3}$/` and `normalizeCurrencyCode(text)` (trim, upper-case; `null` when not three letters). `price-form.js` and `settings-form.js` use it instead of local copies.
2. **Settings form (gap 1, 2):** `validateDraft` refuses an `addCurrencies` entry that is not three letters, naming the entries ("Use three-letter codes, such as USD: vn, v1d."), so the save never starts and no phone code is asked for. `currencyOptions` offers only well-formed codes as the default. Help text: "…for example USD, EUR. Upper or lower case." 
3. **Comparisons (3, 4):** compare through the helper (`existingCurrencies`, the default badge), so a legacy lower-case row cannot be re-sent as a new currency. Cheap and defensive; optional, since `V063`'s `CHECK` makes it unreachable.
4. **Keep** the snapshot upper-casing in payment and OMS (11), with a one-line comment citing ADR-065 D5.
5. **Docs:** `store-api.js` JSDoc and RULES §9 "Money operations": currency codes go through `normalizeCurrencyCode`; responses are canonical, snapshots may not be.
6. **Tests (stubbed):** Vitest for the helper; `settings-form.test.js` for the new check and the default options; `App.storeconfig.test.jsx`: `vn, usd` shows the field error and sends no `PATCH`; the backend's form-level `400` "Currency code must be three letters (ISO 4217)" shows in the summary. `App.catalog` / drawer test: the pricing `400` `prices[0].currencyCode: …` lands at row 1's currency. Playwright `e2e/store-settings.spec.js`: the malformed entry is refused with no `PATCH`, then `usd` sends `["USD"]`, with `checkScreen` at both widths.
7. **Live:** settings writes spend a step-up phone code, so no live write. Offer one read-only live check (no phone code): the seeded owner's Settings page shows `VND` with the Default badge and the region option `(VND)`, which runs comparisons 4 and 6 against the real backend. Optional.

## Rechecks at mnd-store-api `da8ca38` (2026-11-27)

- **`ADMIN-REQ-2026-11-26-store-kind-in-store-summary`: answered and implemented.** Backend [E03-T15](../../backend-api/tasks/completed/E03-T15-store-kind-in-store-summary.md) (approved 2026-11-27, `338ce6e`/`8875d93`; the input file was removed in `7568fdb`). `GET /stores/{storeId}` now returns `kind: "standard" | "market_stall"` (never null; treat an unknown value as `standard` for rendering), member rule unchanged, `/iam/me` unchanged. Caveat: the stall guard binds only the store code, so a stall member who also holds a platform code may still write shared resources; read `kind` together with `platformPermissions`. Adopting it is **outside this task**: the user chose a separate task, [TASK-026](../backlog/TASK-026-adopt-store-kind.md).
- **TASK-008 slice 2:** still blocked. No E05-T11 brief in `tasks/` (only named in the master index and ADR-052).
- **TASK-011:** still blocked. E08-T04 (`08-orders.md:21`) and E09-T06 (`09-fulfillment-logistics.md:29`) unchecked, no brief.

## Progress log

- **2026-11-27 (proposal):** read ADR-065, the E03-T14 brief, `CurrencyCodes.java`, `PriceSetWriteService`, `StoreSettingsService.update` and `StoreSettingsUpdateRequest` at `da8ca38`; listed the admin places above; wrote the proposal. No code changed.
- **2026-11-27 (decisions):** the user approved items 1–6 (comparisons through the helper too), the read-only live check, and store kind as TASK-026.
- **2026-11-27 (implementation):**
  - `src/common/utils/money.js`: `CURRENCY_CODE`, `normalizeCurrencyCode`, `sameCurrency` (tests in `money.test.js`).
  - `storeconfig/utils/settings-form.js`: `malformedCurrencies`; `validateDraft` refuses malformed `addCurrencies` entries ("Use three-letter codes, such as USD. Check: vn, v1d."); `currencyOptions` offers only well-formed codes; `toDraft`, `diffSettings` compare and send canonical codes (a legacy lower-case row is neither re-added nor a changed default). `StoreSettingsPage.jsx`: default badge through `sameCurrency`; help text says the case does not matter. `store-api.js` JSDoc: canonical codes and the post-step-up `400`.
  - `catalog/utils/price-form.js`: uses `normalizeCurrencyCode` instead of its own regex (behaviour unchanged).
  - Payment and OMS keep their snapshot upper-casing, now with an ADR-065 D5 comment.
  - RULES §9 "Money operations" (currency codes) and §8 Routes (store kind now available, TASK-026).
- **Verified 2026-11-27:**
  - `npm run lint` clean; `npm test` 69 files, 523 tests passed; `npm run build` passed.
  - New Vitest: `money.test.js` (4), `settings-form.test.js` (+2), `price-form.test.js` (+1), `App.storeconfig.test.jsx` (+2: malformed refused with no `PATCH`; the backend's form-level `400` in the summary), `App.variant-prices.test.jsx` (+1: typed code sent upper case; the pricing `400` `prices[0].currencyCode: must be three letters (ISO 4217)` lands at row 1). The settings tests fail on the old `validateDraft`/`currencyOptions`.
  - `npm run test:e2e`: 80 passed, including the new `store-settings.spec.js` case at desktop and phone width (no `PATCH` and no step-up dialog for `eur, vn, v1d`; then `["EUR"]` for ` eur `; `noSidewaysScroll`, screenshot, axe `[]`). Phone screenshot checked: the summary and field error show, nothing overflows.
  - Live (`npm run test:e2e:live --no-deps -g "currency codes"`, stored owner state, **no phone code spent**): 1 passed. The seeded `VND` shows the Default badge, the default-currency select and region option `Vietnam (VND)` match, and `vn, v1d` is refused with no `PATCH` and no step-up dialog. `--no-deps` skipped the setup sign-ins, since the stored role states were current.
- **Not covered:** a live `400` from the backend (any settings write spends a phone code). `V063` runs on `mnd_store_dev` at the backend's next `./run.sh dev` start; the seeded rows were already upper case.
