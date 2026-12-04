# TASK-028: Slot markdown pricing rules and price overrides

- **Status:** Completed (run 23; was Active, moved to `active/` in autopilot run 6, 2026-12-03). Approved for implementation (user decision 2026-12-02). **Slices 1 (run 6) and 2 (run 7, price overrides) built; only host evidence and confirmation of the ASSUMPTIONs remain.** Re-read the backend briefs at activation.
- **Run 23 status (2026-12-04):** COMPLETED. Every slice is built, host evidence passed and every ASSUMPTION is confirmed (user decisions 2026-12-03 E and 2026-12-04 follow-up 7). Moved to `completed/`.
- **Priority:** P3
- **Plan:** [Commerce workflows](../../plans/03-commerce-workflows.md)
- **Depends on:** TASK-008 (slice 2 delivered), TASK-027 (slots are booking slots)
- **Backend source checked:** mnd-store-api `main` `7aba1b2` (controllers and approved briefs under `/mnd-store-api/.rules/tasks/completed/`, read 2026-12-02).

## Why
[ADR-046](../../backend-api/adr/046-slot-markdown-pricing.md) (slot markdown pricing) is built as [E05-T09](../../backend-api/tasks/completed/E05-T09-slot-markdown-stage.md) (approved, autopilot, V078). TASK-008's note of 2026-11-24 said "no admin task covers it; one would be added only on the user's request".

## Backend contract
`/stores/{storeId}/pricing`: `GET`/`POST /slot-markdown-rules`, `GET`/`PATCH`/`DELETE …/{ruleId}`, `POST /slot-markdown-rules/preview`; `GET`/`POST /slot-price-overrides`, `GET`/`PATCH`/`DELETE …/{overrideId}` (`SlotMarkdownController`). The service checks `pricing.manage` in the path store or `platform.pricing.manage` (read from `SlotMarkdownStaffService` at `7aba1b2`); the stall rules must be read from E05-T09 and ADR-046 D11 at activation.

## Proposed slices
1. Rules list and editor with the preview call. 2. Per-slot price overrides.

## Open questions for the user
- Answered: who may set markdowns in a market stall: confirmed by user decision 2026-12-03 (E), the same gate as price lists (a stall needs the platform code).

## Slice 1: markdown rules, editor and price preview (2026-12-03, autopilot run 6)
**Contract** (`SlotMarkdownController`, `SlotMarkdownStaffService`, `SlotMarkdownRuleRequest`, `SlotMarkdownTierInput`, `SlotPricePreviewRequest`, `SlotPriceResult`; backend E05-T09, ADR-046; read at `/mnd-store-api`): `GET`/`POST /stores/{storeId}/pricing/slot-markdown-rules`, `GET`/`PATCH`/`DELETE …/{id}`, `POST …/preview`. `PATCH` replaces every field and carries the rule's `version` (409 when stale). Kinds `FACILITY` and `SESSION` only, weekdays 1 to 7, window start before end, a floor needs a currency, tiers (1 to 20) in minutes before the start with discount (0 to 9999 bp), optional occupancy cap and multiplier (5000 to 10000 bp), tiers of one rule must not overlap, status `active` or `draft`.
**Built** (`src/features/pricing/`): `SlotMarkdownRulesPage` (`/pricing/slot-markdown`, nav "Pricing": list with tiers in words, delete after a confirmation, a "Try a price" preview card), `SlotMarkdownRulePage` (`/pricing/slot-markdown/new` and `/:id`) with `SlotMarkdownRuleForm`, `utils/slot-markdown-form.js` (+ test: percentages typed, sent as basis points; floor as an exact string at the currency precision; overlap check), API, hooks. A replay of a `PATCH` after it applied is a 409, so an unknown outcome locks the form and says to reload; a create says to check the list. `App.slot-markdown.test.jsx` (5).
**confirmed by user decision 2026-12-03 (E); `platform.pricing.manage` kept everywhere by user decision 2026-12-04 (follow-up 7), superseding the `platform.pricelist.manage` wording:** the open product question (who may set markdowns in a market stall) is answered conservatively: the screens use the same gate as price lists (`usePricingAccess().canManagePriceLists`: a stall needs the platform code), `SlotMarkdownRulesPage.jsx`.
**confirmed by user decision 2026-12-03 (E):** resource IDs are typed one per line (no booking resource picker inside pricing: pricing must not depend on booking), and a rule with none applies to every resource of its kinds (`SlotMarkdownRuleForm.jsx`).
**confirmed by user decision 2026-12-03 (E):** discount, occupancy and factor are typed as percents with up to two decimals (basis points on the wire); the time range is typed as minutes before the start (`utils/slot-markdown-form.js`).
**confirmed by user decision 2026-12-03 (E):** "Delete" removes a rule (the backend has a delete route); the confirmation also mentions draft as the way to pause one.
**Not built:** slot price overrides (`/slot-price-overrides`), slice 2.
**Gate (2026-12-03):** `npm run lint` clean; full `npx vitest run --maxWorkers=2` 744/745 (99 files): the one failure, `App.pricing` "explains in a market stall…", passed on a rerun alone (17/17), the known load flake; `npm run build` clean; `npx playwright test --list`: 106 tests (new routes only). **Host e2e pending.** Live: SKIPPED: host-only (live suite). No `src/styles/` change (reused `clock-outline`, `delete-outline`, `plus`).

## Host evidence for slice 1 (2026-12-03, orchestrator, run 6 result)
At `e651397` (`main` = `sandbox/main`): lint clean, vitest 745/745 (the `App.pricing` market-stall flake did not recur), build clean, stubbed Playwright 106/106. Live: SKIPPED: host-only (live suite). The slice 1 ASSUMPTIONs stay open (not yet confirmed).

## Slice 2: slot price overrides (2026-12-03, autopilot run 7)
**Contract** (`SlotMarkdownController`, `SlotPriceOverrideRequest`, `SlotPriceOverrideView`, `SlotMarkdownStaffService.apply`; backend E05-T09, ADR-046 D6; read at `/mnd-store-api`): `GET`/`POST /stores/{storeId}/pricing/slot-price-overrides`, `GET`/`PATCH`/`DELETE …/{id}`. `PATCH` replaces every field and carries `version` (409 when stale). Mode `FIXED` (needs currency and an amount of 0 or more) or `NO_MARKDOWN` (currency and amount dropped); `slotDateFrom`/`slotDateTo` required (to not before from); window times both or neither (end after start); null kinds or resource IDs mean all; reason up to 500; priority integer; status `active` or `draft`.
**Built** (`src/features/pricing/`): `SlotPriceOverridesPage` (`/pricing/slot-overrides`: list with dates, kinds, price, reason, status; delete after a confirmation), `SlotPriceOverridePage` (`/new`, `/:id`) with `SlotPriceOverrideForm` and `utils/slot-override-form.js` (+ test), API, hooks, routes in `router.jsx` and `route-table.js` (`pricing.manage`, no nav entry), a "Price overrides" link on the rules page. Same save rules as the rule form (unknown outcome locks the form). `App.slot-overrides.test.jsx` (3), `slot-override-form.test.js` (4). No existing screen gained a read, so no e2e stub changes.
**confirmed by user decision 2026-12-03 (E) (same gate as the rules) and 2026-12-04 (follow-up 7, `platform.pricing.manage` kept):** the override screens use the same access gate as the rules (`canManagePriceLists`; a stall needs the platform code), `SlotPriceOverridesPage.jsx`.
**confirmed by user decision 2026-12-03 (E) (own dedicated route, IDs typed manually):** the overrides sit under a separate route `/pricing/slot-overrides`, linked from the rules page, not in the nav; resource IDs are typed and an empty kinds/resources selection means "all" (`SlotPriceOverrideForm.jsx`).
**confirmed by user decision 2026-12-03 (E):** "Delete" removes an override after a confirmation that names draft as the way to pause it.
**Gate slice 2 (2026-12-03):** `npm run lint` clean; full `npx vitest run --maxWorkers=2` 753/753 (101 files); `npm run build` clean; `npx playwright test --list`: 106 tests. **Host e2e pending.** Live: SKIPPED: host-only (live suite). No `src/styles/` change (`tag-outline` already declared). Slice 2 done: TASK-028 is complete pending the user's confirmation of its ASSUMPTIONs.

## Host evidence for run 7 (2026-12-03, orchestrator, run 7 result)
At `c8a3d51` (`main` = `sandbox/main`): `npm run lint` clean, `npx vitest run --maxWorkers=1` 767/767, `npm run build` clean, stubbed `npx playwright test --workers=1` 106/106. Live: SKIPPED: host-only (live suite). Both slices later passed on the host (run 7 evidence above).
