# TASK-006: Build responsive application shells

- **Status:** Backlog
- **Priority:** P1
- **Plan:** [Identity and application shell](../../plans/02-identity-and-application-shell.md)
- **Specification:** [Application shell and UI](../../specs/application-shell-and-ui.md)
- **Depends on:** [TASK-003](../completed/TASK-003-build-shared-api-and-test-foundations.md), [TASK-005](../completed/TASK-005-add-route-access-and-navigation-rules.md)

## Scope

Build root, operational, and settings shells; responsive navigation; page title/breadcrumb/action regions; and shared loading, empty, error, notification, and permission-denied UI.

## Acceptance criteria

- Shells render at approved routes and support narrow and wide viewports.
- Navigation and dialogs are keyboard-operable with visible focus and semantic labels.
- Reduced-motion behavior from the current starter is preserved.

## Carried over from TASK-005

- **Starting point.** `src/app/layouts/OperationalLayout.jsx` already has the operational and settings shells, following `.rules/design/output/components/page.html`: a sidebar built with `navigationFor()`, the header with `SessionMenu`, Suspense, and the route error boundary. Replace them with the full shells.
- **Narrow viewports.** The whole sidebar navigation currently stacks above the content (21 links before the page at 390 px). Add a collapsible or disclosure navigation on narrow screens.
- **Page title and breadcrumbs.** Use `handle.route` (the route-table entry) on each match.

