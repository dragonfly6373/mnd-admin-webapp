# Design Plan 1: Global SCSS Foundation

- **Status:** Planned
- **Depends on:** None
- **Output location:** `.rules/design/output`

## Outcome

Provide one styling foundation shared by the static home page, component showcase, and every domain page.

## File responsibilities

| Planned file | Responsibility |
| --- | --- |
| `scss/variables.scss` | Semantic color, typography, spacing, border, radius, shadow, layer, shell-width, and breakpoint tokens |
| `scss/layout.scss` | Auth, root/operational, and settings layouts; sidebar/header/content regions; responsive grids, page headers, and content containment |
| `scss/styles.scss` | Single Sass entry point; baseline/reset, typography, components, states, and small shared utilities |
| `assets/css/styles.css` | Generated browser stylesheet consumed by all HTML documents |

Use Sass `@use` rather than legacy `@import`. `styles.scss` loads the tokens and layout module once; `layout.scss` accesses tokens through its own `@use`. Each module declares only the dependencies it needs. Compile only `styles.scss`, not every SCSS file independently.

Prefer CSS custom properties for reusable visual tokens, with Sass values for compile-time media-query breakpoints. Avoid hardcoded per-page colors, spacing, or dimensions when an existing token fits.

## Work sequence

1. Define semantic tokens for backgrounds/surfaces, text/muted text, borders, accents, focus, and success/warning/danger/info states.
2. Use the starter's restrained green/neutral palette as an initial visual reference, not an approved brand identity. Start with a system font stack; avoid required external font or asset requests.
3. Establish box sizing, body defaults, semantic heading/text styles, link states, accessible focus styles, form inheritance, and reduced-motion behavior.
4. Define reusable layout classes: `app-shell`, `app-sidebar`, `app-header`, `page-content`, `page-header`, `page-actions`, `content-grid`, `settings-layout`, and `auth-layout`.
5. Add component classes as demonstrated by the home page and component showcase: cards, metrics, buttons, fields, badges, tables, toolbars, pagination, alerts, and timelines.
6. Add a repository-local Sass development dependency and dedicated design build/watch scripts during implementation. Preserve all current React scripts and dependency versions; document the selected compiler version and commands.
7. Document stylesheet ownership and class usage in the component showcase as examples are implemented.

## Responsive and accessibility rules

- Verify widths of 360, 768, and 1440 CSS pixels. Narrow layouts stack cards/actions and provide an accessible navigation alternative.
- Keep wide tables in labeled horizontal-scroll regions; do not create document-wide horizontal overflow.
- Maintain visible keyboard focus, sufficient text/control contrast, and non-color-only state indicators.
- Avoid fixed heights that clip translated or zoomed text. At 200% zoom, primary content and controls remain usable.
- Define overlays and elevated layers centrally, but do not imply that CSS alone provides modal focus trapping.
- Preserve reduced-motion support; animation must not be needed to understand state.

## Acceptance criteria

- The three requested SCSS files have distinct responsibilities and compile to one stylesheet without Sass errors.
- Home, showcase, auth, operational, and settings examples all consume that same CSS output.
- No page-local stylesheet, inline style, or duplicate token definitions are needed for planned page families.
- Design compilation does not replace or alter the React entry point or existing build behavior.
- The design build command succeeds, browser stylesheet requests return successfully, and representative layouts pass the viewport/zoom checks above.

## Verification

Run the dedicated design stylesheet build after it exists. Inspect the home page and showcase in a browser for focus, overflow, reduced motion, and shared styling. Run the existing app build if package manifests or tooling change. Do not add test tooling solely for static documentation.
