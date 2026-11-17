# TASK-017: Build overlay and menu widgets (Plan 6, phase B)

- **Status:** Completed 2026-11-17.
- **Priority:** P2
- **Plan:** [Custom UI widget library](../../plans/06-custom-ui-widgets.md)
- **Depends on:** [TASK-016](../completed/TASK-016-build-ui-primitives-and-form-widgets.md) (`Button`, `Icon`, `Field`)

## Scope

Phase B of Plan 6: `Dialog` (extracted from the step-up dialog), `ConfirmDialog`, `Drawer`, `Disclosure`/`Popover` (extracted from `AccountMenu`), `MenuButton` (APG), `Tooltip`, and `Spinner`/`ProgressBar` where determinate. Move the toast provider under `ui/`.

## Acceptance criteria

- **Focus:** dialogs and drawers move focus in on open and return it to the opener on close; Escape closes them.
- **Menus:** `MenuButton` supports the arrow keys, Home/End, type-ahead and Escape.
- **Tooltips:** never the only label; shown on hover and focus.
- **Tests:** keyboard and focus behaviour are tested, with a mutation check for each complex widget.
- **Adoption:** the step-up dialog and account menu use the new widgets.

## Implementation (2026-11-17)

- **`Dialog`** (`ui/Dialog.jsx`): native `<dialog>` + `showModal()`, falling back to the `open` attribute where unsupported (jsdom). It is mounted only while open; closing is the parent's decision through `onClose(reason)` (`escape` / `backdrop` / `close-button`).
  - **Focus in:** `initialFocusRef` → `[data-autofocus]` → an element React already focused → the first focusable → the dialog itself. React's `autoFocus` is unreliable inside a not-yet-shown native dialog, hence `data-autofocus`.
  - **Focus out:** returns to the opener on close.
  - **Escape:** handled on `keydown` and on the native `cancel` event, so the browser never closes it behind React.
  - **`Drawer`:** a full-height side sheet (`dialog--drawer`) that closes on a backdrop click.
- **`ConfirmDialog`:** names the action, states the consequence, starts focus on Cancel, and cannot be dismissed or confirmed twice while `pending`.
- **`Popover`:** disclosure (`aria-expanded`/`aria-controls`); Escape returns focus, a press outside closes it, and function children receive `close`.
- **`MenuButton`:** APG menu button. ArrowDown/Up open on the first/last item; Enter/Space use native activation; arrows wrap; Home/End; type-ahead; Escape returns focus; Tab and outside presses close; disabled items stay focusable (`aria-disabled`) but do nothing; a `danger` tone; an icon-only variant requires a label.
- **`Tooltip`:** adds `aria-describedby` to its child (never the only label); shows on hover and focus; Escape hides it; it sits inside its anchor so it stays open while hovered (WCAG 1.4.13).
- **`Spinner`** (labelled status) and **`ProgressBar`** (labelled native `<progress>` with value text).
- **Styles** (both trees):
  - tokens `--drawer-width`, `--menu-min-width`, `--tooltip-width`;
  - `.dialog-header`, `.dialog--drawer`, `.menu`, `.menu-item` (with `--danger` and `aria-disabled` states), `.tooltip-anchor`, `.tooltip`, `progress`;
  - `.dialog { margin: auto }`, which keeps dialogs centred when rendered inside a `.stack`.
- **Adopted:** the step-up dialog now uses `Dialog` (Escape is ignored while a request is in flight), and the account menu uses `Popover`. The `/__ui` page shows all of them, and the component reference has menu, tooltip and progress specimens.

## Verification (2026-11-17)

- **`npm run lint`:** 0 problems. **`npm test`:** 29 files, 234 passed. **`npm run build`:** passes; `/__ui` is still absent from `dist/`.
- **`overlays.test.jsx` and `menus.test.jsx`:**
  - rendering, naming and description;
  - focus in, focus return, parent-controlled close, `data-autofocus`, backdrop rules;
  - confirm safety and the pending lock;
  - popover dismissal;
  - the full menu keyboard model, disabled items and Tab/outside closing;
  - tooltip show/hide/Escape;
  - spinner/progress names;
  - axe passes on each.
- **Mutation checks:** I broke five behaviours one at a time (no focus return, confirm focusing the destructive button, disabled menu items running, Escape in the menu not returning focus, tooltip ignoring Escape). Each was caught; every file was restored.
- **Chrome** (dev `/__ui`):
  - the dialog is `:modal`; first focus is the `data-autofocus` field;
  - Tab cycles Close → field → Save → Cancel and otherwise only reaches the browser UI (`body`), never page content;
  - native Escape closes it and focus returns to "Open dialog";
  - the drawer closes on a backdrop click; confirm starts on Cancel;
  - Space opens the menu on its first item without re-closing; arrows and Enter activate and return focus;
  - the tooltip shows on focus and hides on Escape;
  - dialogs are centred (equal margins); the drawer is full height at the end edge (full width at 390 px, no overflow); no page errors.
- **Bug found and fixed in the browser:** dialogs rendered inside a `.stack` lost their vertical centring.

## Limitations

- In jsdom (no `showModal`), the background is not inert; that behaviour is verified only in Chrome.
- `Tooltip` places itself above its anchor only, with no collision detection; avoid it near the top edge until a positioning need appears.

