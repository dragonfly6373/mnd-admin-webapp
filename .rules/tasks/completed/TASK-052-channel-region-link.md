# TASK-052: Sales channel region link

- **Status:** Completed (autopilot run 26, 2026-12-04; brief approved under autopilot, user task list). Host e2e pending (no Playwright spec added; covered by app tests).
- **Priority:** P2 (search shows no prices for a channel until it is linked, store ADR-095)
- **Depends on:** TASK-009 (sales channels), store E15-T10 (`STORE-ANSWER-2026-12-04-search-refinements-2`).

## Contract
- `PUT /stores/{storeId}/sales-channels/{channelId}/region` body `{ "regionId": "..." }` (blank clears), returns the channel; `StaffSalesChannel` gains `regionId` (`null` when unlinked). Permission and step-up as every channel edit (`store.sales_channels.manage`, or the platform code; the store code does not count in a stall; one `STORE_SETTINGS_CHANGE` proof, target the store). Verified in `SalesChannelStaffController#setRegion`, `SalesChannelStaffService#setRegion`.
- `GET /regions` (already used) names the regions.

## Built
- `store-api.js` `setSalesChannelRegion`; `useSetChannelRegion` (shared channel write: refreshes every store's channel list); `components/ChannelRegionDialog.jsx` (Region select with "No region", a linked region the list no longer knows stays selectable as "unknown region"); `SalesChannelsPage.jsx`: a Region column ("Not linked" warning badge when empty), a row action "Set region" for holders of the manage permission (view-only otherwise), and an explanation on the page and in the dialog: "Until a channel is linked to a region, search shows no prices for it, and price and region filters match nothing."
- The step-up and kindPending rules are the page's existing ones (a stall's store code does not count; waits for the store kind).

## ASSUMPTION (needs user confirmation)
- The link is its own row action and dialog, not a field of the channel drawer, because it is a separate request with its own step-up proof. `SalesChannelsPage.jsx`, `ChannelRegionDialog.jsx`.
- A region the backend rejects (unknown id) shows the server's error in the dialog; the select only offers `GET /regions` rows, so this is a race only.

## Verified (run 26)
- vitest: `App.storeconfig` (+4: region column and explanation, link with step-up, clear with blank id, view only), `App.kind-pending`: pass. `npm run lint` clean; `npm run build` passes. Live: SKIPPED: host-only (live suite). Full suite: not run (scoped per testing plan).

## Run 26 host gate evidence (orchestrator, 2026-12-04)
Host scoped gate at `f9c5266` (`main` = `sandbox/main`): lint clean, vitest 549/549, build clean, changed Playwright specs 2/2 (`logs/host-gate-admin-scoped-f9c5266.log`, exit=0). The three run-26 ASSUMPTIONs above stay open.
