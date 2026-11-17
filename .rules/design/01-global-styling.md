# Design Plan 1: Global SCSS Foundation

- **Status:** Completed (2026-11-17). Verification record below.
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

## Verification record (2026-11-17)

**Tooling:** `sass` 1.106.1 (dev dependency). Commands: `npm run design:build` (one-off) and `npm run design:watch`. Both compile only `scss/styles.scss` to `assets/css/styles.css`, with `import` and `global-builtin` deprecations treated as errors.

**Build and static checks**
- `npm run design:build` succeeds with no Sass errors or warnings and produces one stylesheet (98 rules, a single `:root` token block).
- `components/page.html` links only `../assets/css/styles.css`. It has no `style=` attributes and no `<style>` blocks.
- `layout.scss` and `styles.scss` contain no hardcoded colors. All colors come from `variables.scss`.
- `npm run build` (React) still succeeds. The design build writes only to `.rules/design/output/assets/css/`.
- The React app uses the same foundation through `src/styles/` (see `.rules/RULES.md` §6). At verification time those files matched these sources, apart from the module filename (`variable` vs `variables`).

**Browser checks.** Headless Chrome via DevTools Protocol, run against `components/page.html` served over local HTTP:

| Viewport | Page overflow | Shell | Metrics cols | Settings cols | Table |
| --- | --- | --- | --- | --- | --- |
| 360 | None | Stacked | 1 | 1 | Scrolls inside its labeled region |
| 768 | None | Stacked | 2 | 2 | Scrolls inside its labeled region |
| 1440 | None | Sidebar 256px + content | 4 | 2 | Fits |
| 1280 at 200% zoom (640 CSS px) | None | Stacked | 1 | 1 | Scrolls inside its labeled region |
| 1440 at 200% zoom (720 CSS px) | None | Stacked | 1 | 1 | Scrolls inside its labeled region |

- No element extends past the viewport, and no buttons, fields, badges, or nav links clip their text, at any width tested.
- The stylesheet request returned 200. The only 4xx was the browser's automatic `/favicon.ico` request.
- **Keyboard:** the first Tab shows the skip link. All 14 focus stops checked (links, buttons, inputs, select) show the 3px `--color-focus` outline.
- **Reduced motion:** the `.button` transition is 150ms by default and drops to about 0.01ms under `prefers-reduced-motion: reduce`.
- **Contrast** (WCAG 2.1, from tokens): all 18 text pairs are at least 5.6:1 (requirement 4.5:1). The control border is 4.16:1 and the focus ring is at least 5.39:1 (requirement 3:1 for both).
- **Narrow navigation:** below 75rem the sidebar stacks above the content as a plain, fully visible list. No menu toggle or JavaScript is needed.

**Known limitations**
- Only Chromium was tested. Firefox, Safari, real mobile devices, screen readers, and Windows High Contrast mode have not been checked. This is not a formal WCAG conformance claim.
- `auth-layout` reserves a full viewport height (`100svh`). That is correct for a real sign-in page, but it leaves empty space around the specimen in the showcase.
- Inside a card at wide widths, `.page-actions > .button` (`flex: 1 1 auto`) stretches a single button to the full card width (see the disabled Save specimen). Decide whether that is intended when the home page (Design Plan 2) uses page actions.
- The home page, domain pages, and image assets are out of scope here (Design Plans 2 and 3).
