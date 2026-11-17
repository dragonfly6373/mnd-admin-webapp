# ADR-001: UI foundation — no CSS or UI frameworks, self-hosted fonts and icons, custom widgets

- **Status:** Accepted (2026-11-17, user decision)
- **Supersedes:** the `CONTEXT.md` §1 proposal of Tailwind CSS and Headless UI; the open "UI framework" question in `specs/platform-architecture.md`.
- **Related:** RULES §6 (styling) and §8 (architecture), Design Plan 4 (theme), [Plan 6: custom UI widgets](../plans/06-custom-ui-widgets.md).

## Context

The visual theme comes from a Tailwind-based sample (`.rules/design/references/enterprise-storefront-sample.html`) that loads Tailwind and Google Fonts from CDNs. The admin app and the static designs already share one SCSS foundation (`src/styles/`), and the static designs must make no external requests.

## Decision

1. **No Tailwind and no other CSS utility framework** (Bootstrap, UnoCSS, and so on), not even through an ADR exception. Styling stays semantic classes and tokens in `src/styles/` (RULES §6).
2. **No external UI component libraries.** That includes MUI, Ant Design, Chakra, Mantine, Headless UI, Radix, React Aria and React Bootstrap. Every widget is built in this repository, under `src/common/components/ui/`, following [Plan 6](../plans/06-custom-ui-widgets.md). Non-UI libraries already adopted stay: React, React Router, TanStack Query, oidc-client-ts.
3. **Fonts are self-hosted.** Inter 4 (Google Fonts v20, SIL OFL 1.1) was downloaded from Google Fonts as variable-weight (400–700) WOFF2 files for the `latin`, `latin-ext` and `vietnamese` subsets. They live in `src/styles/fonts/inter/` with `OFL.txt` and are declared in `src/styles/fonts.scss` with Google's `unicode-range` values, so a browser downloads only the subsets a page uses. No request ever goes to Google.
4. **Icons are the Material Design Icons webfont (MDI 7.4.47), self-hosted.**
   - Only `materialdesignicons-webfont.woff2` and the Pictogrammers licence are vendored (`src/styles/fonts/mdi/`); fonts and icons are Apache-2.0, code MIT.
   - MDI's name→codepoint map is vendored as data (`src/styles/vendor/mdi-icons.scss`). `src/styles/icons.scss` generates `.mdi-<name>` classes **only for the names listed in `$used`**; an unknown name fails the Sass build. MDI's own SCSS isn't used, because it relies on the deprecated `@import`.
   - In React use `<Icon name label?>` (`@common/components/ui/Icon.jsx`); in static HTML use `<span class="mdi mdi-<name>" aria-hidden="true"></span>`.
5. **One copy of every binary in source control** for the app (`src/styles/fonts/`). `npm run design:build` copies them next to the compiled design stylesheet (`.rules/design/output/assets/css/fonts/`), so the same relative `url("fonts/…")` works in both builds. `tests/styles/design-sync.test.js` fails if the two SCSS trees drift apart.

## Consequences

- **Bundle size.** The bundle carries about 143 KB of Inter (only the subsets used are fetched) and a 403 KB icon font, fetched once and cached. The icon font could later be subset to the used glyphs if size matters; that needs a build-time tool, which would need its own decision.
- **Effort and accessibility.** We own accessibility and behaviour for every widget (keyboard, focus, ARIA). Plan 6 adopts the WAI-ARIA Authoring Practices patterns and native elements first, and it requires keyboard tests for every interactive widget.
- **Adding an icon:** add its name (from pictogrammers.com/library/mdi) to `$used` in `icons.scss`, then mirror the change to the design tree.
- **Upgrading MDI:** replace the WOFF2 and regenerate `vendor/mdi-icons.scss` from the new package's `scss/_variables.scss`.
- **Italics:** Inter italics were not downloaded and `font-synthesis` is off, so italic text renders upright. If italics are needed, add the italic files the same way.
