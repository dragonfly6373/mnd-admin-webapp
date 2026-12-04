# TASK-037: Saved list views and layouts (client part of backend E11-T04..T06)

- **Status:** Backlog (proposed in autopilot run 16; first slice and rollout built; the saved-filter rule is confirmed by user decision 2026-12-03 (H)).
- **Run 24 status (2026-12-04):** saved views rolled out to bookings and fulfillments (TASK-051, completed); user decision Q4 B closes column visibility, layout zones and named views for now. Kept in `active/` only because more lists may follow on request.
- **Run 23 status (2026-12-04):** moved to `active/`: first slice and rollout are built and PASSED on the host (`9aa06a1`). Remaining, each needing a product choice (see `.rules/specs/ADMIN_OPEN_QUESTIONS_2026-12-04.md`): rollout to more lists, column visibility and order, layout zones, named views, system defaults.
- **Priority:** P4
- **Depends on:** store-api E11-T01/T02 (`/system/ui/layouts/{zone}`, `/system/ui/views/{entity}`, store-api run 30, user decision 26b).
- **Contract** (quoted from `/contracts/backend-notes/2026-12-03-ui-layout-view-preferences.md`): "`GET /views/{entity}?name=` return `{key, name, source, configuration, updatedAt}`: `source` is `user`, `system` or `none`"; "`PUT` … with `{"configuration": {...}}` save the caller's own row. `DELETE` resets it"; "at most 64 KB (`413`)"; "ids `[A-Za-z0-9][A-Za-z0-9._:-]{0,99}`; unnamed view = name `default`".

## First slice (built, run 16)
`src/common/api/ui-preferences-api.js`, `src/common/hooks/useSavedView.js`, `SavedViewControls` (`@common/components/ui`). The workflow run list (`entity` `workflow-runs`) saves its `state` and `workflowId` filters as `{ version: 1, filters }`, restores them on load only when the URL carries none, and can reset. Read failure hides the controls. Tests: `src/app/App.saved-views.test.jsx`; `e2e/workflows.spec.js` stubs the read. No new dependency.

## Remaining
- Other lists beyond the five below and the two added in run 24 (bookings, fulfillments; TASK-051; payments has no list screen): pricing, feedback, local market, catalog sub-lists are not rolled out.
- **User decision 2026-12-04 (Q4 B):** no column model, no named views and no layout zones for now; only the rollout above. These three items below are closed as "not wanted for now", not blocked.
- Column visibility and order: `DataTable` has no column preference model yet; needs a design decision.
- Layout zones (`/layouts/{zone}`): no zone exists in this app yet; product choice.
- Named views (several per entity) and the system default (`platform.ui.defaults.manage`): product choice, not built.
- confirmed by user decision 2026-12-04 (G): the view key is the unnamed `default` view per list screen, and the saved JSON shape `{ version: 1, filters }` is this app's choice.

## Rollout slice (autopilot run 19)
Entity keys and the filters each list saves (shape `{ version: 1, filters }`, all values strings; `pickFilters` and `useApplySavedFilters` in `src/common/hooks/useSavedFilterKeys.js`, each page keeps a constant `SAVED_KEYS`):
- `orders` (`/orders`): status, fulfillmentStatus. `returns`: status. `products` (`/catalog/products`): status, categoryId, collectionId. `customers`: relation, hasAccount. `chat-reports` (`/system/chat-reports`): status.
- **confirmed by user decision 2026-12-03 (H):** free-text search, date ranges, paging and store-scoped or deep-link ids (`salesChannelId`, `customerId`, `groupId`) are NOT saved: a saved search or date range surprises the next visit, and ids of one store are wrong in another (the saved view is per person, not per store). Source: `SAVED_KEYS` in the five pages.
Tests: `App.saved-views.test.jsx` (+15: restore, shared link wins, save body and reset toast for each list); the e2e specs of the lists (orders, payments, access, returns, customers, catalog, store-kind, chat-reports) stub `GET /system/ui/views/<entity>` through `noSavedView` (`e2e/support/backend.js`); `--list` only here, host gate pending. Also ran: App.orders, returns, customers, catalog, chat-reports, shell, routes, payments (98/98 with the new ones), lint, build.

## Host evidence (run 19, recorded run 20)
PASSED on host e2e (scoped + full, 1 load flake re-run green) at 9aa06a1 (orchestrator, 2026-12-03): lint clean, vitest (changed) 452/452, build clean, changed specs 54/54; FULL e2e 159/160, the one failure `catalog.spec.js` (phone width timeout while the store gate and a worker ran) passed 10/10 when re-run alone: a load flake (logs `logs/host-gate-admin-scoped-9aa06a1.log`, `logs/host-gate-admin-e2e-full-9aa06a1.log`). `main` = `sandbox/main` = `9aa06a1`.
