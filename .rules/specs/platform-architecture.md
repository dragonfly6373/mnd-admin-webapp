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

### Needs confirmation before implementation

1. The repository currently declares React 19.1 and JavaScript JSX, with Vite 6.3; no TypeScript config, router, query, form, styling, test, or lint dependencies are declared.
2. Choose whether to retain React 19 or align to React 18, and whether/how to migrate JavaScript to TypeScript.
3. Choose one implementation for each alternative (Context vs Zustand; Axios vs fetch; Tailwind vs another styling approach).
4. Confirm backend module ownership and obtain authoritative API/OpenAPI contracts.
5. Determine whether OpenAPI generation is available and where its source/schema lives.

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
