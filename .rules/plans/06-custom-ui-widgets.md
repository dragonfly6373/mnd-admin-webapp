# Plan 6: Custom UI Widget Library

- **Status:** Approved 2026-11-17, including the axe-core test helper and the dev-only `/__ui` review page. **Phases A and B complete** (TASK-016, TASK-017); phase C (TASK-018) is next.
- **Decision record:** [ADR-001](../adr/ADR-001-ui-foundation-self-hosted-assets-custom-widgets.md). No Tailwind and no external UI component library; every widget is ours.
- **Visual spec:** `.rules/design/output/components/page.html` (component reference) and the 37 static pages (Design Plan 3), themed by Design Plan 4.
- **Tasks:** [TASK-016](../tasks/completed/TASK-016-build-ui-primitives-and-form-widgets.md) (phase A), [TASK-017](../tasks/completed/TASK-017-build-overlay-and-menu-widgets.md) (phase B), [TASK-018](../tasks/backlog/TASK-018-build-data-widgets.md) (phase C).

## Outcome

A small, accessible React widget set in `src/common/components/ui/`. It covers everything the designed screens use, so domain features (TASK-007 to TASK-013) compose pages from it instead of writing ad-hoc markup. None of it needs the backend, so it can be built while domain work is blocked.

## Principles

1. **Native first.** Use `<button>`, `<a>`, `<input>`, `<select>`, `<dialog>`, `<details>` and `<input type="date">` wherever they meet the need. Build a custom pattern only when there is no native equivalent (tabs, menu, combobox, tree, sortable table), and then follow the matching [WAI-ARIA Authoring Practices](https://www.w3.org/WAI/ARIA/apg/patterns/) pattern exactly.
2. **Styling stays in the shared stylesheet.** Widgets render the existing semantic classes (`button`, `field`, `badge`, `data-table`, and so on) and never import CSS, use inline visual styles, or contain colour or size literals (RULES §6). A new visual needs a new class or token in `src/styles/` **and** a specimen in the component reference page, mirrored to the design tree (the sync test enforces this).
3. **Predictable API.**
   - Props follow the underlying element; extra props pass through.
   - `ref` is a normal prop (React 19).
   - Every stateful widget can be controlled or uncontrolled, with the `value`/`defaultValue`/`onChange` naming used by React DOM.
   - Children compose, rather than configuration objects, except for data tables.
4. **Accessibility is the definition of done.** Every widget needs:
   - **Labels:** an accessible name;
   - **Focus:** a visible focus style (the shared ring) and correct focus management;
   - **Keyboard:** the full keyboard behaviour of its APG pattern;
   - **Form wiring:** `aria-describedby` for help and errors;
   - **Status:** no colour-only meaning;
   - **Motion:** reduced motion respected.
5. **Icons** come only through `<Icon>` (MDI webfont, ADR-001). An icon-only control requires `label`.
6. **No domain logic.** Widgets stay generic. Domain compositions (for example the variant matrix and stock adjustment form) live in their feature folders.

## Inventory

Status: **✓** exists today, **◐** exists but needs extracting or generalizing, **○** to build.

### Phase A: primitives and forms ([TASK-016](../tasks/completed/TASK-016-build-ui-primitives-and-form-widgets.md))

| Widget | Status | Notes / design source |
| --- | --- | --- |
| `Icon` | ✓ | `common/components/ui/Icon.jsx` |
| `Button` | ✓ | Variants primary / default / action / danger; `icon`; `pending` (disabled, with label text, `aria-busy`); link variant (`as="a"` / router `Link`) |
| `IconButton` | ✓ | Required `label`; optional tooltip text |
| `Badge` / `StatusBadge` | ✓ | Tones info / success / warning / danger; `StatusBadge` maps a domain status to tone **and** text |
| `Alert` | ✓ | Tones, optional title and actions; `role="alert"` only for errors that appear after an action |
| `Card` | ✓ | Optional actions slot |
| `Field` | ✓ | Wires label, help and error via `aria-describedby`; generalizes iam `CodeField` |
| `TextInput`, `TextArea`, `Select`, `Checkbox`, `RadioGroup`, `Switch` | ✓ | Native controls; `Switch` is a checkbox with `role="switch"`; `RadioGroup` is a fieldset with legend |
| `FormErrorSummary` | ✓ | Lists `ApiRequestError.fieldErrors` / `formErrors` with links to fields; takes focus after a failed submit |
| `FormActions` | ✓ | Save/Cancel bar, sticky in the settings shell (Design Plan 3 settings pages) |
| `KeyValueList`, `MetricCard`, `Timeline` | ✓ | `key-value` (+ `--totals`), `metric-value` card, `timeline` |
| `Tabs` | ✓ | Two modes: **link tabs** (navigation, `aria-current`) and **in-page tabs** (APG Tabs: arrow keys, Home/End, roving tabindex) |
| `LoadingState`, `EmptyState`, `ErrorState`, `ErrorBoundary` | ✓ | Kept in `feedback/`, re-exported from the `ui` barrel (TASK-016) |
| `VisuallyHidden` | ✓ | Wraps `.visually-hidden` |
| `MoneyText`, `QuantityText`, `DateText` | ✓ | `Intl` formatting with the store currency's `decimal_digits` (VND 0, USD 2); tabular numbers. Pure formatters live in `common/utils/format.js` |

### Phase B: overlays, menus and feedback ([TASK-017](../tasks/completed/TASK-017-build-overlay-and-menu-widgets.md))

| Widget | Status | Notes |
| --- | --- | --- |
| `Dialog` | ✓ | Native `<dialog>` with `showModal()`; extracted from iam `StepUpDialog`. Focus goes to the first field or the title, returns to the opener on close; Escape closes |
| `ConfirmDialog` | ✓ | Title, consequence text, a destructive action named for the action ("Cancel order", not "OK") |
| `Drawer` | ✓ | Side sheet built on `<dialog>` (inspection, stock adjustment, pick and pack); the `drawer` class gains a fixed variant |
| `Disclosure` / `Popover` | ✓ | Extracted from `AccountMenu`: `aria-expanded`/`aria-controls`, Escape returns focus, closes on a click outside |
| `MenuButton` | ✓ | APG Menu Button (row actions "⋮"): arrow keys, Home/End, type-ahead, Escape |
| `Tooltip` | ✓ | Supplementary text only, never the sole label; shown on hover **and** focus; dismissible with Escape |
| `Toast` | ✓ | `NotificationProvider` / `useNotify` (kept in `notifications/`, re-exported from `ui`) |
| `Spinner` / `ProgressBar` | ✓ | Only where a determinate value exists; otherwise `LoadingState` |

### Phase C: data widgets ([TASK-018](../tasks/backlog/TASK-018-build-data-widgets.md))

| Widget | Status | Notes |
| --- | --- | --- |
| `DataTable` | ○ | Column definitions; caption; sortable headers as buttons with `aria-sort`; row selection with a tri-state select-all; row action menu; loading / empty / error rows; horizontal scroll region; optional sticky header. Rendering only: data comes from TanStack Query in features |
| `Pagination` | ○ | Driven by the API `meta` (`total`, `page`, `limit`); page-size select; "Showing 1–20 of 57" |
| `FilterBar` | ○ | Search, filter selects and active-filter chips; state synced to the URL query (React Router) so filters survive reload and sharing |
| `SearchInput` | ○ | Debounced; clear button with a label |
| `DateRangeField` | ○ | Two native date inputs with validation |
| `Combobox` | ○ | APG Combobox (list autocomplete) for category, tag and customer pickers; async options through a feature hook |
| `TreeView` | ○ | APG Tree View for the category hierarchy: arrow keys, expand/collapse, `aria-level`. Reordering by keyboard first; drag-and-drop only as an enhancement |
| `FileDrop` / `MediaGrid` | ○ | Keyboard-operable file input plus drop zone; preview tiles; upload transport belongs to features once the backend defines it |

### Out of scope

Rich-text editor, charts, calendar date picker (native date input instead), virtualized lists (until a list exceeds pagination), drag-and-drop page builders. Each would need its own decision.

## Working method per widget

1. **Spec:** API and states, written as the component's JSDoc header; the APG pattern link for complex widgets.
2. **Styles:** reuse existing classes; add any new class or token to both SCSS trees and a specimen to `components/page.html` (via the design generator or by hand).
3. **Component:** in `src/common/components/ui/`, exported through `src/common/components/ui/index.js` (an internal barrel; `common/` is not a feature, so other layers import it by path).
4. **Tests** (Vitest + Testing Library): rendering, every state, keyboard interaction, ARIA attributes and focus movement. A mutation check (break one behaviour, see the test fail) for each complex widget.
5. **Adopt:** replace the ad-hoc markup in existing screens (iam pages, shell) when the widget lands, so there is one implementation.
6. **Review page (proposed):** a dev-only `/__ui` route that renders each widget's states, for review in the real app. It is not in production builds.

## Sequencing

- **Phase A first:** every page uses it; it unblocks clean domain pages as soon as any staff API lands.
- **Phase B next:** the confirmations and drawers designed for orders, payments and inventory.
- **Phase C:** `DataTable`, `Pagination` and `FilterBar` first (every list page), then `Combobox`, `TreeView` and `FileDrop` when catalog work (TASK-007) starts.
- Phases B and C can overlap once phase A's `Button`, `Field` and `Icon` are stable.

## Acceptance (whole plan)

- Every widget in the inventory exists, with its states and keyboard behaviour tested; complex widgets follow their APG pattern.
- The existing screens use the widgets (no duplicate implementations of buttons, fields, dialogs or menus).
- There are no imports of UI or CSS frameworks; a lint rule (`no-restricted-imports`) blocks the common ones.
- `npm run lint`, `npm test` and `npm run build` pass; the design-sync test passes; the component reference page shows every new visual.

## Open questions

- **Automated accessibility checks:** add a dev-only checker (`axe-core` through a Vitest helper) to catch missing names and roles? It is a test tool, not a UI library, but still a dependency.
- **The `/__ui` review route:** wanted, or are the static component reference and tests enough?
- **Dark mode:** not planned; the sample theme is light with a dark sidebar.
