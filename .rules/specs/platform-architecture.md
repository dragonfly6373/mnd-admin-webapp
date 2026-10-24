# Platform Architecture

## Goal

Evolve the current Vite/React starter into a maintainable administrative SPA whose frontend modules align with commerce business domains and have explicit boundaries.

## Proposed structure

- `src/app/`: application bootstrap, providers, configuration, and routing.
- `src/common/`: domain-neutral transport, shared components, hooks, and types.
- `src/features/<domain>/`: domain-owned API clients, hooks, components, pages, types, and utilities.
- Each feature exposes an intentional public API. Other features must not import its private implementation files.
- Feature code may depend on `app` and `common`; `common` must not depend on features. Cross-feature effects use explicit APIs/events or documented query invalidation, not direct mutation of another feature's local state.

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
| Routing | React Router v6 Data APIs | No router is installed. Package/version and adoption are unresolved. | Frontend owner unresolved |
| Server and UI state | TanStack Query v5 plus Zustand or React Context | Neither option is installed; the UI-state alternatives are not selected. | Frontend owner unresolved |
| Forms | React Hook Form and Zod | Neither is installed; contract-derived validation requirements are unavailable. | Frontend owner unresolved |
| Styling/UI | Tailwind CSS and Headless UI | Current styling is plain CSS; neither is installed. Selection is unresolved. | Product/design and frontend owners unresolved |
| HTTP transport | Axios or fetch wrappers | No frontend client exists. Backend IAM controllers currently use `Authorization: Bearer`; the frontend transport choice and broader gateway/header behavior remain unresolved. | Frontend and security owners unresolved |
| Test/lint tooling | Not selected | Only build/dev/preview scripts exist; test runner, lint rules, and type-check approach are unresolved. | Engineering owner unresolved |
| Domain boundaries | Nine backend-aligned feature areas | The backend SAD confirms nine modules, including cart, catalog/inventory, and OMS/fulfillment. Frontend route/API coverage and product ownership remain incomplete; see [Data and API](./data-and-api.md). | Product/domain owners unresolved |

No dependency choice above is approved by this discovery. The repository manifest and source are evidence only for the current baseline, not for what the final product should adopt.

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
