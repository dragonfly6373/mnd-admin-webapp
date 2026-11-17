# Design Plan 4: Theme from the Enterprise Storefront Sample

- **Status:** Complete (2026-11-17)
- **Source:** [`references/enterprise-storefront-sample.html`](./references/enterprise-storefront-sample.html), a user-supplied sample ("NexusCommerce — Enterprise & Retail Storefront"), saved unmodified as a visual reference.
- **Applies to:** the shared tokens and components in `src/styles/` (React app) and `.rules/design/output/scss/` (static designs). The two trees stay identical.

## What the sample establishes

The sample is a storefront, not an admin screen. Only its **visual language** is adopted:

- **Shell:** a dark charcoal sidebar with full-bleed navigation rows and a blue left indicator on the current page; a white, sticky top bar with a bottom border; a cool light-grey canvas.
- **Colour roles:** blue for primary actions, links and focus; green for commit actions ("Cart", "Complete order"); emerald, amber, red and blue tints for status.
- **Density:** 13–14 px UI text, 11–12 px uppercase labels, 36 px controls, small radii (4–8 px), soft shadows.
- **Components:** cards with a light border and `rounded-lg`; tabs with uppercase labels and a 2 px blue underline; bordered square badges; tables with an uppercase grey header row; drawer and toast surfaces.

## Token mapping

| Role | Sample (Tailwind) | Token | Value | Note |
| --- | --- | --- | --- | --- |
| Canvas | `#f4f5f7` | `--color-background` | `#f4f5f7` | |
| Surface / muted | white / gray-100 | `--color-surface` / `--color-surface-muted` | `#ffffff` / `#f3f4f6` | |
| Text | gray-800 | `--color-text` | `#1f2937` | |
| Secondary text | gray-500 `#6b7280` | `--color-text-muted` | `#4b5563` | **Darkened:** sample gives 4.43:1 on the canvas |
| Borders | gray-200 | `--color-border` | `#e5e7eb` | |
| Button border | gray-300 | `--color-button-border` | `#d1d5db` | Adopted: the label identifies the button |
| Input border | gray-300 `#d1d5db` | `--color-control-border` | `#6b7280` | **Darkened:** an empty input's border needs 3:1 (sample 1.47:1) |
| Primary | blue-500 `#3b82f6` | `--color-primary` / `-hover` | `#2563eb` / `#1d4ed8` | **Darkened:** white text needs 4.5:1 (sample 3.68:1) |
| Commit action | lime `#65a30d` | `--color-action` / `-hover` | `#4d7c0f` / `#3f6212` | **Darkened:** sample 3.09:1; new `.button--action` |
| Accent | lime `#65a30d` | `--color-accent` | `#65a30d` | Dots and highlights only, never text |
| Focus | blue | `--color-focus` | `#2563eb` | `--color-sidebar-focus` `#60a5fa` on the dark sidebar |
| Success / warning / danger / info | emerald, amber, red, blue tints | `--color-{tone}` / `-surface` | `#047857`, `#b45309`, `#b91c1c`, `#1d4ed8` on `-50` tints | All at least 4.8:1 |
| Sidebar | `#1e1e1e`, `#2a2a2a` hover, `#2c2c2c` active, `#2e2e2e` divider | `--color-sidebar*` | same | Text `#d1d5db`, muted `#9ca3af`, indicator `#3b82f6` |
| Type | Inter; 11–14 px | `--font-body`, `--text-*` | Inter (self-hosted, ADR-001), system fallback; xs 12, sm 13, base 14, lg 16, xl 18, 2xl 24 px | |
| Shape | rounded / -md / -lg | `--radius-sm/md/lg` | 4 / 6 / 8 px | |
| Shadow | `shadow-sm`, `shadow-2xl` | `--shadow-sm`, `--shadow-lg` | Tailwind-equivalent values | |
| Sizes | — | `--control-height`, `--nav-indicator-width`, `--tab-indicator-width`, `--focus-width` | 36, 4, 2, 2 px | |

Contrast was computed for every text/background and non-text pair above (WCAG 2.1 AA: 4.5:1 for text, 3:1 for UI boundaries and focus indicators).

## Component changes

- **Layout:** dark `.app-sidebar` (also the static `.nav-disclosure` Menu); sticky `.app-header`. On wide screens the sidebar is sticky with its own scroll and a thin scrollbar. Page padding is 16/24 px.
- **Navigation:** sidebar rows are full-bleed with the blue current-page indicator, and the focus ring is inset and light blue on the dark background. Light navigation lists (the settings nav) keep a surface-muted highlight with a blue indicator.
- **Brand mark:** a charcoal circle with white initials. The avatar is a light circle.
- **Buttons:** 13 px semibold with a subtle shadow; secondary buttons use the light border; new `.button--action` (green) for commit actions. Disabled stays dashed and flat.
- **Badges:** square-ish (4 px), with a tinted border (`color-mix` of the text colour).
- **Tabs:** uppercase 13 px with a 2 px underline. **Tables:** uppercase 12 px muted header cells.
- **Headings:** 700 weight; `h1` is 24 px. **Body:** `--text-base` (14 px) on `body`, while the root stays 100% so `rem` tokens keep their meaning.

## Not adopted

- **Tailwind CDN and utility classes:** RULES §6 forbids utility frameworks without an ADR. Everything is expressed as tokens and the existing semantic classes.
- **Google Fonts request:** pages make no external requests. *Update 2026-11-17 (ADR-001):* Inter is now **downloaded from Google Fonts and self-hosted** (`latin`, `latin-ext` and `vietnamese` subsets, variable 400–700) in `src/styles/fonts/inter/`. Icons use the self-hosted Material Design Icons webfont.
- **Storefront content and behaviour:** product grid, cart drawer, store credit, B2B tiers, the currency switcher, and its `onclick` scripts. These belong to a storefront, not this admin.
- **Dark toasts:** toasts keep the tone colours, because danger and warning must stay distinguishable.
- **Off-canvas mobile sidebar with backdrop:** the existing Menu disclosure is kept (keyboard and no-JS friendly).
- **WebKit-only scrollbar styling:** replaced by the standard `scrollbar-width` and `scrollbar-color` on the sidebar.

## Verification (2026-11-17)

- The SCSS trees are identical; `npm run design:build` passes with no warnings.
- **React app:** `npm run lint` clean; `npm test` 168 passed, including the reduced-motion and focus-ring stylesheet test; `npm run build` passes.
- **Static designs:** 39 documents pass the link, fragment, id and stylesheet checks.
- **Headless Chrome:**
  - static dashboard, order detail and component reference at 1440 px; dashboard at 360 px;
  - React sign-in, signed-in shell at 1440 px (sticky header and sidebar confirmed), and the open Menu at 390 px;
  - no horizontal overflow and no page errors.
