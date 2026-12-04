# TASK-050: Seller rating card on the store settings page

- **Status:** Completed (autopilot run 24, 2026-12-04; user decision Q3 B). Host e2e pending.
- **Priority:** P3
- **Depends on:** TASK-009 (store settings page).
- **Source:** store E16-T07, `SellerRatingController#storeSummary`, `StoreRatingSummaryResponse`.

## Contract
`GET /stores/{storeId}/rating-summary` (public, read only) → `{ storeId, ratingCount, averageRating: "0.00".."5.00" (two decimals, string or number), ratingCounts: { "1".."5": n } }`; all zero when the store has no ratings. Only published, non-withdrawn ratings count.

## Scope
A read-only card "Seller rating" on `/settings/store` for every member who can open the page: average, count and the 1 to 5 distribution as text with a non-colour-only bar. Zero ratings read "No ratings yet". A failed read shows a small error inside the card only. The full store home waits for store count routes (open).

## Built (run 24)
- `storeconfig`: `fetchRatingSummary` (`api/store-api.js`), `useRatingSummary` (`hooks/useStoreSettings.js`), `utils/rating-summary.js` (`ratingView`), `components/SellerRatingCard.jsx`, rendered under the settings form on `/settings/store` for every member.
- Shows the average (two decimals), the count and one `<progress>` row per score 5 to 1 with a text count (not colour only); zero ratings read "No ratings yet"; a failed read is an `ErrorState` inside the card only (the form still opens).
- The existing store-settings and store-kind e2e specs stub the new read.

## ASSUMPTION (needs user confirmation)
- The card is shown to every member who can open the settings page, because the route is public and carries no staff data. `StoreSettingsPage.jsx`.

## Verified (run 24)
- vitest: `src/app/App.storeconfig.test.jsx` (+3), `App.store-kind`, `src/features/storeconfig` (incl. `rating-summary.test.js`): 8 files, 67 tests pass; `npm run lint` clean; `npm run build` passes. `e2e/store-settings.spec.js` and `e2e/store-kind.spec.js --list`: 16 cases (desktop + mobile); Playwright run host-only. Live: SKIPPED: host-only (live suite). Full suite: not run (scoped per testing plan).

## Host gate evidence (orchestrator, 2026-12-04)
FULL host gate at `d83180a` (`main` = `sandbox/main`): lint clean, vitest 1026/1026 (133 files), build clean, stubbed Playwright 178/178 (`logs/host-gate-admin-full-d83180a.log`). The first scoped gate at `b562bbe` was red on two test issues (route-table test lacked `/settings/team`; `e2e/order-messages.spec.js` lacked the `GET /stores/s1/sales-channels` stub), fixed in `d83180a`.
