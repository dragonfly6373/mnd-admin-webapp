# TASK-040: Stall flat self-delivery fee setting

- **Status:** Completed (autopilot run 22, 2026-12-04). PASSED host scoped gate at 113aa2f (orchestrator, 2026-12-04).
- **Source:** store-api run 44 / ADR-093 (user decision S3a, 2026-12-04); `/mnd-store-api/.rules/adr/093-stall-flat-self-delivery-fee.md`; `/contracts/market-notes/STORE-NOTE-2026-12-04-stall-self-delivery-fee.md`.
- **Contract:** `PATCH /stores/{storeId}/local-market/stall` accepts `selfDeliveryFee` (integer VND, 0 to 1,000,000, `localmarket.manage`); `GET` returns it.

## Built
- `StallProfilePage.jsx`: "Self delivery fee (VND)" numeric field in the Fulfillment card, shown only while "Self delivery" is checked; help text says 0 means free delivery and pickup is always free. The form fieldset is disabled without `localmarket.manage`, so staff without it see the saved fee read only.
- `utils/stall-form.js`: draft/validate/diff handle the fee (whole VND, 0 to `SELF_DELIVERY_FEE_MAX`; sent as a number, only when changed and only while self delivery is offered).
- Order detail needs no change: the fee is the order's shipping method amount and totals shipping, already shown (`OrderPage.jsx` "Shipping methods" card and totals).

## ASSUMPTION (needs user confirmation)
- The 1,000,000 VND upper bound mirrors the backend's own ASSUMPTION (ADR-093 D4); `SELF_DELIVERY_FEE_MAX` in `src/features/localmarket/utils/stall-form.js`.

## Verified
- vitest (localmarket folder + `App.localmarket.test.jsx`): 6 files, 42 tests pass; `npm run lint` clean; `npm run build` passes; `e2e/localmarket.spec.js --list` shows the new spec for desktop and mobile. Live specs: SKIPPED: host-only (live suite). Playwright run: host-only. Full suite: not run (scoped per testing plan).

## Host evidence and decision (run 23)
- PASSED host scoped gate at `113aa2f` (orchestrator, 2026-12-04): lint clean, vitest 461/461, build clean, `e2e/localmarket.spec.js` 14/14 (`logs/host-gate-admin-scoped-113aa2f.log`).
- User decision 2026-12-04 (store ADR-047 section 6): the store's daily stall fee override stays on `platform.localmarket.manage`. Checked: the platform fee actions (top-up, adjust, daily fee setting; `StallFeeDialog` opened from `StallReviewPage`) live on `/system/local-market/stalls`, whose route is `Access.platform('platform.localmarket.manage')` (`LOCALMARKET_PLATFORM`, `route-table.js`). No change needed. The new flat self-delivery fee is a different setting and stays on the store code `localmarket.manage`.
