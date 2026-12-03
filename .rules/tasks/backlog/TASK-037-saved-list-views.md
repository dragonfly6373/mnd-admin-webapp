# TASK-037: Saved list views and layouts (client part of backend E11-T04..T06)

- **Status:** Backlog (proposed in autopilot run 16; first slice built under it, see below).
- **Priority:** P4
- **Depends on:** store-api E11-T01/T02 (`/system/ui/layouts/{zone}`, `/system/ui/views/{entity}`, store-api run 30, user decision 26b).
- **Contract** (quoted from `/contracts/backend-notes/2026-12-03-ui-layout-view-preferences.md`): "`GET /views/{entity}?name=` return `{key, name, source, configuration, updatedAt}`: `source` is `user`, `system` or `none`"; "`PUT` … with `{"configuration": {...}}` save the caller's own row. `DELETE` resets it"; "at most 64 KB (`413`)"; "ids `[A-Za-z0-9][A-Za-z0-9._:-]{0,99}`; unnamed view = name `default`".

## First slice (built, run 16)
`src/common/api/ui-preferences-api.js`, `src/common/hooks/useSavedView.js`, `SavedViewControls` (`@common/components/ui`). The workflow run list (`entity` `workflow-runs`) saves its `state` and `workflowId` filters as `{ version: 1, filters }`, restores them on load only when the URL carries none, and can reset. Read failure hides the controls. Tests: `src/app/App.saved-views.test.jsx`; `e2e/workflows.spec.js` stubs the read. No new dependency.

## Remaining
- Roll the control out to the other list screens (needs a per-screen list of savable filters).
- Column visibility and order: `DataTable` has no column preference model yet; needs a design decision.
- Layout zones (`/layouts/{zone}`): no zone exists in this app yet; product choice.
- Named views (several per entity) and the system default (`platform.ui.defaults.manage`): product choice, not built.
- confirmed by user decision 2026-12-04 (G): the view key is the unnamed `default` view per list screen, and the saved JSON shape `{ version: 1, filters }` is this app's choice.
