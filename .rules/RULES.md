# Project Continuity & Agent Governance: Admin Web App

## 1. Project Charter
* **Base Directory:** `.rules`
* **Core Goal:** adding more description
* **Invariants & Non-Goals:**
  * **Invariants:**
    - All app styling goes through the shared SCSS foundation in `src/styles/` (see §6). No other global stylesheets.
    - `.rules/backend-api/` is read-only API documentation. The only writable location is `.rules/backend-api/input/`, which is for new request files only (see §7).
  * **Non-Goals:**
    - adding more description
    - **Scope rule (user decision 2026-12-03, ADR-002 B):** NEW platform operations (security/IAM administration, audit, platform configuration, health, outbox operations, cross-domain recovery) are built in mnd-system-webapp, not here, unless the user decides otherwise. The platform screens that already exist in this app stay here unchanged. TASK-035 (platform MFA reset) and TASK-036 (client provisioning) moved there.
* **Ultimate Success Criteria:**
  - adding more description

## 2. External Referenced Resources & Local Paths
- `.rules/backend-api/` → symlink to `../mnd-store-api/.rules/`, the backend (`mnd-store-api`) continuity docs. Read-only except `input/` (see §7).

## 3. Source-Verified Repository Structure
* adding more description

### Runtime and Security Facts
* adding more description
* **Saved list views (TASK-037, first slice).** A list screen that should remember its filters renders `<SavedViewControls entity="…" current isDefault onApply />` (`@common/components/ui`, backed by `useSavedView` and `/system/ui/views/{entity}`). It applies a saved view once, only when the URL has no filter; a failed read hides the controls. Lists that save only some filters (orders, returns, products, customers, chat reports, bookings, fulfillments) keep a constant `SAVED_KEYS` and use `pickFilters` / `useApplySavedFilters` (`@common/hooks/useSavedFilterKeys.js`); every e2e spec that opens such a list stubs the read with `noSavedView(backend, entity)`. Errors: branch on HTTP status, never on `VALIDATION_ERROR` for 401/403 (the backend switches to `UNAUTHORIZED`/`FORBIDDEN` at the IAM cutover).
* **Return shipments (TASK-041).** `ReturnShipments.jsx` on `/returns/:id` lists the shipments (`order.read`) and records one (`order.manage`, open return only). The backend dedupes only by tracking code, so after an unknown outcome a resend is offered only when the body has one; otherwise reload the list first. A replay answers like a fresh record: say "Already recorded" when the answer's `id` is already in the list.
* **Server-confirmed cumulative writes (TASK-038).** The returns inspection (`ReturnInspectionForm.jsx`, `return-copy.js`) validates totals against the stored values (the minimum), asks a consequence confirmation, awaits the backend answer and replaces the cached detail with it (`useReturnAction`); a 404/409 refreshes and toasts the backend message; an unknown outcome offers "Send again" (the server applies the same totals once). Refusals are branched on the stable `errors[].reason` code (`RETURN_REASON_COPY`, unknown code falls back to the backend message), never on message text. When a route is removed or renamed, `grep -rn "<old path>" src e2e` and fix the tests in the same commit.
* **Platform operations screens (TASK-013).** `src/features/system/` holds read-only and operator views, each behind its own platform code (`Access.platform(...)` in `route-table.js`, a `useCan…` hook in the page, no request without the code): workflows (`platform.workflows.read` OR `operate` open the list, run and dashboard section; Resume/Cancel need `operate`, user decision 2026-12-04 follow-up 5), chat reports (`platform.chat.moderate`, TASK-039: `ChatResolveDialog.jsx` is the server-confirmed resolve pattern with a note), notifications (`platform.notifications.read`), search indexes (`platform.search.read`; the last two are store ASSUMPTIONs). The home page (`DashboardPage`) shows one block per section the summary returns. No interval polling: 30 s stale time plus refetch on focus. Do not add retry, reindex or moderation controls until the store builds them.
* **Platform roles (TASK-032).** `/system/roles[/:roleId]` in `src/features/system/` (`platform-role-api.js`, `usePlatformRoles.js`), gated by `platform.roles.grant` (also the code the list route needs). Paths are the same in store-api and mnd-iam-api, so there is one client and one base URL (decision 25). Grant and revoke go through `useRoleAssignment` (`withStepUp`, `PLATFORM_ROLE_CHANGE`, target `<roleId>:<userId>`); a removal is confirmed first. The permission editor (`RolePermissionEditor`, step-up target `<roleId>:<code>`) and `/system/roles/audit` call mnd-iam-api only routes, so they sit behind ONE switch, `iamRoutesLive()` in `src/common/config/env.js` (`VITE_IAM_ROUTES_LIVE`, default off; the e2e dev server turns it on). Off = no control, no link, no request. Never call a route that exists only in mnd-iam-api without that switch.
* **Production image (TASK-021).** `Dockerfile` builds the app and serves `dist/` from unprivileged nginx (uid 101) on `:8080`; `nginx/default.conf` is the site. The image serves static files only: `/api` is same-origin and the gateway in front of it routes it (backend ADR-040 D5), so never add a backend proxy or backend address to nginx. `VITE_*` values are build arguments, one image per environment, and all of them are public. Never pass a secret as a build argument. A new client route needs no nginx change, because every non-file path gets `index.html`. A new top-level folder that the build does not need goes in `.dockerignore`. `/healthz` is the health check.

## 4. Continuity File Structure & Operating Protocols
The `.rules/` topology is structured as follows:
- `adr/`: Architectural Decision Records documenting significant, durable architectural choices.
- `specs/`: Technical specifications for protocol formats, message schemas, and agent interfaces.
- `plans/`: Strategic roadmaps, phased integration plans, and milestone documentation.
- `tasks/`: Task lifecycle directories:
  - `tasks/backlog/`: Tasks not yet selected for execution.
  - `tasks/active/`: Tasks currently being executed.
  - `tasks/completed/`: Completed tasks archived for auditing.
- `backend-api/`: **Read-only** backend API documentation (symlink to the `mnd-store-api` repo's `.rules/`). See §7.
  - `backend-api/input/`: The only writable backend folder. Add new request files here to ask for API changes or new endpoints.
- `local.env`: Gitignored machine-local environment variables and API keys.
- `RULES.md`: Canonical project charter and session startup rules.

## 5. Session Bootstrapping & Agent Workflow
Run each work session as a continuity cycle. On both startup and resume:

1. **Rebuild context.** Read this file, relevant plans in `.rules/plans/`, task files in `.rules/tasks/`, and any applicable records in `.rules/adr/` and `.rules/specs/`. Check the repository state and current task notes before editing so existing work is preserved.
2. **Sort and select work.** Review tasks in `active/` first, then consider the plan and `backlog/`. Order candidate work by explicit priority, dependencies, impact, and readiness. Briefly show the proposed order. If the order or next task is not already clear, offer a simple choice (for example, “A: continue the active task; B: start the next task”) and wait for the user’s selection before changing task scope. If there is one clearly active task, proceed with it and state that choice.
3. **Process one task at a time.** Follow the selected task’s scope and acceptance criteria. Update its task file as work progresses, recording meaningful decisions, blockers, and remaining work. Do not silently expand scope; raise conflicts or missing requirements for a focused decision.
4. **Verify before completion.** Run the most relevant available checks against the task’s acceptance criteria. Fix issues caused by the change and rerun the focused checks. If verification is blocked or incomplete, record the evidence and limitation, and keep the task active rather than calling it complete.
5. **Update task status.** Move or mark the task `completed/` only after its criteria are met and verification succeeds. Otherwise leave it in `active/` with a concise status and next action. Preserve task history and do not overwrite user changes.
6. **Update supporting documents when needed.** Revise plans, specifications, or ADRs when implementation changes their assumptions, architecture, interfaces, or operational guidance. Avoid documentation churn when the task does not change those facts.
7. **Update this file after each implemented task.** When a task adds or changes a convention that later tasks must follow (an access rule, a shared widget or style, a data or error convention, a test helper), record it in the matching section of this file before committing. Keep entries short and point to the code that shows the pattern.
8. **Commit locally; never push.** Once verification passes, commit the task's changes (code, tests, task file, plans/specs and this file) in one commit on the current branch, with a Conventional Commits message: `type(scope): summary (TASK-NNN)` (types `feat`, `fix`, `test`, `docs`, `refactor`, `chore`; scope = the feature or layer), a body listing what changed and any follow-up `ADMIN-REQ`. Show the user the message. **Never push to a remote** (no `git push`, no force push, no PR) unless the user asks for that push explicitly.
9. **Close the cycle.** Summarize what changed, what was verified, and any blockers. Recommend the next task from the sorted list and identify the smallest useful next action; ask the user to choose when the next priority is ambiguous.

At the start of a cycle, do not treat an empty task folder as permission to invent requirements. If there are no actionable tasks, report that and suggest a concise next step for the user to approve.

## 6. Styling Rules (Mandatory)
These rules are mandatory for every developer and agent working on the React app. Do not bypass them.

### Default stylesheet files
The app's default styling comes from these files in `src/styles/`. The visual theme (colours, type, density) follows `.rules/design/04-storefront-theme.md`; change it there and in the tokens together.

| File | Owns |
| --- | --- |
| `src/styles/variable.scss` | Design tokens only: CSS custom properties on `:root` (colors, typography, spacing, borders, radii, shadows, layers, widths, motion) and Sass breakpoint variables (`$breakpoint-medium`, `$breakpoint-wide`). |
| `src/styles/layout.scss` | Page structure: `app-shell`, `app-sidebar`, `app-main`, `app-header`, `page-content`, `page-header`, `page-actions`, `content-grid`, `form-grid`, `settings-layout`, `auth-layout`, `stack`, and their responsive breakpoints. |
| `src/styles/style.scss` | The single entry point. Loads `variable` and `layout` via `@use`, then defines the reset/base, typography, components (`card`, `button`, `field`, `badge`, `alert`, `data-table`, `pagination`, `timeline`, etc.), states, and small utilities. |
| `src/styles/fonts.scss` | `@font-face` rules for the self-hosted Inter and Material Design Icons fonts (ADR-001). Binaries and licences live in `src/styles/fonts/`. |
| `src/styles/icons.scss` | The `.mdi` icon base and one class per icon listed in `$used`, looked up in `src/styles/vendor/mdi-icons.scss` (vendored data). Unknown names fail the build. |

`style.scss` is imported exactly once, in `src/main.jsx` (`import './styles/style.scss';`). No component or page imports a stylesheet of its own.

### Rules
1. **Use existing classes first.** Build UI from the classes in `layout.scss` and `style.scss`. Check them before writing new CSS.
2. **Use tokens, not literals.** Colors, spacing, font sizes, radii, shadows, z-index, and durations come from `var(--…)` tokens in `variable.scss`. Hardcoded hex/rgb colors, px/rem spacing, or z-index numbers in components are not allowed. If no token fits, add one to `variable.scss`.
3. **Put new styles in the right file.** New tokens go in `variable.scss`; new structural/layout classes go in `layout.scss`; new components, states, and utilities go in `style.scss`. Do not create other global stylesheets, per-page `.css`/`.scss` files, or CSS-in-JS.
4. **No inline styles.** Do not use the `style={{…}}` prop for visual styling. The only exception is a value computed at runtime (e.g., a progress width), and it must still reference a token where one applies.
5. **Use Sass modules.** Use `@use`/`@forward`, never `@import`. Media queries use the Sass breakpoint variables from `variable.scss` (e.g., `@media (min-width: tokens.$breakpoint-medium)`), not new magic numbers.
6. **Naming.** Plain, semantic class names in kebab-case; modifiers use `--` (e.g., `button--primary`, `badge--warning`). No component-scoped hashes.
7. **Accessibility is part of the style.** Keep the shared `:focus-visible` ring, reduced-motion support, and non-color-only state indicators. Never remove focus outlines.
8. **Stay in sync with the design track.** `src/styles/` and `.rules/design/output/scss/` must be identical (the only differences are the file names `variable(s).scss` and `style(s).scss`). `tests/styles/design-sync.test.js` enforces this. Run `npm run design:build` after changes; it also copies the fonts. After any change under `src/styles/` (icons included: a new name in `$used` counts), run `npm run design:build`, copy each changed file to `.rules/design/output/scss/`, and run `npx vitest run tests/styles/design-sync.test.js` before committing.
9. **No CSS or UI frameworks, no CDNs (ADR-001).** Do not use Tailwind or any other utility framework, or any external UI component library; `npm run lint` rejects their imports. Fonts and icons are self-hosted; never load anything from Google Fonts or another CDN.
10. **Icons.** Use only the Material Design Icons webfont: `<Icon name>` in React, or `<span class="mdi mdi-name" aria-hidden="true">` in static HTML. To use a new icon, add its name to `$used` in `icons.scss`. Decorative icons are hidden from assistive technology; an icon-only control needs a text label.

### Review checklist
A UI change is not complete until:
- It adds no new stylesheet files outside `src/styles/` and no inline visual styles.
- Every new color/spacing/size value is a token from `variable.scss`.
- `npm run build` succeeds without Sass errors or deprecation warnings.

## 7. Backend API Documentation (Read-Only)
`.rules/backend-api/` is a symlink to `mnd-store-api/.rules/`. Anything written there goes straight into the backend repository. Use it as the reference for the APIs the admin app calls.

### What is in it
| Path | Use it for |
| --- | --- |
| `RULES.md` | Backend charter, module boundaries, and conventions. |
| `adr/` (start with `INDEX.md`, `QUICK-REFERENCE.md`) | Accepted backend architecture decisions. |
| `docs/` | Module SADs, workflows, and the database schema specification. |
| `plans/`, `tasks/` | Backend roadmap and implementation status; use these to see whether an endpoint is built or only planned. |
| `examples/` | Reference request and response examples. |
| `input/` | Proposals and change requests sent *to* the backend. **The only writable folder.** |

### Read-only rule
1. Do not create, edit, rename, move, or delete anything under `.rules/backend-api/` except new files in `.rules/backend-api/input/`.
2. In `input/`, only add new files that this project writes. Do not edit or delete existing input files that the backend or other clients wrote, and do not edit our own files after the backend has started reviewing them. To change a request, write a new file that references the earlier one.
3. If the backend docs look wrong, incomplete, or don't match observed API behavior, do not fix them here. Write a request file in `input/` instead.
4. Do not copy backend docs into this repo. Link to them by relative path (e.g., `.rules/backend-api/adr/028-store-scoped-rbac.md`) so there is a single source of truth.

### Source of truth for API contracts
- An endpoint, field, role, or behavior is available only if accepted backend docs (`adr/`, `docs/`, `examples/`) or implemented backend tasks describe it. Files in `input/` are proposals, not contracts, including the ones we write.
- Do not implement admin features against a requested API as if it exists. Until the backend accepts and documents it, build behind a mock or adapter that is clearly marked as provisional, and note the dependency in the relevant task file.
- The backend reviews each `input/` file, records the outcome (adopted, deferred, or not adopted) in an ADR, and may then delete the file (see `adr/016-input-proposal-disposition.md`). If a request file has disappeared, look for its outcome in `adr/INDEX.md` before writing a new one.

### Writing a request file
Create one file per request in `.rules/backend-api/input/`:

- **Filename:** `ADMIN-REQ-<YYYY-MM-DD>-<kebab-case-summary>.md` (e.g., `ADMIN-REQ-2026-11-17-order-list-filter-by-status.md`). The `ADMIN-REQ-` prefix marks it as coming from the admin web app.
- **Contents:** It must make sense on its own to a backend reader who has not seen this repo. Use this template:

```markdown
# ADMIN-REQ: <short title>

- **Type:** New endpoint | Change request | Clarification
- **Requested by:** mnd-admin-webapp
- **Date:** <YYYY-MM-DD>
- **Priority:** Blocking | High | Normal
- **Related admin task:** <e.g. TASK-011, or "none">
- **Related backend docs:** <relative paths to the ADRs/SADs this touches>

## Problem
What the admin UI needs to do and why current APIs do not support it.

## Current behavior
The existing endpoint/contract (with doc references), or "none".

## Requested change
Method + path, request parameters/body, response shape, status/error codes,
pagination/sorting/filtering, and the roles/permissions required.

## Example
A sample request and response.

## Constraints and open questions
Compatibility, security, performance, or data-ownership concerns, and
anything the backend team needs to decide.
```

- After adding the file, record its filename in the related admin task file (`.rules/tasks/…`) as a blocker or dependency so the request can be tracked.

## 8. Architecture Boundaries (Mandatory)
Source code is split into layers. `npm run lint` enforces the boundaries between them, and a lint error is a failed check.

### Layout
```text
src/
  main.jsx            Vite entry: mounts <App/> and imports styles/style.scss (nothing else)
  app/                Bootstrap, providers, router, app-wide composition
  common/             Domain-neutral code: HTTP client, shared components, hooks, utils, types
  features/<domain>/  One folder per business domain. index.js is its public API
  styles/             Global SCSS foundation (§6)
```
Feature folders: `iam`, `customer`, `catalog` (includes inventory), `pricing`, `oms` (includes fulfillment), `payment`, `storeconfig`, `system`, `feedback` (TASK-019), `localmarket` (TASK-022), `booking` (TASK-027). `cart` is not created because no admin cart scope has been agreed. Add it only after that product decision is recorded.

Inside a feature, use `api/`, `components/`, `hooks/`, `pages/`, `utils/` as needed. Create a subfolder only when it has a file.

### Routes (TASK-005)
- `src/app/routes/route-table.js` is the only list of routes. Each entry declares its layout, access rule (`Access.SESSION`, `Access.store(...)`, `Access.platform(...)` from `@features/iam`), availability and navigation section. Never hard-code navigation links elsewhere.
- A feature delivers a page by exporting it from its `index.js` and registering it, lazily, in `pageComponents` in `src/app/routes/router.jsx` under the route's path. A feature the shell already loads (`iam`, `storeconfig`) gains nothing from a lazy import of its `index.js`, so it exports its pages already wrapped in `lazy()` and the router uses them directly (TASK-009).
- Use backend permission codes, never role names. A route whose backend endpoint a human session cannot reach is marked `unavailable` with the tracking `ADMIN-REQ`, not hidden silently.
- Shared resources (catalog, inventory, stock locations, sales channels; backend ADR-038 D6) accept a store code **or** its platform equivalent: use `Access.any(Access.store('x.read'), Access.platform('platform.x.read'))` for the route. Pages decide write controls from the **current** store's codes plus platform grants (see `src/features/catalog/hooks/useCatalogAccess.js`) and render read-only, never hidden, without them (TASK-007). When the backend needs the manage code for the read too (variant prices: `pricing.manage`/`platform.pricing.manage`), keep the entry point visible, send no request without the code, and say which code is missing (`VariantPricesDrawer.jsx`, TASK-008). Explain a shared resource's owner `404` (an owned product seen from another store) and stall `403` (backend E04-T12) as reach, not as a generic error: a catalog or inventory write form shows a failure it cannot put at a field with `<WriteError error>` (`src/features/catalog/components/WriteError.jsx`, wording in `WRITE_REACH`, toasts through `describeFailure`), never a bare `ErrorState`. Store-owned products (TASK-023): `ownerStoreId` (`null` = shared) is readable by every store but only the owner or a platform code writes it, so pass the product to `useCatalogAccess(product)` for its write flags, and show its owner with the detail's badge. **Store kind (TASK-026, backend E03-T15):** `useCurrentStore()` has `kind` (`StoreKind`; `null` while `kindPending` or when the summary cannot be read; any unknown value renders as `standard`) and `isMarketStall`. A stall's store codes do not reach shared data, but each platform code still does (`platform.catalog.manage` products/categories/collections, `platform.inventory.manage` items and links, `platform.pricing.manage` prices, `platform.sales_channels.manage` channels), so decide from the kind **and** `grants.platform`: `useCatalogAccess` gives `stallShared`, `canManageSharedCatalog` and `canCreateSharedItem` for this, and the read-only reasons live in `STALL_READ_ONLY` (`catalog-copy.js`). Keep `WriteError` for the `403` the server still sends: an item's owner is in no DTO, so item edits and stock levels cannot be predicted. A stall's checkout defaults are read-only whoever asks (no platform bypass; `StoreSettingsPage.jsx`). A control whose initial value depends on the kind waits for `kindPending` (`NewProduct` in `ProductPage.jsx`). Owned inventory items (TASK-024): an item has no owner column; it belongs to the owner of the products its links point to (backend E04-T12 Q1). The only way to create an owned item, and a stall's only way to create one, is the `variant {productId, variantId, requiredQuantity}` link on item create, offered as "New item for this variant" in `RequirementsDrawer.jsx`; pass a create its own reach copy (`LINKED_ITEM_REACH`, `CREATE_ITEM_REACH` in `catalog-copy.js`). A variant's links are read from the backend (`useVariantRequirements`, E04-T10), never started empty: a replace-all save from an empty list would delete them. `WriteError` scrolls itself into view, because on a phone the submit button is far below it.
- Guards only control rendering. Every page still handles a 403 (`ErrorState` / `AccessDeniedPage`).
- Order pages (TASK-011) share the Summary / Payments / Change history tabs and the load/403/404 states in `src/features/oms/components/OrderShell.jsx`. A new order section (returns once backend E08-T04 exists) becomes a tab there and a route under `/orders/:id/…`, not a separate list. A tab that needs a code beyond `order.read` is shown only when the current store grants it (Payments needs `payment.read`; TASK-012; Fulfillments needs any fulfillment code). **Fulfillments (TASK-011, backend E09-T06):**
  - A fulfillment page offers only the actions the backend accepts in its status (`STEPS` and `nextSteps` in `src/features/oms/utils/fulfillment-copy.js`).
  - A step the person cannot take is listed with the code it needs (`MissingSteps` in `FulfillmentPage.jsx`), not hidden.
  - Ship and deliver need `fulfillment.self_delivery` when the provider is `SELF_DELIVERY` and `fulfillment.warehouse` otherwise (`codeFor`).
  - A plan takes its provider from the order's shipping method: `shippingOptionId`, then the option's `providerId` (`fulfillment-plan.js`). No provider route exists (`ADMIN-REQ-2026-11-27-fulfillment-provider-reads`), so when none can be found, say so instead of asking for an ID.
  - Stock locations and their names come from `@features/storeconfig` (`useStockLocationList`, `useStockLocationNames`), and they need `inventory.read` or `platform.inventory.read`. Another feature's content goes in a page in `oms` that renders that feature's exported component, so the dependency stays `oms` → other feature (`OrderPaymentsPage.jsx` → `@features/payment`).
- Customer pages (TASK-010) need `customer.read` in the current store. Customer-group pages (`/customers/groups`, `/customers/groups/:groupId`) need `customer.groups.manage`. They show member names only with `customer.read` too, through the customer list's `groupId` filter, and otherwise show member IDs. A group page looks its group up in the current store's group list and shows not found for any other group (`CustomerGroupPage.jsx`). Links between features are plain routes, gated by the target's code in the current store: a customer links to `/orders?customerId=` only with `order.read`, and an order links its customer only with `customer.read`.
- Pricing (TASK-008 slice 2, backend E05-T11): price lists, promotions, campaigns and budgets are shared resources whose **reads also need the write code** (`pricing.manage` for price lists, `promotion.manage` for the rest, or the platform codes), and a `market_stall` needs the platform code. The route accepts the store or platform code (`PRICING_MANAGE` in `route-table.js`); the page uses `usePricingAccess()` and, without access, renders `AccessNotice` and sends no request. There are no deletes: deactivate with a status (`draft` for a price list, `inactive` for a promotion). A replace-all `PUT` is retry-safe (lock, "Send again"); a `POST` is not, so after an unknown outcome the form locks and asks the person to check the list first (`PriceListHeaderForm.jsx`). Form-error helpers (`FORM_ERROR_KINDS`, `mapFieldErrors`, `toSummary`) live in `src/common/utils/form-errors.js`. A form the backend will not accept for a saved record (a `buyget` or quantity-limited promotion, a wallet-bonus campaign) is shown read only with the reason, decided from the returned shape, not from a message (`readOnlyReason` in `promotion-form.js`, `isStaffWritable` in `campaign-form.js`). Budget counters (`used`) and promotion `used` are shown and never sent.
- Multipart and protected images (TASK-031 slice 3): send a file with a `FormData` body through the shared client (it sets no JSON content type); never build `<img src>` URLs to authenticated routes, use `ProtectedImage` (`@common/components/ui`), which fetches bytes with the bearer token and revokes its object URL. An upload is not replay-safe: lock after an unknown outcome and say to check the list (`StallPhotosPage.jsx`).
- Local market (TASK-022): platform screens live under `/system/local-market/…` behind `Access.platform('platform.localmarket.manage')`. Platform codes are empty in `/iam/me` without MFA, so a person without MFA sees access denied. Every local market route answers 404 while the backend switch is off: show `MODULE_OFF` (`src/features/localmarket/utils/stall-copy.js`), not a generic error. A status-machine queue offers only the row actions the backend accepts in the current status (`ACTIONS` in `StallReviewPage.jsx`), and a 404 or 409 from an action closes the dialog, explains it and refreshes the feature's keys. `/settings/stall` decides from the store kind (TASK-026): a standard store gets "not a market stall" without a request, and in a stall a 404 means only that the module is off. A route entry with `storeKind` is listed in navigation only in a store of that kind (`navigationFor(evaluate, layout, { storeKind })`); the route itself still answers.
- Booking (TASK-027, backend E17-T02/E17-T06): store screens under `/booking/…` need `booking.read` (`booking.manage` does not imply it); pages decide writes from `booking.manage` and render read only without it (`useBookingAccess` in `src/features/booking/hooks/useBooking.js`). There is no module switch. A resource's saved weekly rules and the closures still ahead are read with `GET …/schedule` (`useSchedule`, backend E17-T15, answering `ADMIN-REQ-2026-12-02-booking-schedule-reads`; `booking.read`): `ScheduleCard` starts from the saved rules and still confirms before its replace-all `PUT`, and `BlackoutsCard` lists the future closures (past ones are not returned). A roster row offers only the moves its status allows (`actionsFor` in `utils/transition.js`); a move sends one `Idempotency-Key` per dialog opening, and a 409 (status or time window) closes the dialog with the backend's reason. A `DataTable` row with no actions shows no menu. Customers are shown only as the opaque ID.
- Idea box (TASK-030, backend E16-T11): `/feedback/ideas[/categories]` need `feedback.ideas.manage`, `/system/feedback/ideas` needs `platform.feedback.ideas.manage`; the page and hooks take the same scope as surveys (`SurveyScopeGate`, `PLATFORM_SCOPE`). A triage sends only changed fields plus the idea `version` (`utils/idea-form.js`); any status may follow any other. 404 is `IDEAS_OFF`.
- Surveys (TASK-029, backend E16-T08): `/feedback/surveys[/:id]` need `feedback.surveys.manage` for reads too (no request without it: `SurveysNotice`); every survey route answers 404 while the engine is off, shown as `SURVEYS_OFF` (`src/features/feedback/utils/survey-copy.js`). A survey write sends the settings `version` on screen (409 = stale, closed: close the dialog, reload). Offer only the status moves `STATUS_MOVES` allows; closing is final and says so.
- Survey follow-ups (TASK-029, backend E16-T16): `/feedback/surveys/:id/follow-ups`; every write sends the item's own `version`. The respondent's contact is read only on a click, through a mutation (`useRevealFollowUpContact`, `gcTime: 0`) and shown in its dialog, never cached; the backend audits each read, and the dialog says so.
- Survey result links and responses (TASK-029, backend E16-T13): `/feedback/surveys/:id/shares` and `/responses`. A new link's token comes back once: show it in `TokenDialog` only, never keep it in a query cache or the list; creating a link is not replay-safe (an unknown outcome locks the form, says to check the list). Opening one response is audited, so it is a `gcTime: 0` mutation behind an "Open response" click (`ResponseDialog`), like the follow-up contact. Grants use the staff email only to find the person: never echo or log it.
- Survey rewards (TASK-029, backend E16-T20/E05-T08, ADR-080): a store survey names a reward promotion on `RewardCard` (a picker over `GET …/feedback/survey-reward-promotions`, typed ID only when that read fails; send the settings `version`, `null` clears); the platform assigns promotions at `/system/pricing/survey-rewards` (`platform.promotion.manage`, page in `pricing`). Copy promises only what the backend guarantees: redemption counting at checkout is not built, so never say a code is single-use. A slice that adds a read to a screen adds its stub to every e2e spec that opens it.
- Survey authoring (TASK-034, user decision 2026-12-03, option A): one editor for the whole question list, shared by the survey and the platform template (`QuestionEditor.jsx`, `QuestionLogic.jsx`, `utils/question-form.js`, whose checks mirror the backend validator; the backend is the judge). Create is `/…/surveys/new` (`NewSurveyPage`), settings are a drawer on the survey page, questions are `/…/surveys/:id/questions`, templates `/system/feedback/survey-templates/new` and `…/:code/versions/new`. A question `label` is a map by locale that must hold the version's default locale: edit only that entry and keep the others untouched (one language per survey in phase 1). Saving **publishes version N+1** and says so first (old version and answers stay). Publishing is not replay-safe: after an unknown outcome offer only "check the version list" (reload, compare the version), never a resend; a 409 (stale settings `version`) means nothing was published. A create or template copy locks after an unknown outcome and says to check the list. No drag and drop: move up and down.
- Platform surveys (TASK-033, backend E16-T10/E16-T15): the survey API functions, hooks and pages take a scope as their first argument: a store ID or `PLATFORM_SCOPE` (`features/feedback/utils/scope.js`), which switches `survey-api.js` `base()` to `/system/feedback/surveys`. Pages get it from `SurveyScopeGate` (`/system/…` routes are the platform; the route table gates them with `platform.feedback.surveys.manage`). Build links with `surveyPath(scope, id, sub)`. Store-only features (target, reward, benchmarks) must not render in the platform scope.
- Workflow operations (TASK-013, backend E13-T06 slice B): `src/features/system/` owns `/system/workflows` and the run detail `/system/workflows/:workflowId/:transactionId/:runId`, both behind `Access.platform('platform.workflows.operate')`. Retry (failed runs) and Cancel (unfinished runs) go through `WorkflowActionDialog`: confirm, await the server, 404/409 reload the feature (`workflowKeys`), an unknown outcome says to check the run first. Cancel never compensates; the copy says so (`utils/workflow-copy.js`).
- A per-store setting that belongs to another feature is a Settings-layout route whose page lives in that feature (`/settings/customer-fields` → `CustomerFieldPolicyPage` in `customer`). Its route access mirrors the backend's read rule. When only a platform code may write, the page reads `useAccess().grants.platform` for the edit controls and is read-only otherwise (`useCustomerAccess().canManageFieldPolicy`).
- Stall payee account and direct transfers (TASK-048, backend E07-T18): `/settings/stall/payee` (`PayeeAccountPage` in `payment`, `payment.manage` reads and writes, linked from the stall profile). The read holds an account number and holder name: `usePayeeAccount` has `gcTime: 0`, no refetch on focus, and nothing is masked client-side. A save is one `STORE_SETTINGS_CHANGE` step-up, disabled until the draft differs; the holder name is normalized (upper case, no diacritics) and previewed before it is sent; the bank is the store's 6-digit NAPAS BIN from its fixed list (`utils/payee-form.js`, keep equal to the store's `napas-banks.json`). "Confirm transfer received" (`OrderPayments.jsx`) is a `ConfirmDialog`, shown for a `vietqr_direct` collection awaiting collection; a replay is told by its capture already being on screen.
- Order messages (TASK-049, backend E21-T02, ADR-084): `/orders/:id/messages` (`OrderMessages.jsx` in `oms`, `order.read` reads, `order.manage` sends). The order's conversation is picked from the store's latest 100 (`ADMIN-REQ-2026-12-04-order-conversation-by-order`); messages come newest first and are shown oldest first with "Load older messages" by `meta.cursor`; no polling and no unread badge. A reply shows its 1000-character count, a send has no key (after an unknown outcome reload, then "Send again"), and refusals are branched on `errors[].reason` (`utils/chat-copy.js`).
- Seller rating (TASK-050, backend E16-T07): `SellerRatingCard` (`storeconfig`) reads the public `GET /stores/{storeId}/rating-summary` under the settings form on `/settings/store`; its failure stays inside the card. Every e2e spec that opens `/settings/store` stubs the read.
- Team (TASK-047 slice 1, backend ADR-028): `/settings/team` (`TeamPage` in `storeconfig`) lists the store's roles and permission codes read only, for `store.roles.manage` or `store.roles.grant` (the backend's read rule); no request without one of them. Members, role writes and invitations are not built: they need the holders read (`ADMIN-REQ-2026-12-04-store-role-holders`) and the IAM cutover; writes will follow the platform roles conventions (step-up, `iamRoutesLive()` only for IAM-only routes).

### Pages in the shell (TASK-006)
- The shell renders each page's `h1`, breadcrumbs and `document.title` from the route table. Pages must not render their own `h1`; use `usePageTitle()` for a record-specific title and `<PageActions>` for header buttons (`@common/components/layout/PageChrome.jsx`).
- Use the shared states: `LoadingState`, `EmptyState`, `ErrorState`, and `AccessDeniedPage` from `@features/iam`. Report an action's outcome with `useNotify()` toasts. Don't build page-local variants.

### Import aliases
| Alias | Path |
| --- | --- |
| `@app/*` | `src/app/*` |
| `@common/*` | `src/common/*` |
| `@features/*` | `src/features/*` |

`jsconfig.json` `paths` is the single source of truth. Vite reads it, and so do the ESLint resolver and the editor. To add an alias, edit only `jsconfig.json`, and keep the file plain JSON (no comments). Use aliases when importing across layers or features. Use relative imports only within the same feature or layer.

### Import rules
| From → To | `app` | `common` | another feature | same feature/layer |
| --- | --- | --- | --- | --- |
| `main.jsx` | ✅ | ❌ | ❌ | — |
| `app` | ✅ | ✅ | ✅ `index.js` only | ✅ |
| `features/<x>` | ❌ | ✅ | ✅ `index.js` only | ✅ |
| `common` | ❌ | ✅ | ❌ | ✅ |

1. **Public API only.** Other features and `app` import a feature only as `@features/<domain>`, which resolves to its `index.js`. Deep imports such as `@features/catalog/components/ProductTable` or `../catalog/...` are lint errors.
2. **One-way dependencies.** The direction is `app` → `features` → `common`. `common` must stay generic and never imports features or app. Features never import `app`. If a feature needs app-wide config, move that config into `common/`.
3. **Every file belongs to a layer.** A `.js`/`.jsx` file under `src/` outside these layers fails `boundaries/no-unknown-files`.
4. **No cross-feature state mutation.** One feature must not change another feature's state or cache directly. Coordinate through the other feature's public API, or through documented query invalidation or events.
5. **Export deliberately.** Add to a feature's `index.js` only what other features or `app` genuinely need. Keep everything else private.

### Tooling
- UI widgets are our own, in `src/common/components/ui/` ([Plan 6](plans/06-custom-ui-widgets.md), ADR-001). Never add a UI component library.
- Build screens from `@common/components/ui` (`Button`, `TextInput`, `Alert`, `Card`, `Tabs` and the rest). Do not hand-write button, alert or field markup in features; if a widget is missing, add it to `ui/` with tests. Every interactive widget test includes `axeViolations()` (`@common/testing/a11y.js`). Review widgets in a dev build at `/__ui`. Overlays: use `Dialog`/`Drawer`/`ConfirmDialog` (never a hand-rolled modal), keep one overlay when a flow switches views inside it (swap its body and title, and move focus yourself, e.g. `ItemForm focusOnMount` in `RequirementsDrawer.jsx`, TASK-024). The same goes for a form that replaces a loading state in an open overlay: `data-autofocus` acts only when the overlay opens, so focus the first field on mount (`PlanFulfillmentDrawer.jsx`), and check it with `toBeFocused()` in Playwright: opening a second overlay from the first loses the focus return to the trigger, choose initial focus with `data-autofocus` or `initialFocusRef` (not React's `autoFocus`), and let the parent decide closing through `onClose(reason)`. Forms: a form that can lose edits calls `useUnsavedChanges(dirty)` and renders `<UnsavedChangesPrompt blocker>`; keep the error-summary object stable between renders (state or `useMemo`, with any path-mapping function defined at module level), or it takes focus on every keystroke. To navigate away after a successful save, set state first and navigate from an effect after the render that releases the guard (see `ProductForm.jsx`), or the guard blocks the navigation. A `<fieldset>` used only to disable a form while it saves gets `fieldset--plain` (no box of its own). Multi-pickers: `Combobox` to add plus `ChipList` for the chosen values. A `Combobox` that should take a dialog's first focus gets `autoFocus` (it sets `data-autofocus`). In table cells, stack a second line as a block element (`<p className="text-small text-muted">`), not a `<span>`. Lists: build them from `DataTable` + `Pagination` + `FilterBar`, and keep filters, sort and page in the URL with `useUrlFilters` (use `replace` for typing). Tables render data only; fetching stays in the feature's TanStack Query hooks.
- Language: JavaScript/JSX (no TypeScript for now). JSX uses the automatic runtime through `@vitejs/plugin-react`, so no `import React` is needed.
- `eslint.config.js` contains `@eslint/js` recommended, `eslint-plugin-react-hooks` recommended, and the `eslint-plugin-boundaries` rules above. Unresolvable imports are not lint errors; `npm run build` rejects them.
- Do not disable boundary rules inline (`eslint-disable`). If a boundary is wrong, change it through an ADR and update this section.

### Done checklist for code changes
- `npm run lint` passes.
- `npm test` passes (includes the boundary regression test in `tests/architecture/`).
- `npm run build` passes.

## 9. API, Data, and Error Conventions (Mandatory)
The shared layer lives in `src/common/` (TASK-003). Features build on it and must not re-implement it.

### Calling the backend
- **Only through the shared client.** In feature hooks, call `useApiClient()` (`@common/api/ApiClientProvider.jsx`), then `api.get/post/put/patch/delete(path, …)`. Do not call `fetch`, axios, or another HTTP client directly.
- **Endpoints live in the feature.** Put each endpoint function in `features/<domain>/api/`. `common/` stays endpoint-free.
- **Use only verified contracts.** Call only endpoints confirmed by backend docs or source (§7). For anything missing, file an `ADMIN-REQ` and build behind a clearly marked mock.
- **What a call returns.** The client unwraps the backend envelope and resolves to `{ data, meta }`, where `meta` is the pagination object or `null`. Every failure rejects with `ApiRequestError`.
- **Never send secrets from the browser.** The client refuses `sk_…` bearer tokens and secret-key headers. `VITE_*` env values are public, so never put credentials in them.
- **Authentication.** The `iam` session store supplies the in-memory bearer token, and `onUnauthorized` receives `{ accessToken }` for the token that was sent. An explicit `Authorization` header in a request wins over the session token; only `iam` uses this, for MFA and device challenge tokens. Do not read or store tokens anywhere else.
- **Step-up (ADR-029).** For a guarded mutation, use `useStepUp().withStepUp((headers) => api.put(path, body, { headers }), { action, targetRef })` from `@features/iam`. It retries once with `X-Step-Up-Token` only after a 403 `STEP_UP_REQUIRED`, and rejects with `StepUpCancelledError` if the user cancels.
- **Base URL.** `VITE_API_BASE_URL` sets it (default `/api`). In dev, Vite proxies `/api/*` to `API_PROXY_TARGET` (default `http://localhost:8081`). See `.env.example`.

### Server state (TanStack Query)
- **Server data goes through TanStack Query**, not `useEffect` + `useState`. Pass the query's `signal` to the client so cancellation works.
- **Keys come from `createQueryKeys('<domain>')`** (`@common/query/query-keys.js`). Export the keys from the feature's `index.js` so other features can invalidate them.

| After… | Invalidate |
| --- | --- |
| create or delete | `keys.lists()` |
| update of one record | `keys.detail(id)` and `keys.lists()` |
| a change affecting the whole feature | `keys.all` |
| a change affecting another feature | that feature's exported keys (never its internals) |

- **Retries:** `createQueryClient()` retries queries only on network and 5xx failures (at most 2 times) and never retries mutations. Do not override this to retry 4xx.
- **Example:** `src/common/query/query-conventions.test.jsx` is the reference pattern for a query plus a mutation.
- **Other features' keys cost a chunk** (TASK-011): importing a feature's `index.js` for its keys can make Rollup merge both features' code. `oms` importing `inventoryKeys` from `@features/catalog` pulled a shared 74 kB chunk into every order page. Before adding a cross-feature import, compare the chunk list from `npm run build`. If the import pulls the other feature's code into your chunk, leave that feature's reads to their `staleTime` (fulfillment transitions and cancel-uncollected do this for inventory).
- **Shared-resource keys** (TASK-007): list keys are `list({ kind, storeId, …params })` and detail keys `detail({ kind, id, storeId })`. TanStack matches object keys partially, so `detail({ kind: 'product', id })` refreshes that record for every store. After a `404` or `409` from a mutation, refresh the same keys as on success: the screen is known to be stale.
- **Paging inside `data`** (TASK-019, TASK-011): some staff lists (feedback, orders) return `{ data: [...], total, page, limit }` inside the envelope's `data` instead of `meta`. The feature's api module normalizes them to `{ rows, total, page, limit }` (`src/features/oms/api/order-api.js`), so pages read `rows`/`total` either way.
- **Date-range filters** (TASK-011): keep local days (`YYYY-MM-DD`) in the URL and send instants: the start of the first day (inclusive) and the start of the day after the last (exclusive). Don't send a range that is out of order (`createdRange` in `src/common/utils/date-range.js`, shared by orders and customers).
- **Masked personal data** (TASK-011, backend ADR-038 D7): the backend masks contact fields itself and says so (e.g. `contactMasked`). Show the values exactly as received, say whether they are masked or that full views are audited, and never mask, unmask or cache contact data client-side. A screen that needs one non-personal field of an order it is not about (for example `fulfillmentMode` on a fulfillment) reads it with `useCachedOrder`, which takes the query cache and never sends a request: with `customer.contact.read` each order read writes an audit entry for a view the person did not open. Without a cached order, the screen works without the field, and the backend's answer decides (TASK-011, 2026-12-01). A write that answers with the order detail (cancel-uncollected, backend E08-T15) puts that answer into the order's cache with `setQueryData` and does not invalidate it, so the page shows the new state without another audited read. After a `404` or `409` the order is read again, because the page is out of date (`useCancelUncollected` in `src/features/oms/hooks/useOrders.js`).
- **Customer field policy** (TASK-010, backend E06-T12): fields beyond the base set come back `null` when the store's policy does not allow them, and the detail's `policy` flags say which are allowed. Decide what to render from `policy`, not from whether a value is null: an allowed field with no value shows "None", and a field that is not allowed is not shown (the page names the hidden fields). A query that returns audited personal data sets `refetchOnWindowFocus: false`, so a re-focus does not write another audit entry (`src/features/customer/hooks/useCustomers.js`; the order detail, `useOrder`, TASK-011). To test it, move `Date.now` past the 30-second `staleTime` before the focus event, or the test passes without the flag (`App.orders.test.jsx`). The order's buyer note (backend E08-T17) follows the contact rule: show it only when `contactMasked` is false. Only `platform.customer.field_policy.manage` edits the policy (`CustomerFieldPolicyPage.jsx`), and a save invalidates `customerKeys.all`.
- **Step-up writes without changes** (TASK-010): a guarded save that consumes its proof even when nothing changed (customer field policy) keeps Save disabled until the draft differs from the saved value, so no proof is spent on a no-op.
- **Money operations** (TASK-012): money amounts follow the same rule as quantities. Check them as exact decimals at the currency's standard fraction digits, compare them as scaled `BigInt`s, and send them as strings. The helpers (`currencyDigits`, `toMinor`, `fromMinor`, `DECIMAL`) live in `src/common/utils/money.js`; don't copy them into a feature. Prefer the store's own precision (`useStoreSettings(storeId).data.supportedCurrencies[].precision` from `@features/storeconfig`) and fall back to `currencyDigits` (`src/features/catalog/utils/price-form.js`, TASK-008). **Currency codes** (TASK-025, backend ADR-065): send every code through `normalizeCurrencyCode` (trim, upper case, `[A-Z]{3}`, else `null`) and compare with `sameCurrency`, both in `money.js`; never keep a local regex. Refuse a malformed code in the form: the store settings `PATCH` checks codes only after the step-up, so a code the backend refuses has already cost a phone code (`validateDraft` in `settings-form.js`). Configuration reads (settings, regions, prices) return canonical codes; order and payment rows are snapshots the backend does not rewrite (ADR-065 D5), so keep upper-casing them for display (`currencyOf`). A write that takes an `Idempotency-Key` gets one key per user intent, made when its dialog opens. When the outcome is unknown (no answer, a 5xx, or a backend "pending" status), lock the inputs and offer only a retry of the same body with the same key. Close only on a definite outcome (`PaymentOperationDialog.jsx`).
- **Basis points and percentages** (TASK-028, backend E05-T09): the slot markdown form types percents with up to two decimals and sends integer basis points (`utils/slot-markdown-form.js` `checkRule`); a money floor goes as an exact string at the currency precision. A full-replace `PATCH` that carries a `version` is not replay-safe (a replay after it applied is a 409): an unknown outcome locks the form and says to reload (`SlotMarkdownRuleForm.jsx`).
- **Retry-safe writes without a key** (TASK-022): when the backend makes a replay harmless through state instead of an `Idempotency-Key` (stall approval returns the same store), still lock the inputs after an unknown outcome and offer "Send again" with the same body (`StallReviewDialog.jsx`, `VariantPricesDrawer.jsx`; `isUnknownOutcome` from `@common/api/api-error.js`). A replace-all `PUT` (variant prices) is such a write, and so are a fulfillment transition (`FulfillmentActionDialog.jsx`) and cancel-uncollected, whose replay returns the canceled order (`CancelUncollectedDialog.jsx`). A fulfillment plan takes an `Idempotency-Key` per opening of the planner (`PlanFulfillmentDrawer.jsx`). Inputs disabled through a `fieldset` are checked with `matches(':disabled')`, not with `.disabled`.
- **Exact quantities** (TASK-007): decimal quantities (`BigDecimal` on the backend) are validated and sent as strings, never through floating point (`src/features/catalog/utils/inventory-form.js`). Optimistic-concurrency fields the backend offers (e.g. `expectedStockedQuantity`) are always sent with the value on screen.

### Errors
`ApiRequestError.kind` comes from the HTTP status. Handle errors by `kind`, never by matching message text.

| Status | `kind` | Handling |
| --- | --- | --- |
| 400 | `validation` | Show `fieldErrors[path]` next to inputs and `formErrors` above the form |
| 401 | `unauthorized` | The session expires itself (TASK-004) when the 401 was for the current session token; features do nothing extra. In sign-in steps a 401 means a rejected code or identity, and the iam screens handle it |
| 403 | `forbidden` | Access-denied state. Check `isStepUpRequired` (ADR-029) and run the verification flow instead |
| 404 / 409, 410 / 429 | `not-found` / `conflict` / `rate-limited` | Explain what happened and offer the safe next step |
| 422 | `unprocessable` | Domain rule (the request is valid, but the current state does not allow it). Show the backend message at form or workflow level |
| 5xx, unreadable response | `server` | `ErrorState` with retry |
| no response | `network` | `ErrorState` with retry |

- **Show errors with `<ErrorState error onRetry>`** (`@common/components/feedback/ErrorState.jsx`). It shows backend messages only for validation, domain, and conflict errors, and our own wording for infrastructure failures. It always shows the request reference (`X-Request-Id`) for support.
- **`ErrorBoundary`** wraps the app as the last line of defence. Prefer handling a query's `error` where it occurs.
- **No hooks outside React.** Transport and query modules (`src/common/api/*.js`, `src/common/query/*.js`) are plain JS, and ESLint rejects React or hook imports in them. Errors reach the UI through query state or plain callbacks, never through a hook called from transport code.

### Tests
- `npm test` runs Vitest with jsdom and Testing Library. Co-locate tests as `*.test.js(x)` next to the code. Architecture tests live in `tests/architecture/`.
- Stub the network with the client's `fetchImpl` option, or render under an `ApiClientProvider` holding a client with a stubbed `fetchImpl`. Do not call real backends in unit tests.
- **App-level tests** render the real app with `renderApp` from `src/app/testing/render-app.jsx`: `ok(data)`, `fail(status, code, message)`, `paged(rows, total)` for list answers with pagination `meta`, `meResponse(...)` for grants, `renderApp({ storeKinds: { s1: 'market_stall' } })` for a store's summary `kind` (default `standard`; `backend.signedInWith(ids, { storeKinds })` in Playwright). Answer background reads with `backend.fallback`. The first `findBy…` in a file that loads a lazy page may need `{ timeout: 5000 }` while the whole suite runs in parallel. Reference: `src/app/App.catalog.test.jsx`.
- **Browser tests (Playwright).** `npm run test:e2e` runs `e2e/*.spec.js` in Chromium at desktop and phone width against the dev server. Use `test` and `signIn` from `e2e/support/backend.js`, and answer API calls with `backend.on('METHOD /path', ok(data))`, or `paged(rows, total)` for lists with pagination `meta`. Keep `ALL_STORE_PERMISSIONS` there and in `render-app.jsx` equal to the backend `StorePermission` list. A call without an answer fails the test. The same module exports `openNav(page, name)` (goes through the phone "Menu" toggle) and `noSidewaysScroll(page)`: import them, don't copy them into specs. Each screen checked for evidence gets `noSidewaysScroll`, a full-page screenshot to `testInfo.outputPath()` (viewport-only for an open drawer or dialog, which a full-page capture cuts off) and `axeViolations(page)` → `[]` (see `checkScreen` in `e2e/access.spec.js`). For timers such as the session expiry, use `page.clock.install()` before signing in, then `page.clock.fastForward()`. Every browser page load starts signed out (tokens live in memory), so after `page.goto` sign in again. Use them for what jsdom cannot show: layout, overflow, real focus, colour contrast (`axeViolations(page)`). Run them for UI changes, and look at a screenshot when layout matters. Run `npx playwright install chromium` once per machine. The dev server does not watch `.rules/` (`vite.config.js`): a symlink loop in the backend docs once crashed its watcher with `ELOOP`, and every browser test then failed with `ERR_CONNECTION_REFUSED`.
- **Live browser tests (TASK-015).** `npm run test:e2e:live` runs `e2e/live/*.live.spec.js` with `playwright.live.config.js` against the backend's local dev stack (backend ADR-055: Keycloak on 8180, Mailpit on 8025, the backend on the host at 8081 via `./run.sh dev-stack`), with no `/api` stub. The stubbed config ignores `live/**`, and Vitest never reads `e2e/`, so `npm test` and `npm run test:e2e` never need a backend. Put the stack's public values in `e2e/live/support/dev-stack.js`, each with a comment naming its backend source, and never copy them into specs. The only secret, `DEV_IDP_TEST_USER_PASSWORD`, comes from the shell or the gitignored `.rules/local.env`, and is never logged, put in a test title or attached to a report. The preflight (`checkDevStack`, global setup) stops before any spec with a message that names the missing piece. A new live dependency gets a preflight step, not a skip inside a spec. Live specs run one at a time without retries, because they share one database and inbox, and each makes its own uniquely named data. Unit tests for live helpers go in `tests/live-support/` (node environment, stubbed `fetch`), not next to them, because a `*.test.js` under `e2e/live/` would run as a Playwright test. Specs import `test`, `expect`, `checkScreen`, `openNav` and the sign-in helpers from `e2e/live/support/live.js`, never the stubbed `test` fixture. They take users and seeded rows from `USERS`, `STORE`, `SEED_CATALOG` in `dev-stack.js` (realm IDs, `docker/dev-seed/seed.sql`), and they get API-side tokens with `idTokenFor(user)` (Keycloak direct grant); the browser always signs in through the real redirect. A spec starts from a role's stored state with `useRole(USERS.x)` and signs in with `signInLive(page, user)`: the `setup` project (`e2e/live/roles.setup.js`) passes each role's device step once and keeps the state in the gitignored `e2e/live/.state/` (not `test-results/`, which Playwright empties each run). **Phone codes are scarce** (ADR-029: 2 per 5 minutes and 5 per day per phone, step-up included): never add a spec that verifies a new device, and give each phone step-up (`stepUpByPhone`) its own budget note in the task file; every sales-channel and settings write spends one. `stepUpByPhone` waits until the backend will issue the code (`phoneCodeWait` in `dev-stack.js` reads the phone's recent sends from Mailpit: 60 s cooldown per purpose, 2 per 5 minutes) and fails at once when the 24-hour budget is spent; a spec with three or more step-ups on one phone sets its own `test.setTimeout` to cover the 5-minute window (`store-settings.live.spec.js`, TASK-015). Read a code with `mailpitCode(user, challengeId)`, using the ID from the API answer, never the newest message. The platform admin passes MFA with `adminTotp()`, which reads the secret file at run time (`LIVE_ADMIN_TOTP_FILE`, default the backend helper's `~/.local/state/mnd-store-dev-seed/dev-platform-admin.totp`) and never reuses a 30-second step. The workspace-level `mnd-dev` Compose stack (`e-commerce/docker-compose.yml`) is not this stack: it does not publish 8180, so the preflight stops on it. `./run.sh dev-stack` needs six variables in `mnd-store-api/.env` (the three `IAM_*` secrets, `KEYCLOAK_ADMIN`, `KEYCLOAK_ADMIN_PASSWORD`, `DEV_IDP_TEST_USER_PASSWORD`), and the same test-user password must be in `.rules/local.env`; changing `IAM_MFA_ENCRYPTION_SECRET` orphans stored TOTP enrollments: the admin's MFA step then fails with `500` "Unable to decrypt MFA factor secret". To recover, with the user's approval, re-enroll the admin as in TASK-015 "Full rerun (2026-12-01)", then wait for the next 30-second step before signing in, because the backend refuses a step it has already accepted. Run with `DEV_IDP_TEST_USER_PASSWORD="$(docker exec java-store-keycloak printenv DEV_IDP_TEST_USER_PASSWORD)" npm run test:e2e:live` when the password is not in `.rules/local.env`. The preflight sets `LIVE_OWNER_SEEDED` (`SEEDED_ENV`) to `1` or `0`; once seeded it also checks the admin's TOTP file (step 6). The live config keeps **traces off**, because a trace records the password typed into Keycloak's form. Don't turn traces on there. The backend hides why `/auth/login` refused (`401 Invalid credentials`), so assert the status, and confirm the reason in the backend's audit log when it matters (TASK-015 "Build step 1").
- **Test hygiene (run 24 gate).** A new navigation entry updates the navigation tests (`route-table.test.js`, `App.routes`). A new Playwright spec on the order page stubs every read of that page (tabs, `GET /stores/s1/sales-channels`, saved views); a call without an answer fails the test.
