# Application Shell and UI

## Layouts

- Root authenticated shell: account/profile controls, active sales-channel context, currency display, global notifications, and page outlet.
- Operational shell: responsive navigation, page title/breadcrumbs, action area, filters, paginated content, and optional entity inspection drawer.
- Settings shell: grouped configuration forms, section navigation, and explicit save/cancel actions.

## Implemented shells (TASK-006, 2026-11-17)

- **Operational shell** (`src/app/layouts/OperationalLayout.jsx`), following `.rules/design/output/components/page.html`:
  - skip link and sidebar (brand, navigation from the route table);
  - header with the account menu;
  - page header: breadcrumbs, `h1` and an action area;
  - the page outlet, with a lazy-loading state and an in-shell error boundary.
- **Navigation:** below `$breakpoint-wide` (75rem) it is a disclosure behind a **Menu** button (`aria-expanded`/`aria-controls`). Escape returns focus to the button, and the menu closes after navigating. At wide widths the toggle is hidden and the navigation always shows.
- **Page chrome** (`@common/components/layout/PageChrome.jsx`): pages call `usePageTitle()` to replace the route title and use `<PageActions>` to place buttons in the header. `document.title` follows the title. After each in-app navigation, focus moves to the new `h1`.
- **Settings shell** (`SettingsLayout`): a settings section nav beside the page. Sticky save/cancel bars belong to the settings forms (`FormActions`). A form with unsaved changes guards navigation with `useUnsavedChanges(dirty)` and `<UnsavedChangesPrompt blocker>` (TASK-009).
- **Shared states:** `LoadingState`, `EmptyState` (heading level is configurable), `ErrorState`, `AccessDeniedPage`, plus toast notifications (`NotificationProvider` / `useNotify`). Success and info toasts dismiss themselves after 6 s; warning and danger toasts stay until dismissed.
- **Root-shell context.** The header shows the current store from `GET /iam/me` (TASK-020): its name, or a store switcher when the caller has several. There is no header sales-channel or currency context: staff APIs have no working channel or currency, only the store's defaults, which are edited on the Store settings page (TASK-009 D2). Feature lists filter by channel or currency where their APIs allow it. The account menu shows only the session end time, phone-verification status and sign out; `GET /iam/me` now also returns the email, which a later change can show.
- **Not built:** the entity inspection drawer (optional), filter bars and data tables. These arrive with the first domain that needs them (TASK-007+).

## Shared interaction patterns

The source proposes dense operational tables, filter/search controls, view presets, export controls, accessible dialogs/drawers, loading/error/empty states, and responsive navigation. Build reusable primitives only where requirements are genuinely shared; domain-specific workflow behavior remains inside feature modules.

## Accessibility and responsive behavior

Target WCAG 2.1 AA as a design/verification goal. Keyboard navigation, focus management, semantic labels, reduced-motion support, contrast, and narrow viewport behavior should be included in acceptance tests. The existing starter already respects reduced-motion preferences; preserve that behavior during replacement.

## Needs confirmation

- Product design tokens, visual references, supported viewport range, and data-grid behavior.
- Whether the proposed Tailwind/Headless UI stack is approved; no UI framework is currently installed.
- Notification persistence/delivery behavior and user-profile controls available from IAM.

## Acceptance criteria

- Each layout has a documented route boundary and keyboard-operable navigation.
- Shared loading, empty, error, and permission-denied states are consistent.
- Responsive and accessibility checks cover the shell and shared primitives.

## Source mapping

`CONTEXT.md` section 6 and current `src/App.jsx`/`src/style.css`.
