# TASK-010: Implement customer management

- **Status:** Blocked (rechecked 2026-11-21). Backend [E06-T12](../../backend-api/tasks/active/E06-T12-staff-customers.md) is active; slice 1 landed (`d2e6085`), but no staff customer route has a controller yet. The read slice waits for E06-T12 slice 3.
- **Priority:** P2
- **Plan:** [Commerce workflows](../../plans/03-commerce-workflows.md)
- **Specification:** [Commerce domains](../../specs/commerce-domains.md)
- **Depends on:** [TASK-003](../completed/TASK-003-build-shared-api-and-test-foundations.md), [TASK-006](../completed/TASK-006-build-responsive-application-shells.md), [TASK-020](../completed/TASK-020-adopt-current-identity-and-store-context.md)

## Scope

Implement customer list/detail/address and customer-group workflows using confirmed contracts and data-access permissions.

## Acceptance criteria

- PII is shown only to approved roles and follows the product's masking/access requirements.
- Search, pagination, detail loading, empty/error states, and approved mutations are tested.
- Customer changes invalidate affected customer and group views.

## Backend update (2026-11-20)

The backend processed our six requests on 2026-11-18 ([processing summary](../../backend-api/docs/ADMIN_WEBAPP_REQUESTS_PROCESSING_SUMMARY.md), [ADR-038](../../backend-api/adr/038-admin-client-staff-api-access.md)–041, [admin staff API plan](../../backend-api/plans/admin-staff-api-plan.md)).

- **Planned:** E06-T12: staff customer list, search, detail and group membership with `customer.read`.
- **Field rules** ([ADR-038](../../backend-api/adr/038-admin-client-staff-api-access.md) D7, user decision Q2): `customer.read` shows id, `has_account`, `created_at`, names, company and group memberships in the store. A platform administrator sets further fields per store. Contact details need `customer.contact.read`, and each view is audited. `metadata` is never returned.
- **Next:** wait for E06-T12 to be activated and approved.

## Recheck (2026-11-21): E06-T12 slice 1 (backend `d2e6085`)

Read from backend source (`mnd-store-api` `main`), not only the task brief.

- **Landed:** `customer.read` (V053: `owner`, `manager`; `DefaultStoreRoles` gives it to `manager`), `platform.customer.field_policy.manage`, the `customer_store_order` relation table (filled by order creation, backfilled) and the `customer_field_policy` table (V054). `IamSecurityConfiguration` admits human sessions only on `GET /stores/*/customers`, `GET /stores/*/customers/*`, `GET|PUT /stores/*/customer-field-policy`.
- **Not landed:** no controller serves those paths. The only customer controllers are `CustomerController` (`/customers/{id}`, owner routes), `CustomerAddressController` (`/customers/{id}/addresses`) and `CustomerGroupController` (`/customer-groups`). A call to a staff customer route today reaches no handler. Slice 2 (field policy service and routes, `STORE_SETTINGS_CHANGE` step-up) and slice 3 (list, search, detail, masking, contact-view audit) are open.
- **Already reachable, not used yet:** `/customer-groups` (E06-T07) with `customer.groups.manage`: `GET ?storeId=` (active groups), `POST` (create), `GET /{groupId}/customers` (member **IDs only**: `membershipId, customerId, groupId, groupName`), `PUT|DELETE /{groupId}/customers/{customerId}`. Without the customer list, members can only be shown and added by raw ID, so this is held back for the read slice.
- **Contract to build against once slice 3 lands** (E06-T12 OD7, OD8, approved 2026-11-20):
  - `GET /stores/{storeId}/customers?q=&groupId=&relation=order|group&hasAccount=&createdFrom=&createdTo=&page=0&limit=20` (`limit` ≤ 100, `created_at DESC, id DESC`). `q` 2–100 characters: exact ID, name or company prefix, exact email only with the policy and `customer.contact.read`. Row: `id, hasAccount, createdAt, firstName, lastName, companyName, groups[{id, name}], firstOrderAt, lastOrderAt`.
  - `GET /stores/{storeId}/customers/{customerId}`: base fields, `groups[{id, name, joinedAt}]`, `firstOrderAt`, `lastOrderAt`, policy fields masked per OD4-A, `contactMasked`, `policy`. `404` for missing, deleted or unrelated customers; API keys `403`.
  - `GET /stores/{storeId}/customer-field-policy` (`customer.read` or the platform code); `PUT` platform code plus step-up.
  - Order history link: `GET /stores/{storeId}/orders?customerId=` (live, TASK-011).
- **Next:** start the read slice (list, detail, order-history link, field-policy-aware detail) when E06-T12 slice 3 is committed. Check its row and detail shapes against the backend DTOs at that point; pagination may come inside `data` as for orders (RULES §9).
