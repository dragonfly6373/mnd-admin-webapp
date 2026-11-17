# TASK-016: Build UI primitives and form widgets (Plan 6, phase A)

- **Status:** Backlog. Plan 6 waits for user approval.
- **Priority:** P1 (unblocked; every domain page depends on it)
- **Plan:** [Custom UI widget library](../../plans/06-custom-ui-widgets.md)
- **Decision:** [ADR-001](../../adr/ADR-001-ui-foundation-self-hosted-assets-custom-widgets.md)
- **Depends on:** [TASK-006](../completed/TASK-006-build-responsive-application-shells.md)

## Scope

Phase A of Plan 6:
- `Button`, `IconButton`, `Badge`/`StatusBadge`, `Alert`, `Card`;
- form widgets: `Field`, `TextInput`, `TextArea`, `Select`, `Checkbox`, `RadioGroup`, `Switch`, `FormErrorSummary`, `FormActions`;
- display widgets: `KeyValueList`, `MetricCard`, `Timeline`, `Tabs` (link and in-page);
- `VisuallyHidden`, and `MoneyText`/`QuantityText`/`DateText` with formatters.

Move the existing feedback components under `ui/` and keep their public paths re-exported. Adopt the widgets in the existing iam and shell screens.

## Acceptance criteria

- Each widget renders the shared classes only (no inline visual styles or literals), with every state tested, including keyboard for `Tabs` (APG Tabs).
- Form widgets wire label, help and error through `aria-describedby`, and `FormErrorSummary` maps `ApiRequestError` field errors to links that move focus.
- Existing screens use the widgets instead of ad-hoc markup; lint, tests, build and the design-sync test pass.
