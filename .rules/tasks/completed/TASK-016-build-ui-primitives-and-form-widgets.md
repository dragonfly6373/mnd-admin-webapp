# TASK-016: Build UI primitives and form widgets (Plan 6, phase A)

- **Status:** Completed 2026-11-17.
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

## Implementation (2026-11-17)

- **Widgets** in `src/common/components/ui/`, exported from `index.js` (`@common/components/ui`):
  - **Actions:** `Button` (variants default / primary / action / danger, `icon`, `pending` + `pendingLabel` → disabled, `aria-busy`, spinner), `LinkButton`, `IconButton` (throws without `label`).
  - **Display:** `Badge`, `StatusBadge` (unknown statuses shown raw), `Alert` (`live` → alert or status role), `Card` (a region named by its title).
  - **Forms:** `Field` (render prop wiring id, `required`, `aria-invalid` and `aria-describedby` for error then help), `TextInput`, `TextArea`, `Select` (`options` or children), `Checkbox`, `Switch` (`role="switch"`), `RadioGroup` (fieldset, controlled or uncontrolled), `FormErrorSummary` (takes focus, links field errors to controls, ignores infrastructure errors), `FormActions`.
  - **Data display:** `KeyValueList` (dt/dd kept direct children for the grid), `MetricCard`, `Timeline`, `LinkTabs`, `Tabs` (APG automatic activation: arrows wrap and skip disabled tabs, Home/End, roving tabindex, panels stay mounted).
  - **Text:** `VisuallyHidden`, `MoneyText`, `QuantityText`, `DateText`.
- **Formatters** in `src/common/utils/format.js`: money and quantities use the store region (`vi-VN`: "1.200.000 ₫"); dates use the English UI (`en-GB`: "17 Nov 2026"); invalid input shows "—".
- **Styles** (both trees): `.button--icon`, `.form-actions` (sticky), tab styles for `role="tab"` buttons, `.mdi-spin` (motion token; stopped by reduced motion), centred `.empty-state` actions, the `loading` icon.
- **Adopted** in every existing screen, so there are no hand-written buttons, alerts or fields left outside `ui/`:
  - iam sign-in, MFA, device, invite and access-denied pages, the step-up dialog and the account menu (`CodeField` now wraps `Field`);
  - the shell's Menu toggle, the not-found and planned pages;
  - `ErrorState` and the toast dismiss button.
- **Test helper:** `axe-core` 4.14.0 (dev-only) through `src/common/testing/a11y.js` (`axeViolations`, WCAG 2.1 A/AA; colour contrast off in jsdom).
- **Review page:** the dev-only `/__ui` route (`src/app/pages/UiReviewPage.jsx`) shows every widget's states. It is public, exists only when `import.meta.env.DEV`, and is absent from production builds (verified: no chunk, no text).
- **Component reference:** gains specimens for icon and pending buttons, in-page tabs, the error summary and the form-actions bar.
- **Deviation from the plan:** the feedback components (`LoadingState`, `EmptyState`, `ErrorState`, `ErrorBoundary`) and `NotificationProvider` were **not moved**. They are re-exported from the `ui` barrel instead, which avoids churning every import for no behavioural gain.

## Verification (2026-11-17)

- **`npm run lint`:** 0 problems. **`npm test`:** 27 files, 218 passed. **`npm run build`:** passes; the `/__ui` page is not in `dist/`.
- **Widget tests** (`actions`, `display`, `forms`, `Tabs`, `format`, `a11y`):
  - every state; keyboard for `Tabs`; focus for `FormErrorSummary`; ARIA wiring for fields; an axe pass on each group;
  - `a11y.test.js` proves the helper reports real violations (`label`, `button-name`, `image-alt`).
- **`App.ui.test.jsx`:** the whole review page has no axe violations; the sample form's failed submit focuses the summary and marks the field invalid.
- **Mutation checks:** I broke five behaviours one at a time (disabled tabs not skipped, no roving tabindex, summary not focused, error not described, pending button clickable). Each made exactly its test fail, and every file was restored.
- **Existing app tests:** all still pass after adoption. The dev sign-in textarea's label now includes "(required)", and the shared helper matches it by pattern.
- **Chrome** (dev server, `/__ui`):
  - Right arrow twice from Summary lands on History, skipping the disabled tab;
  - submit focuses the summary;
  - no overflow at 390 px and no external requests (console: favicon 404 only);
  - the sticky bar sits at the form's end while scrolling;
  - empty-state actions are centred.

## Limitations

- `Switch` looks like a checkbox (native control with `role="switch"`). A track-and-thumb visual would need a new styled class; the static designs present it the same way.
- `MoneyText` assumes major units. Confirm the unit and precision when the first priced staff API lands (the backend's `decimal_digits` per currency).
- The locales are fixed (`vi-VN` numbers, `en-GB` dates) until store context (TASK-009) and any language setting exist.


## Bug fix: design twin `@use` (2026-12-03, run 21)

- **Bug:** `.rules/design/output/scss/styles.scss` line 1 had `@use "variable";`, but the twin's file is `variables.scss`, so `npm run design:build` failed (found by mnd-system-webapp run 2).
- **Fix (twin side):** line 1 is now `@use "variables";`, matching `layout.scss` in the twin. The design-sync test already maps `variable.scss`→`variables.scss` and normalizes `@use "variables?"`, so `src/styles/` keeps `variable` and both trees stay consistent. All other `@use` targets were checked against the files that exist in each tree. The generated `assets/css/styles.css` was regenerated (stale since the last twin edit).
- **Verified:** `npm run design:build` exit 0; `tests/styles/design-sync.test.js` 7/7; `npm run lint` clean; `npm run build` passes. Full suite: not run (scoped per testing plan).
- **Host evidence:** run 21 merged (orchestrator, 2026-12-03) at `5675e29` (session 13), host scoped gate green (`logs/host-gate-admin-scoped-5675e29.log` exit=0). `main` was later rewritten outside the sandbox (same trees, new ids): `main` = `sandbox/main` = `30c5d5d`.
