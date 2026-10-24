# Design Plan 2: Static Home Page

- **Status:** Planned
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
