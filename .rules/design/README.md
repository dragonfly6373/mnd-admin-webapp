# Static Admin Design Plans

## Objective

Design the admin experience as standalone static HTML pages before implementing React features. Design plans live in `.rules/design/`; future HTML, SCSS, generated CSS, and assets live in `.rules/design/output/`. Existing architecture specifications and implementation tasks remain in `.rules/specs/` and `.rules/tasks/`.

Status (2026-11-17): Plans 1–4 are complete: all 37 route pages, the device-check page and the component reference are delivered, validated and reviewed (Plan 3 batch 5 record). The visual theme comes from the user-supplied sample in `references/` (Plan 4). `output/index.html` is the static dashboard. The shared SCSS, the compiled `assets/css/styles.css`, the `components/page.html` foundation reference, and the `design:build`/`design:watch` scripts exist. Plan 3 is next. The React app consumes the same foundation through `src/styles/` (see `.rules/RULES.md` §6).

## Execution order

| Order | Plan | Deliverable |
| --- | --- | --- |
| 1 | [Shared global styling](./01-global-styling.md) | `variables.scss`, `layout.scss`, and `styles.scss`, compiled to one `styles.css` |
| 2 | [Static home page](./02-static-home-page.md) | `index.html` demonstrating the dashboard and reusable admin shell |
| 3 | [Static components and domain pages](./03-static-components-and-pages.md) | Component reference pages and the complete proposed page inventory using the same stylesheet |
| 4 | [Theme from the storefront sample](./04-storefront-theme.md) | Tokens and component styles adopted from `references/enterprise-storefront-sample.html` |

Implement one plan at a time. Establish the minimal styling foundation first, validate it on the home page, and expand shared styles only when additional components require them.

## Proposed implementation structure

```text
.rules/design/
  README.md
  01-global-styling.md
  02-static-home-page.md
  03-static-components-and-pages.md
  output/
    index.html
    scss/
      variables.scss
      layout.scss
      styles.scss
    assets/
      css/styles.css
      images/
    components/
      page.html
    pages/
      identity/
      system/
      settings/
      catalog/
      inventory/
      pricing/
      customers/
      orders/
      fulfillments/
      payments/
```

Each route-level screen gets its own HTML document. Paths to future implementation files in these plans are relative to `.rules/design/output/` unless stated otherwise. `components/page.html` is the shared component showcase, not a second home page. The page inventory defines filenames; do not overwrite the repository-root React `index.html`, `src/`, or existing app scripts.

## Shared constraints

- Every HTML page links to `assets/css/styles.css` using the correct relative path. Do not load SCSS in browsers.
- Use semantic HTML and shared classes, with no inline styles, page-local style blocks, or duplicated page-specific stylesheets.
- Use synthetic, explicitly labeled sample data. Authentication, permissions, payments, inventory changes, API keys, and blockchain workflows are visual examples, not functioning services.
- Static links navigate to existing HTML documents. Backend URLs and SPA route paths are documentation mappings, not prototype link destinations.
- No React, router, API client, or UI framework is needed for these static designs. A Sass compiler is the only planned styling build addition; select and install it during implementation, not planning.
- Avoid runtime JavaScript initially. Display nonfunctional actions as disabled with visible explanations; use native HTML controls such as `details` where appropriate.
- Target WCAG 2.1 AA, keyboard usability, reduced motion, and narrow-view layouts. Formal accessibility conformance is not implied by visual review.

## Sources and limits

The visual scope comes from [CONTEXT.md](../../CONTEXT.md), especially sections 4 and 6, and [Application Shell and UI](../specs/application-shell-and-ui.md).

The [TASK-001 discovery](../tasks/completed/TASK-001-verify-stack-and-api-contracts.md) and [Data and API](../specs/data-and-api.md) distinguish proposals from available backend contracts. A static mockup must not be used as evidence that an endpoint, role policy, or candidate blockchain schema exists.

Cart is a backend domain but has no agreed admin page in the current route proposal. Do not invent cart screens; record them as a future product decision. Final brand tokens, optional interactions, and additional workflow screens also remain open.

## Completion gate

Each implementation plan records its browser checks and known limitations before completion. The static track can proceed without feature APIs, but does not complete or replace the existing React implementation plans.
