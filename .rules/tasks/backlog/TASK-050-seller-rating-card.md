# TASK-050: Seller rating card on the store settings page

- **Status:** Approved under autopilot (run 24, 2026-12-04; user decision Q3 B).
- **Priority:** P3
- **Depends on:** TASK-009 (store settings page).
- **Source:** store E16-T07, `SellerRatingController#storeSummary`, `StoreRatingSummaryResponse`.

## Contract
`GET /stores/{storeId}/rating-summary` (public, read only) → `{ storeId, ratingCount, averageRating: "0.00".."5.00" (two decimals, string or number), ratingCounts: { "1".."5": n } }`; all zero when the store has no ratings. Only published, non-withdrawn ratings count.

## Scope
A read-only card "Seller rating" on `/settings/store` for every member who can open the page: average, count and the 1 to 5 distribution as text with a non-colour-only bar. Zero ratings read "No ratings yet". A failed read shows a small error inside the card only. The full store home waits for store count routes (open).

## Verification
Unit test (summary mapping), app test (card, no ratings, failure), the existing settings e2e specs stub the new read; stubbed Playwright spec updated. Live: host-only.
