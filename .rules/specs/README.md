# Specifications

These specifications decompose the architecture proposal in [`CONTEXT.md`](../../CONTEXT.md) into implementation-sized areas. They describe intended behavior, not verified backend contracts. Items marked **Needs confirmation** must be resolved against the repository, backend API documentation, and product decisions before implementation depends on them.

## Documents

| Specification | Scope |
| --- | --- |
| [Platform architecture](./platform-architecture.md) | Technology baseline, feature boundaries, repository structure, and open architecture decisions |
| [Identity and routing](./identity-and-routing.md) | Authentication lifecycle, role-based route access, invite completion, and route map |
| [Data and API](./data-and-api.md) | HTTP transport, response envelope, server cache, UI state, and error handling |
| [Application shell and UI](./application-shell-and-ui.md) | Authenticated layouts, navigation, shared operational UI, and accessibility |
| [Commerce domains](./commerce-domains.md) | Catalog, inventory, pricing, store configuration, and customer workflows |
| [Operations and integration](./operations-and-integration.md) | Orders, fulfillment, payments, system operations, and cross-domain recovery |

## Source and status

The architecture proposal is [`CONTEXT.md`](../../CONTEXT.md). No backend implementation or API schema is present in this workspace at the time of decomposition. Route names, roles, payloads, entities, and recovery endpoints in that document are therefore candidates to verify, not confirmed integration contracts.
