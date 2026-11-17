# Design Plan 2: Static Home Page

- **Status:** Complete (2026-11-17)
- **Depends on:** [Global SCSS Foundation](./01-global-styling.md)
- **Primary deliverable:** `.rules/design/output/index.html`

## Outcome

Create a static admin dashboard that establishes the common visual shell and serves as the starting point for browsing the static designs. This is not a replacement for the repository-root React entry point.

## Page composition

| Region | Planned content | Shared styles/patterns |
| --- | --- | --- |
| Skip link | Jump to main content | Focus and accessibility utilities |
| Sidebar | MND Admin identity; overview; catalog, inventory, pricing, customers, orders, fulfillment, payment, system, and settings groups | Navigation, active item, grouped links |
| Workspace header | Sample workspace/channel and currency; notification and profile presentation | Header, context fields, avatar, badge |
| Page heading | Dashboard title, breadcrumb, sample-data notice | Page header, breadcrumbs, alert |
| Summary grid | Illustrative order, sales, low-stock, and operational-attention metrics | Metric cards, number/currency formatting |
| Main content | Recent sample orders and operational activity | Responsive table, status badges, timeline |
| Attention panel | Sample stock warnings and workflow failures | Alert/list cards with explicit text states |
| Design navigation | Link to the component showcase and completed static page families | Shared links and cards |

Metrics must be coherent with the displayed fixtures, marked as sample data, and must not claim live synchronization. Do not present a static filter or selector as a working data operation.

## Work sequence

1. Create semantic `header`, `nav`, `main`, and section landmarks with one descriptive `h1`, a document title, language, and viewport metadata.
2. Load the shared compiled stylesheet using `./assets/css/styles.css`; use local assets or system fonts.
3. Build the operational shell and sample dashboard content using shared classes from Plan 1.
4. Provide a narrow-screen navigation pattern using normal links or native `details`; keep navigation keyboard accessible without requiring JavaScript.
5. Link only to prototype pages that exist. Until later pages are delivered, render planned destinations as labeled non-link text rather than dead links.
6. Mark unavailable backend actions as disabled or explanatory text. Do not include working form submissions, auth requests, or simulated financial success.
7. Use this page as the reference when composing the remaining operational pages.

## Acceptance criteria

- `.rules/design/output/index.html` is a complete standalone HTML document, separate from the root React entry point.
- The shared shell, dashboard content, and visible sample-data notice are present.
- All presentation comes from the common stylesheet; there are no inline styles or page-local CSS.
- Existing links resolve locally to delivered pages; planned destinations are not broken links.
- At 360, 768, and 1440 CSS pixels, navigation and main content are usable without document-wide horizontal overflow.
- Keyboard users can reach content and navigation with visible focus; tables have captions/headings, and states are communicated with text.
- No backend requests, credentials, role enforcement, or live-data claims are introduced.

## Verification

Compile shared SCSS, serve the prototype locally, and inspect the home page in a browser. Check styles/assets load, keyboard order, 200% zoom, reduced motion, responsive widths, and local navigation. Recheck the home page when shared component CSS changes during Plan 3.

## Completion record (2026-11-17)

- **Delivered.** `.rules/design/output/index.html`: a standalone dashboard that mirrors the React shell structure:
  - a no-JS `<details>` Menu on narrow screens; on wide screens it is always open where `::details-content` is supported (Chromium 131+, recent Safari and Firefox), and older browsers keep it as a disclosure;
  - a header with sample store, channel and currency as text, plus notification and profile presentation;
  - breadcrumbs, `h1` and a disabled Export button with an explanation;
  - a sample-data notice;
  - four metrics consistent with the fixtures (5 orders; paid sales 450.000 + 1.200.000 + 890.000 = 2.540.000 ₫; 3 low-stock variants + 1 failed workflow = 4 needing attention);
  - a captioned order table, an attention panel, an activity timeline, and design navigation.
  - Planned destinations are labelled text, not links.
- **Shared styles** (in both `src/styles/` and `scss/`, identical): `.nav-disclosure` (frame and margin reset, summary styling, and the wide-screen `@supports selector(::details-content)` rule).
- **Checks.**
  - No inline styles and no scripts (grep).
  - With JavaScript disabled, the only requests are `index.html`, `assets/css/styles.css` and the browser's favicon probe; every link (`#main-content`, `./index.html`, `./components/page.html`) returns 200.
  - Headless Chrome at 360, 720 (about 200% zoom of 1440), 768 and 1440 px: no horizontal overflow. The Menu summary shows below 75rem and hides at 1440 with the nav visible.
  - Keyboard at 360 px: skip link → Menu → orders table region → Component reference; Enter on Menu opens the nav.
  - Reduced motion is covered by the shared-stylesheet test (`tests/styles/reduced-motion.test.js`).
- **Limitations.**
  - At 360 px the header (context, notifications, profile) wraps to three lines, so the `h1` starts about 416 px down. Revisit when TASK-009 defines the real context controls.
  - No favicon asset.
  - No 200% zoom test with a real browser zoom (approximated by viewport width).

