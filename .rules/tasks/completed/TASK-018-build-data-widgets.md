# TASK-018: Build data widgets (Plan 6, phase C)

- **Status:** Completed 2026-11-17. Plan 6 is complete.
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

## Implementation (2026-11-17)

- **`DataTable`:** rendering only.
  - A captioned, keyboard-scrollable region.
  - `rowHeader` columns render as `<th scope="row">`; `align: 'end'` gives numeric cells.
  - Sortable headers are buttons with `aria-sort`, cycling ascending/descending.
  - Selection column with a tri-state select-all (`indeterminate`) and `aria-selected` rows.
  - Per-row `MenuButton` actions named after the row.
  - Error, first-load, empty and refetch (`aria-busy`) states; optional sticky header.
- **`Pagination`:** 0-based `page` like the backend; "Showing 21–40 of 57" and "Page 2 of 3"; buttons disable at the ends; optional rows-per-page select.
- **Filtering:**
  - `SearchInput`: debounced, clears with the button or Escape, adopts outside values (back navigation).
  - `DateRangeField`: native dates bound by min/max; an out-of-order range is an error, never swapped.
  - `FilterBar`: controls plus removable chips and "Clear all".
  - `useUrlFilters` (`common/hooks`): state in the URL query; defaults omitted; unknown keys kept; `page` resets when filters change; `replace` for typing.
- **`Combobox`:** APG list autocomplete.
  - Keys: filter as you type; arrows move `aria-activedescendant` (wrapping); Alt+Down opens; Enter selects; Escape closes, then clears.
  - Blur restores the selected label.
  - Async mode (`onInputChange` + `filter={false}`, `loading`); the result count is announced.
- **`TreeView`:** APG tree.
  - Levels, positions and `aria-expanded`; roving tabindex.
  - Keys: Up/Down; Right expands, then enters; Left collapses, then goes to the parent; Home/End; type-ahead; Enter/Space select.
- **Files:**
  - `FileDrop`: a native file input behind a visible label-button, plus a drop zone; checks `accept` and `maxSize` and announces rejected files with reasons.
  - `MediaGrid`: thumbnails with alt text, placeholders, and labelled remove buttons.
- **Styles** (both trees):
  - `.sort-button`; the `cell--end`, `--select`, `--actions` and `--state` cells; `.data-table--sticky`;
  - `.input-with-action`, `.chip`, `.combobox`/`.listbox`/`.option`, `.tree-row`/`.tree-toggle` (with focus and selected states), `.file-drop`, `.media-tile`;
  - the token `--listbox-max-height` and four icons.
- **Fixes to Phase B found while testing tables in Chrome:**
  - **Page overflow:** absolutely positioned labels inside a table's scroll area widened the page (to 631 px at 390). Fixed with `.table-scroll { position: relative }`.
  - **Clipped menus:** row-action menus were clipped by the scroll area. `MenuButton` now positions the menu `fixed` from the button (measured before paint, flipped above when there is no room, coordinates passed as custom properties), closes on scroll or resize, and focuses items with `preventScroll`. `.menu.menu--floating` uses two classes to beat `.disclosure-panel`.
  - **Window scroll crash:** a window scroll event's target is not a Node; the scroll handler now guards for that.
- **Review page and reference:** `/__ui` has a sample order list wired like a real page (URL filters, sort, selection, row actions, paging) plus the combobox, tree, file drop and media grid. The component reference has specimens for sort headers, chips, the listbox and the file drop.

## Verification (2026-11-17)

- **`npm run lint`:** 0 problems. **`npm test`:** 32 files, 255 passed. **`npm run build`:** passes; `/__ui` is absent from `dist/`.
- **`table`, `filters` and `pickers` tests:** every state and keyboard path. `useUrlFilters` is tested on a real memory router: defaults omitted, unknown keys kept, page reset, back navigation restoring state, typing using `REPLACE`. The new menu-positioning test checks the floating class and closing on scroll and resize. Each group has an axe pass, and so does the whole `/__ui` page.
- **Mutation checks:** I broke six behaviours one at a time (select-all never indeterminate, sort never toggling, stale page after a filter change, combobox blur leaving unselected text, Left never moving to the parent, size limit ignored). Each was caught; every file was restored.
- **Chrome** (dev `/__ui`):
  - two header clicks put `sort=total&dir=descending` in the URL with `aria-sort="descending"`;
  - the status filter reached the URL and showed 6 matching; Back restored the previous URL and cleared the search box;
  - selecting a row makes select-all indeterminate; Next puts `page=1` in the URL;
  - the combobox chose "Home › Mugs" by keyboard; tree Left/Left/End/Enter worked;
  - a real upload of a PNG plus a `.txt` produced one thumbnail and an announced rejection;
  - no page overflow at 390 px (the table scrolls inside its region);
  - the last row's menu renders `fixed` and fully visible below the table, and closes on scroll;
  - no page errors.

## Limitations

- `TreeView` has no keyboard reordering. Category moves need a staff write API first (ADMIN-REQ admin-api-inventory §1), so it was left for TASK-007.
- `DataTable` uses no virtualization; pagination keeps pages small.
- `Combobox` supports a single selection only; multi-select (tags) would be a separate widget when needed.

