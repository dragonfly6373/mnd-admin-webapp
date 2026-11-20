# Platform Architecture

## Goal

Evolve the current Vite/React starter into a maintainable administrative SPA whose frontend modules align with commerce business domains and have explicit boundaries.

## Proposed structure

- `src/app/`: application bootstrap, providers, configuration, and routing.
- `src/common/`: domain-neutral transport, shared components, hooks, and types.
- `src/features/<domain>/`: domain-owned API clients, hooks, components, pages, types, and utilities.
- Each feature exposes an intentional public API. Other features must not import its private implementation files.
- Dependencies run one way: `app` → `features` → `common`. `common` must not depend on features or `app`, and features must not depend on `app`, because `app` composes features and the reverse would create cycles. Cross-feature effects use explicit APIs/events or documented query invalidation, not direct mutation of another feature's local state. *(Updated 2026-11-17 by TASK-002; enforced by ESLint, see `.rules/RULES.md` §8.)*

The proposal names `iam`, `customer`, `catalog`, `pricing`, `cart`, `oms`, `payment`, `storeconfig`, and `system`. The route and integration matrices do not fully cover `cart`; inventory and fulfillment are also grouped inconsistently. Confirm ownership before fixing the final folder boundaries.

## Technology baseline

The source proposal mentions React 18, React Router 6, TanStack Query 5, Zustand or Context, React Hook Form, Zod, Tailwind/Headless UI, Axios or fetch wrappers, and TypeScript 5/OpenAPI generation. These are candidate choices, not approved dependencies.

## TASK-001 discovery record (2026-10-24)

### Verified repository baseline

- `package.json` declares React and React DOM `^19.1.0` and Vite `^6.3.5`; `npm ls --depth=0` resolves React/React DOM `19.3.1` and Vite `6.4.5` in the current install.
- The application is JavaScript/JSX (`src/App.jsx`, `src/main.jsx`) with a single global CSS file (`src/style.css`). There is no TypeScript configuration.
- The only declared dependencies are React, React DOM, and Vite. No router, query/state, form, component/styling, API transport, test, lint, or OpenAPI-generation package is declared.
- Available npm scripts are `dev`, `build`, and `preview`; no test, lint, or type-check script is configured.
- The implementation is a starter page, not an administrative application or API client.

### Decisions and evidence status

| Area | Proposal in `CONTEXT.md` | Evidence and disposition | Owner |
| --- | --- | --- | --- |
| React version | React 18 | Conflicts with the declared React `^19.1.0` baseline and installed `19.3.1`. Retain React 19 or downgrade: unresolved; no compatibility requirement justifying a change is recorded. | Project/engineering owner unresolved |
| TypeScript | TypeScript 5 and OpenAPI-generated types | Current source is JSX; no TypeScript configuration or contract source exists. Migration scope and generation approach unresolved. | Frontend owner unresolved |
| Routing | React Router v6 Data APIs | `react-router` 7.18.5 (`createBrowserRouter`; the v6 Data API successor), adopted in TASK-005. | TASK-005 |
| Server and UI state | TanStack Query v5 plus Zustand or React Context | Neither option is installed; the UI-state alternatives are not selected. | Frontend owner unresolved |
| Forms | React Hook Form and Zod | Neither is installed; contract-derived validation requirements are unavailable. | Frontend owner unresolved |
| Styling/UI | Tailwind CSS and Headless UI | Current styling is plain CSS; neither is installed. Selection is unresolved. | Product/design and frontend owners unresolved |
| HTTP transport | Axios or fetch wrappers | No frontend client exists. Backend IAM controllers currently use `Authorization: Bearer`; the frontend transport choice and broader gateway/header behavior remain unresolved. | Frontend and security owners unresolved |
| Test/lint tooling | Not selected | Only build/dev/preview scripts exist; test runner, lint rules, and type-check approach are unresolved. | Engineering owner unresolved |
| Domain boundaries | Nine backend-aligned feature areas | The backend SAD confirms nine modules, including cart, catalog/inventory, and OMS/fulfillment. Frontend route/API coverage and product ownership remain incomplete; see [Data and API](./data-and-api.md). | Product/domain owners unresolved |

No dependency choice above is approved by this discovery. The repository manifest and source are evidence only for the current baseline, not for what the final product should adopt.

### Decisions recorded after discovery (2026-11-17)

The discovery table above is kept as the 2026-10-24 record. These decisions have since been confirmed:

| Area | Decision | Source |
| --- | --- | --- |
| React version | React 19 retained (`^19.1.0`); no downgrade. | Current baseline; no conflicting requirement raised. |
| TypeScript | Stay on JavaScript/JSX for now; revisit if an OpenAPI artifact becomes available. | User decision, recorded in TASK-002 |
| Styling/UI | Sass (SCSS) foundation in `src/styles/` (`variable.scss`, `layout.scss`, `style.scss`), shared with the static design track. Tailwind/Headless UI are not adopted. | `.rules/RULES.md` §6; Design Plan 1 |
| Lint / boundaries | ESLint flat config with `eslint-plugin-boundaries`. | User decision, recorded in TASK-002 |
| Structure and aliases | `src/main.jsx` entry; `src/app`, `src/common`, `src/features/<domain>` (8 domains; `cart` deferred); aliases `@app/*`, `@common/*`, `@features/*` defined once in `jsconfig.json`. | TASK-002; `.rules/RULES.md` §8 |
| JSX build | `@vitejs/plugin-react` 5.2.0 (automatic JSX runtime, Fast Refresh); latest Vite-6-compatible version. | TASK-002 (fixed starter that failed at runtime with `React is not defined`) |
| Test tooling | Vitest 5.1.0 + jsdom + Testing Library; `npm test`. Browser UI tests: Playwright 1.65.1 (Chromium, desktop and phone width) against a stubbed `/api`; `npm run test:e2e`. | User decision, TASK-003; Playwright TASK-020 |
| Server state | TanStack Query 5.107.1 (`createQueryClient`, `createQueryKeys`). | User decision, TASK-003 |
| HTTP transport | Native `fetch` wrapper in `src/common/api/http-client.js`; no Axios. | User decision, TASK-003 |

UI-state library, forms/validation, and OpenAPI generation remain unresolved. (Router: decided in TASK-005. Styling and UI components: decided by ADR-001, which rules out Tailwind and Headless UI; the widgets are our own and the fonts and icons are self-hosted.)

### Needs confirmation before implementation

1. Decide whether to retain React 19 and whether/how to migrate JavaScript to TypeScript.
2. Select the router, server/UI state, form/validation, styling, transport, test, lint, and type-check tooling.
3. Confirm frontend route coverage and product ownership for `cart`, inventory, and fulfillment.
4. Use the sibling backend SAD and current controller implementations as the available source of record; request a canonical OpenAPI artifact if generated contracts are required.
5. Decide whether OpenAPI generation is available and where its source/schema should live.

## Quality constraints

- Preserve public feature boundaries and enforce them with the repository's selected lint/build tooling.
- Keep shared infrastructure domain-neutral.
- Add a focused test strategy with the foundation work; do not treat a successful production build as sufficient functional verification.
- Client-side role checks improve navigation and UX but are not a substitute for backend authorization.

## Acceptance criteria

- Technology and domain-boundary decisions are recorded with evidence or explicit owners for unresolved decisions.
- The folder/module structure and import rules are agreed before feature implementation.
- The selected stack is compatible with the actual repository baseline and available backend contracts.

## Source mapping

Primarily `CONTEXT.md` sections 1–2 and the actual repository manifests/source files. See also [Data and API](./data-and-api.md).
