# TASK-009: Implement store configuration

- **Status:** Completed (2026-11-20). S1–S4 done. Lint, 321 unit tests, the build and 18 Playwright tests pass. A live-backend check moves to TASK-015.
- **Priority:** P2
- **Plan:** [Commerce workflows](../../plans/03-commerce-workflows.md)
- **Specification:** [Commerce domains](../../specs/commerce-domains.md)
- **Depends on:** [TASK-003](../completed/TASK-003-build-shared-api-and-test-foundations.md), [TASK-006](../completed/TASK-006-build-responsive-application-shells.md), [TASK-020](../completed/TASK-020-adopt-current-identity-and-store-context.md)

## Scope

Implement approved store defaults, currencies/locales, regions/tax configuration, and sales-channel management. Keep security-sensitive API-key operations aligned with IAM ownership and approved secret handling.

## Acceptance criteria

- Settings forms read and update only verified backend-supported fields.
- Save/cancel, validation, and unsaved-change behavior are tested.
- Channel, currency, and locale context updates affect dependent views predictably.

## Note from TASK-019 (2026-11-17)

`features/storeconfig` now provides the current-store context: `StoreProvider`, `useCurrentStore`, `StorePicker` in the header, and `RequireStore`. The store ID is **provisional**: typed in by hand until `GET /iam/me`. Build store selection on this context instead of a second one.

## Backend update (2026-11-20)

The backend processed our six requests on 2026-11-18 ([processing summary](../../backend-api/docs/ADMIN_WEBAPP_REQUESTS_PROCESSING_SUMMARY.md), [ADR-038](../../backend-api/adr/038-admin-client-staff-api-access.md)–041, [admin staff API plan](../../backend-api/plans/admin-staff-api-plan.md)).

- **Store summary and settings: available.** [E03-T10](../../backend-api/tasks/completed/E03-T10-staff-store-settings.md) with [E03-T08](../../backend-api/tasks/completed/E03-T08-store-settings-step-up-guard.md) (approved 2026-11-19, V047):
  - `GET /stores/{storeId}`: `storeId`, `name`, `defaultCurrencyCode`, for any store member;
  - `GET /stores/{storeId}/settings`: supported currencies with precision, locales, default region/channel/location, reservation expiry, an `incomplete` flag;
  - `PATCH /stores/{storeId}/settings`: one atomic write with `store.settings.manage` (owner and manager by default), consuming one `STORE_SETTINGS_CHANGE` step-up proof per write; otherwise `403 STEP_UP_REQUIRED`. Reuse the existing `StepUpProvider`/`StepUpDialog` (TASK-004).
- **Sales channels: available.** [E03-T11](../../backend-api/tasks/completed/E03-T11-staff-sales-channels.md) (approved 2026-11-19, V049): list, detail, create and update (`/stores/{storeId}/sales-channels`). *Correction 2026-11-20:* there is no `PUT …/sales-channels/default`; the store's default channel and location are set through `PATCH /stores/{storeId}/settings` (`defaultSalesChannelId`, `defaultLocationId`, E03-T11 OD3-A, `store.settings.manage`) with `store.sales_channels.manage` or `platform.sales_channels.manage`. Writes also need a `STORE_SETTINGS_CHANGE` proof. Channels are shared across stores; writes default to `owner` only.
- **API keys:** secret keys are never available from the browser ([ADR-038](../../backend-api/adr/038-admin-client-staff-api-access.md) D8). Publishable keys with `store.api_keys.manage` and step-up are planned as E02-T19 (not started), so leave them out of this task.
- **Regions/tax:** only the default region is in settings; region and tax administration has no staff route. Show it read-only.
- **Scope change:** drop API keys and region/tax writes from this task; record them as follow-ups.

## Contract check (2026-11-20, backend source at `d2e6085`)

Verified in `StoreSettingsController`, `StoreSettingsUpdateRequest`, `StoreSettings`, `SalesChannelStaffController`, `StaffSalesChannel*`, `RegionController`, `StockLocationStaffController`, and store SAD §8A/§8B.

- **`GET /stores/{id}/settings`** (any member): `storeId`, `name`, `defaultCurrencyCode` (null without exactly one default), `supportedCurrencies[{code, precision}]`, `supportedLocales[]`, `defaultRegionId`, `defaultSalesChannelId`, `defaultLocationId`, `reservationExpiryMinutes` (null = global default), `incomplete` (default currency, region or channel missing).
- **`PATCH /stores/{id}/settings`** (`store.settings.manage` + one `STORE_SETTINGS_CHANGE` proof, target the store ID): optional `addCurrencies[]`, `addLocales[]` (≤ 20 each), `defaultCurrencyCode`, `defaultRegionId`, `defaultSalesChannelId`, `defaultLocationId`, `reservationExpiry: {minutes}` (`minutes: null` clears). At least one field. No removals and no clearing of defaults. No store-name write. The default location must be an active link of the resulting default channel (`400`). Returns the new settings.
- **Sales channels** (`/stores/{id}/sales-channels`): reads for members or `platform.sales_channels.manage`; `[{id, name, description, disabled, stockLocationIds}]`, shared across stores. `POST {name, description?, disabled, stockLocationIds?}` and `PATCH {name?, description?, disabled?, addStockLocationIds?, removeStockLocationIds?}` need `store.sales_channels.manage` (owner only by default) or `platform.sales_channels.manage`, plus a proof. A disabled channel cannot get links. `409` when disabling a channel, or unlinking a location, that an active store uses as its default (any store, the current one included).
- **Regions:** `GET /regions` and `GET /regions/{id}` for any session: `{regionId, name, currencyCode, currencyPrecision, automaticTaxes, enabledPaymentProviderIds}`. No staff write.
- **Stock locations** (E04-T09, approved 2026-11-20): `GET /stores/{id}/stock-locations[/{locationId}]` with `inventory.read`; `{id, name, address, …}`. Used only for location names; without the permission the UI shows IDs.

## Plan (2026-11-20)

- **S1 Store settings** (`/settings/store`): read view for members; one form for holders of `store.settings.manage` in the current store. Add currencies and locales, choose the default currency, region, sales channel and location, set or clear the reservation expiry. One PATCH per save with only the changed fields, through `withStepUp`. Save and Cancel, field errors mapped from `400`, a warning when `incomplete`, and an unsaved-changes prompt on navigation. After a save the store summary (header) is refreshed.
- **S2 Sales channels** (`/settings/sales-channels`): list for members; create and edit (name, description, enabled, stock-location links) for `store.sales_channels.manage` in the current store or `platform.sales_channels.manage`. Explain the `409` cross-store rule. No publishable-key column (E02-T19).
- **S3 Regions** (`/settings/regions`): read-only list, marking the store's default region.
- **S4 API keys:** stays unavailable, with the reason updated (publishable keys planned as E02-T19; secret keys never in the browser, ADR-038 D8).
- **Shared:** `useUnsavedChanges(dirty)` in `common/hooks` (router blocker plus `beforeunload`).
- **Tests:** Vitest for the API, form diffing and pages; Playwright for the settings form at both widths.

## Progress

### 2026-11-20

- **API and hooks** (`features/storeconfig`):
  - `api/store-api.js`: settings read and PATCH, channel list/create/update, regions, stock-location detail and first page; keys `settings`, `channels`, `regions`, `stockLocation`, `stockLocations`.
  - `hooks/useStoreSettings.js`: every write goes through `withStepUp` with `STORE_SETTINGS_CHANGE`, target the current store. A settings save stores the response and refreshes the store summary (header). A channel write refreshes every store's channel list, because channels are shared.
- **S1 `/settings/store`** (`pages/StoreSettingsPage.jsx`, `utils/settings-form.js`):
  - A draft built from the settings; the PATCH carries only changed fields. A reservation expiry set back to the global default is sent as `{minutes: null}`.
  - Client checks before step-up, so a wrong value does not cost a code: expiry minutes, at most 20 additions, and the default location must be linked to the resulting default channel. Changing the channel clears a location that channel does not serve.
  - `400` field errors are mapped to fields (`addCurrencies[0]` → Add currencies) and to the error summary. Other failures, including a non-step-up `403`, use `ErrorState`. Cancelling verification keeps the edits and shows a toast.
  - Without `store.settings.manage`: a view-only note and disabled controls. Without `inventory.read`: location IDs instead of names, and no location reads.
  - A warning lists the missing checkout defaults when `incomplete`.
- **S2 `/settings/sales-channels`** (`pages/SalesChannelsPage.jsx`, `components/ChannelDrawer.jsx`, `utils/channel-form.js`):
  - A list with location names, status and the store-default badge.
  - A create/edit drawer for `store.sales_channels.manage` or `platform.sales_channels.manage`. Location checkboxes come from the first page of stock locations (with `inventory.read`) plus every location already linked to a channel. Locations can be typed by ID when the list is unreadable or longer than one page.
  - The PATCH sends only changes. The client applies the backend's order rule: an enabled channel may link and disable in one request; a new or still-disabled channel may not get links. A `409` (store default) is shown in the drawer, which stays open.
- **S3 `/settings/regions`** (`pages/RegionsPage.jsx`): read-only list with the store-default badge.
- **S4:** `/settings/api-keys` stays unavailable, tracked as backend E02-T19 (ADR-038 D8).
- **Shared:** `useUnsavedChanges(dirty)` (`common/hooks`, router `useBlocker` plus `beforeunload`) and `UnsavedChangesPrompt` (`common/components/ui`). Icon `content-save-outline` added (app and design track).
- **Routes:** store, regions and sales channels are available. `/settings` now opens `/settings/store`.
- **Test harnesses:** `ALL_STORE_PERMISSIONS` (Vitest and e2e) now lists every backend store code at `d2e6085`.

### Decisions

- **D1 Lazy pages inside the feature.** `storeconfig` loads with the shell, so a router `lazy(import('@features/storeconfig'))` split nothing and the main chunk crossed 500 kB (486 → 513 kB). `index.js` now exports the pages wrapped in `lazy()`, and the main chunk is 492 kB. Recorded in RULES §8.
- **D2 No header channel/currency context.** The shell spec expected TASK-009 to add sales-channel and currency context to the header. Staff APIs have no working channel or currency: a store has defaults, edited on the Store page, and every staff route names only the store. A header switcher would have nothing to drive. The spec and the layout comment are updated. Feature lists filter by channel or currency where their APIs allow it.
- **D3 Stock-location reads in storeconfig.** Locations belong to inventory (TASK-007), which does not exist yet. `storeconfig` reads them only for names and choices. When TASK-007 builds the catalog feature, it can export a lookup for storeconfig to use.
- **D4 `MenuButton` closes only when a scroll moves its button** (found by the phone-width e2e run, not in the original scope). Scroll events arrive a frame late. A table row's action menu opened right after the table scrolled its button into view (a tap after a fling, a screen reader moving focus) closed itself at once. The menu now remembers its button's position and ignores scrolls that did not move it. Resize still closes it. `menus.test.jsx` covers both cases.

## Verification (2026-11-20)

- `npm run lint`: clean. `npm test`: 40 files, 321 tests pass. `npm run build`: passes with no warnings. `npm run design:build`: passes.
- New tests:
  - `settings-form.test.js` and `channel-form.test.js`: drafts, diffs, checks, field mapping.
  - `App.storeconfig.test.jsx`, 20 tests: settings view, view-only, a save after step-up with only changed fields and a summary refresh, a `400` mapped to a field, client checks, step-up cancel, a non-step-up `403`, discard, the unsaved-changes prompt (stay and leave), the incomplete warning, axe, and the error summary keeping focus out of the way while typing (a mutation check showed this test fails without the fix). Regions with the default badge. Channels: list, view-only, platform permission, create with a picked location after step-up, an edit diff with a `409`, typed IDs and the disabled-channel rule, axe on the drawer.
  - `menus.test.jsx`: a scroll that did not move the button keeps the menu open.
- `e2e/store-settings.spec.js` at desktop and phone width: edit, verify and save; no sideways overflow; axe with colour contrast on settings, the channel drawer and regions; the drawer fully on screen. Screenshots were checked at both widths.
- **Not done:** a live run against the backend (none running locally). Moved to TASK-015.

## Follow-ups

- **Switching store with unsaved settings discards them without asking.** The header switcher is not navigation, so the router blocker does not see it. A small change could let `StoreProvider` ask a registered guard before switching.
- **Main bundle at 492 kB**, close to Vite's 500 kB warning. `react-router`, TanStack Query and `oidc-client-ts` are the large parts; consider `manualChunks` for vendors when the next feature pushes it over.
- **Static design pages** (`.rules/design/output/pages/settings/*.html`) still show the old "server-key only" notes. Refresh them in the next design pass.
- **Publishable keys:** build `/settings/api-keys` when backend E02-T19 is approved.
