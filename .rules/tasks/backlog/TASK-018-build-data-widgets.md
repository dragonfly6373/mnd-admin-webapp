# TASK-018: Build data widgets (Plan 6, phase C)

- **Status:** Backlog (Plan 6 approved 2026-11-17).
- **Priority:** P2. `DataTable`, `Pagination` and `FilterBar` come first; `Combobox`, `TreeView` and `FileDrop` when catalog work starts.
- **Plan:** [Custom UI widget library](../../plans/06-custom-ui-widgets.md)
- **Depends on:** [TASK-016](../completed/TASK-016-build-ui-primitives-and-form-widgets.md); `MenuButton` from [TASK-017](../completed/TASK-017-build-overlay-and-menu-widgets.md) for row actions

## Scope

Phase C of Plan 6:
- **Tables:** `DataTable` (caption, sortable headers with `aria-sort`, tri-state selection, row actions, loading / empty / error rows) and `Pagination` (from the API `meta`);
- **Filtering:** `FilterBar` (state synced to the URL query), `SearchInput` (debounced) and `DateRangeField`;
- **Pickers:** `Combobox` (APG), `TreeView` (APG) and `FileDrop`/`MediaGrid`.

## Acceptance criteria

- Tables and pagination work with TanStack Query data from features: rendering only, no fetching inside widgets.
- Filters survive reload and back/forward navigation through the URL.
- `Combobox` and `TreeView` meet their APG keyboard models, and the file drop is fully keyboard-operable.
- Every state and keyboard path is tested.
