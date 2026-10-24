# Application Shell and UI

## Layouts

- Root authenticated shell: account/profile controls, active sales-channel context, currency display, global notifications, and page outlet.
- Operational shell: responsive navigation, page title/breadcrumbs, action area, filters, paginated content, and optional entity inspection drawer.
- Settings shell: grouped configuration forms, section navigation, and explicit save/cancel actions.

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
