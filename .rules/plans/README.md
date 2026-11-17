# Implementation Plans

Plans are sequenced to resolve foundational unknowns before feature work. Each plan links to implementation-sized backlog tasks in [`../tasks/backlog/`](../tasks/backlog/) and governing specifications in [`../specs/`](../specs/).

| Order | Plan | Outcome |
| --- | --- | --- |
| 1 | [Foundation and contract discovery](./01-foundation-and-contract-discovery.md) | Verified technical baseline, backend contract sources, and app/test foundations |
| 2 | [Identity and application shell](./02-identity-and-application-shell.md) | Authentication, guarded routes, and shared operational/settings layouts |
| 3 | [Commerce workflows](./03-commerce-workflows.md) | Catalog/inventory, pricing, store configuration, and customer workflows |
| 4 | [Operations and finance](./04-operations-and-finance.md) | OMS/fulfillment, payments, and system operations |
| 5 | [Integration and readiness](./05-integration-and-readiness.md) | Cross-domain recovery, end-to-end verification, and release readiness |
| 6 | [Custom UI widget library](./06-custom-ui-widgets.md) | Our own accessible widgets (ADR-001: no UI or CSS frameworks); approved; phases A and B complete (TASK-016, TASK-017) |

**Status (2026-11-17):** Plans 1–2 are complete. Plans 3–4 (TASK-007 to TASK-013) are **blocked**: the backend has no staff-facing domain APIs yet. Requested in `.rules/backend-api/input/ADMIN-REQ-2026-11-17-admin-api-inventory.md`. Meanwhile the static design track proceeds.

This is a proposed order, not a delivery commitment. Actual priorities and scope should be re-ranked after backend contracts, product priorities, and security requirements are confirmed.

## Static design track

The user-requested [Static Admin Design Plans](../design/README.md) live in `.rules/design/`. They sequence shared SCSS, a static home page, and reusable component/domain HTML pages. This design-only track preserves the React application and does not require feature APIs or resolve outstanding role/product decisions.
