# TASK-009: Implement store configuration

- **Status:** Blocked (2026-11-17). Store settings and sales channels are secret-key-only, and the app cannot discover store IDs. Waiting on `ADMIN-REQ-2026-11-17-human-session-admin-endpoints.md` and `ADMIN-REQ-2026-11-17-current-identity-permissions.md`. Discovery: [TASK-007](./TASK-007-implement-catalog-and-inventory.md#discovery-2026-11-17).
- **Priority:** P2
- **Plan:** [Commerce workflows](../../plans/03-commerce-workflows.md)
- **Specification:** [Commerce domains](../../specs/commerce-domains.md)
- **Depends on:** [TASK-003](../completed/TASK-003-build-shared-api-and-test-foundations.md), [TASK-006](../completed/TASK-006-build-responsive-application-shells.md)

## Scope

Implement approved store defaults, currencies/locales, regions/tax configuration, and sales-channel management. Keep security-sensitive API-key operations aligned with IAM ownership and approved secret handling.

## Acceptance criteria

- Settings forms read and update only verified backend-supported fields.
- Save/cancel, validation, and unsaved-change behavior are tested.
- Channel, currency, and locale context updates affect dependent views predictably.

## Note from TASK-019 (2026-11-17)

`features/storeconfig` now provides the current-store context: `StoreProvider`, `useCurrentStore`, `StorePicker` in the header, and `RequireStore`. The store ID is **provisional**: typed in by hand until `GET /iam/me`. Build store selection on this context instead of a second one.

