# TASK-006: Build responsive application shells

- **Status:** Completed 2026-11-17. All acceptance criteria are met and tested. Root-shell store/channel/currency context is deferred to TASK-009 (see Limitations).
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

## Implementation (2026-11-17)

- **Shells (`src/app/layouts/OperationalLayout.jsx`).**
  - **Operational shell:** follows the design's `page.html` structure. The sidebar holds the brand, a **Menu** disclosure toggle and the navigation; each nav section is a labelled list. `app-main` holds the header with `AccountMenu` (from iam) and a marked slot for TASK-009 context. `main` holds `PageHeader` (breadcrumbs, `h1`, action area), Suspense with `LoadingState`, and the outlet.
  - **Settings shell:** a section nav beside the page.
- **Router.** A pathless error boundary inside the shell keeps navigation usable when a page fails. A separate `RootErrorPage` covers failures outside the shell. Unknown paths get the title "Page not found".
- **`src/app/routes/breadcrumbs.js`.** Builds section › ancestors › current from the route table, filling in params. It omits a trail that would only repeat the title.
- **`common/components`.**
  - `feedback/LoadingState.jsx` and `feedback/EmptyState.jsx`.
  - `notifications/NotificationProvider.jsx`: `useNotify`, a polite live region, `role="alert"` for danger, at most 5 toasts.
  - `layout/PageChrome.jsx`: `usePageTitle` and `PageActions` (a portal).
- **iam.** `AccountMenu` replaces `SessionMenu`: a disclosure showing the session end time, the phone notice and sign out; it closes on Escape (focus returns) and on a click outside. `AccessDeniedPage` uses `EmptyState`. Accepting an invite shows a success toast (`acceptInvite()` now returns a boolean).
- **Pages.** `PlannedPage`, `UnavailablePage` and `NotFoundPage` render under the shell's `h1` (level-2 states).
- **Styles, kept in sync in `src/styles/` and `.rules/design/output/scss/`.**
  - Tokens `--popover-width` and `--toast-width`.
  - Layout: `.app-sidebar-header`, `.app-nav`/`--open`, the wide-screen toggle hiding, and `grid-template-rows: auto 1fr` on narrow screens so the sidebar bar doesn't stretch.
  - Components: `.disclosure`, `.disclosure-panel`, `.toast-region`, `.toast`.
- **Rules and spec.** RULES §8 now has "Pages in the shell", and the Application shell spec has "Implemented shells".

## Verification (2026-11-17)

- **`npm run lint`:** 0 problems.
- **`npm test`:** 18 files, 168 tests passed.
  - `App.shell.test.jsx` (9):
    - the toggle's `aria-expanded`/`aria-controls`, and the menu closing after navigation;
    - Escape returning focus to the toggle;
    - labelled nav lists;
    - title, breadcrumb links, `aria-current` and `document.title`;
    - focus moves to the new `h1` after navigation but not on first render;
    - `usePageTitle` and `PageActions`;
    - not-found and the in-shell error;
    - the account menu (Escape returns focus, click outside closes);
    - the invite toast surviving the redirect.
  - `breadcrumbs.test.js` (4) and `NotificationProvider.test.jsx` (4).
  - `tests/styles/reduced-motion.test.js` (3): compiles `style.scss` and checks the global `prefers-reduced-motion` override, that every transition uses `--motion-duration`, and the focus ring.
- **Mutation checks:** I broke five behaviours one at a time (focus after navigation, menu closing on navigation, Escape in the nav, account-menu outside click, the in-shell error boundary). Each was caught; every file was restored.
- **`npm run build`:** passes, with no Sass warnings. `design:build` also passes.
- **Browser (headless Chrome, dev server with StrictMode, stub backend):**
  - **390 px:** the nav is hidden behind Menu; Enter opens it, Tab moves into it, and Escape closes it and focuses Menu. No horizontal overflow, also at 320 px.
  - **1280 px:** the nav always shows, the toggle is hidden, and the account panel stays inside the viewport.
  - Reduced-motion emulation sets the transitions to 0.01 ms (0.15 s normally).
  - Console: only `favicon.ico` 404s.
  - The first pass found three bugs, now fixed and re-verified: the toggle stayed visible on desktop (`.button` won the cascade), the narrow sidebar stretched to fill the screen, and StrictMode's re-run effects moved focus to the `h1` right after sign-in.

## Limitations and follow-ups

- **Root-shell context.** The sales-channel selector and currency display are not built: sales channels are secret-key-only, and store context belongs to TASK-009, which should fill the header slot in `OperationalLayout`.
- **Profile.** The account menu has no name or email until `GET /iam/me` exists.
- **Not built yet.** The inspection drawer, filter bar, dense data table and pagination primitives come with the first domain task that needs them (TASK-007).
- ~~**Long desktop sidebar.** It is not sticky (21 links); revisit once real navigation density is known.~~ Resolved 2026-11-17 by the Design Plan 4 theme: on wide screens the sidebar is sticky and scrolls on its own, and the header is sticky.
- **No favicon.** There is no app favicon (the only console noise). A brand asset is needed.

