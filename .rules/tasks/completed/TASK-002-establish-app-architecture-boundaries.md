# TASK-002: Establish app architecture boundaries

- **Status:** Completed (2026-11-17). All acceptance criteria met; verification below.
- **Priority:** P0
- **Plan:** [Foundation and contract discovery](../../plans/01-foundation-and-contract-discovery.md)
- **Specification:** [Platform architecture](../../specs/platform-architecture.md)
- **Depends on:** [TASK-001](../completed/TASK-001-verify-stack-and-api-contracts.md)

## Scope

Create the agreed app/common/feature structure, configure aliases and selected language/build conventions, and enforce feature public APIs and one-way shared-layer imports using the selected tooling.

## Confirmed decisions (2026-11-17, user)

- **Language:** Stay on JavaScript/JSX. No TypeScript migration now; revisit if a backend OpenAPI artifact makes generated types available.
- **Boundary enforcement:** ESLint flat config with `eslint-plugin-boundaries`. Allowed direction is `app` → `features` → `common`. Other features may import a feature only through its public `index.js`. Add a `lint` npm script.
- **Styling:** Already decided. Use the shared SCSS foundation in `src/styles/` (`.rules/RULES.md` §6). Features do not add their own stylesheets.
- **Path aliases:** `@app/*`, `@common/*`, `@features/*` (proposed in-session; user proceeded with them).
- **Still open:** the test runner (needed by TASK-003).

## Acceptance criteria

- The agreed directory boundaries exist without unrelated starter behavior being silently discarded.
- Valid imports build; representative prohibited deep cross-feature and common-to-feature imports fail lint/build checks.
- The structure and enforcement rules are documented and use confirmed stack decisions.

## Implementation decisions (2026-11-17)

- **Entry stays at `src/main.jsx`.** CONTEXT.md proposed `src/app/main.tsx`. Keeping the Vite default means `index.html` and RULES §6 stay unchanged. `App.jsx` moved to `src/app/App.jsx`, and its behavior is unchanged.
- **No `features → app` imports.** This deviates from the spec's earlier "features may depend on app". `app` composes features (router, providers), so allowing the reverse would create cycles. App-wide config that features need belongs in `common/`. The spec has been updated.
- **8 feature folders, `cart` deferred.** Folders: `iam`, `customer`, `catalog` (includes inventory), `pricing`, `oms` (includes fulfillment), `payment`, `storeconfig`, `system`. Each contains only a public `index.js`. `cart` has no agreed admin scope (design README, data spec). `src/common/` holds only `.gitkeep` until TASK-003.
- **Aliases have one source.** `jsconfig.json` `paths` is read by Vite (`vite.config.js`), by ESLint (`eslint-import-resolver-typescript`), and by editors. CONTEXT.md proposed a single `@/` alias. The per-layer aliases were chosen instead because they make the layer visible in each import.
- **Fixed a starter bug: the app never rendered.** With no React plugin, esbuild emitted the classic `React.createElement` calls, and no file imported `React`. Both build and dev failed at runtime with `ReferenceError: React is not defined`. Added `@vitejs/plugin-react` 5.2.0 (the latest compatible with Vite 6; 6.x requires Vite 8) for the automatic JSX runtime and Fast Refresh.
- **Dev dependencies added (exact pins):** `eslint` 10.15.0, `@eslint/js` 10.0.1, `globals` 17.14.0, `eslint-plugin-boundaries` 7.4.4, `eslint-plugin-react-hooks` 7.1.1, `eslint-import-resolver-typescript` 4.4.5, `@vitejs/plugin-react` 5.2.0. New script: `lint` (`eslint .`).
- **Documentation:** `.rules/RULES.md` §8 (mandatory rules) and `specs/platform-architecture.md` (decisions table).

## Verification (2026-11-17)

- `npm run lint`: passes, with 0 problems.
- `npm run build`: passes.
- **Runtime:** headless Chrome loaded both `vite preview` and `vite dev`. `#root` renders the skip link, header, and main content, and the SCSS tokens apply. The only console error is the browser's automatic `/favicon.ico` 404. Before the plugin fix, the same check failed with `React is not defined`.
- **Boundary fixtures:** temporary files under `src/` were linted with the project config, the valid ones were bundled with the project Vite config, and all fixtures were then removed. All 14 checks passed:
  - Allowed: app → `@features/catalog`; app → `@common/...`; feature → another feature's `index.js`; feature → `@common/...`; feature → its own private file (relative).
  - Rejected by `boundaries/dependencies`: app → `@features/catalog/components/...`; feature → another feature's private file via the alias; the same import via a relative `../catalog/...` path; common → feature; feature → app; common → app.
  - Rejected by `boundaries/no-unknown-files`: a file outside every layer.
  - Bundled successfully: all allowed imports, through the aliases.
  - Rejected by the Vite build: an unresolvable alias import. ESLint treats it as external and does not flag it.

**Limitation:** the fixture script was a one-off verification and is not committed. TASK-003 should turn these cases into a permanent regression test once its test runner is chosen, for example ESLint `RuleTester` or a Node test that lints fixture files.
