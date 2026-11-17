# TASK-017: Build overlay and menu widgets (Plan 6, phase B)

- **Status:** Backlog (Plan 6 approved 2026-11-17).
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
