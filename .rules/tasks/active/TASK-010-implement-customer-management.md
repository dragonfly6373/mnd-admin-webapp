# TASK-010: Implement customer management

- **Status:** Active, read slice done (2026-11-23). Customer list and detail ship against backend [E06-T12](../../backend-api/tasks/completed/E06-T12-staff-customers.md) (approved 2026-11-21, slices `36da45a`, `6fe522c`). Remaining in scope: customer-group management (`/customer-groups`, `customer.groups.manage`) and the platform field-policy editor (`PUT /stores/{storeId}/customer-field-policy`). Customer writes do not exist on the backend (`customer.manage` is not defined).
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

## Read slice (2026-11-23): backend E06-T12 slices 2 and 3

Checked against backend source (`mnd-store-api` `main`: `CustomerStaffController`, `StaffCustomer*` DTOs, `CustomerFieldPolicyView`), not only the brief.

**Contract as built**
- `GET /stores/{storeId}/customers?q=&groupId=&relation=order|group&hasAccount=&createdFrom=&createdTo=&page=0&limit=20` returns `{ data, total, page, limit }` inside `data`, like orders. `q` must be 2–100 characters after trimming (a pattern `400` otherwise), so the app keeps shorter text in the URL and does not send it.
- `GET /stores/{storeId}/customers/{customerId}`: a field the policy does not allow is `null`, and `policy` says which fields are allowed (S3-b). `addresses` is `null` when not allowed, and a list (possibly empty) when allowed. `contactMasked` is true only when the policy allows a contact field and the caller lacks `customer.contact.read` (S3-a).
- Not used: `GET /stores/{storeId}/customer-field-policy`, because the detail already carries `policy`.

**Delivered**
- `src/features/customer/`: `api/customer-api.js` (list and detail), `hooks/useCustomers.js` (`customerKeys`, `useCustomerAccess`; the detail is not refetched on window focus, because each full contact view is audited), `utils/customer-copy.js` (names, search length, policy field labels), and pages `CustomersPage` and `CustomerPage`.
- Routes: `/customers` and `/customers/:id` now need `customer.read` in the current store (they were session-only). `/customers/groups` is unchanged (`customer.groups.manage`, still the planned page).
- List: search (name or company prefix, exact ID, plus exact email with `customer.contact.read`), relation, account, an "Added" date range, and `groupId` from a customer's group links. All filters live in the URL. An unknown group (`404`) gets its own empty state.
- Detail: Customer card (base fields), In this store (first and last order, groups with join date and a link to filter by group, plus a link to `/orders?customerId=` only with `order.read`), Contact (only the fields the policy allows, with a masked or audited notice, or "shows no contact details"), Risk (only when the policy allows it), and a line naming the fields the policy hides. It has no write controls.
- Order detail (TASK-011): with `customer.read`, the customer ID links to the customer.
- `createdRange` moved from `oms/utils/order-copy.js` to `src/common/utils/date-range.js` and is now shared by orders and customers.
- `vite.config.js`: the dev server no longer watches `.rules/`. The backend repo has an untracked self-referencing symlink `.rules/.rules -> .rules` (created 2026-11-22). Through our `.rules/backend-api` symlink it crashed Vite's watcher with `ELOOP`, which failed every Playwright test. It is the backend's file and is left untouched.

**Verified (2026-11-23)**
- `npm run lint`: clean. `npm test`: 54 files, 411 tests passed (new: `customer-copy`, `customer-api`, `date-range` unit tests, and 8 app tests in `src/app/App.customers.test.jsx`). `npm run build`: passes.
- `npm run test:e2e`: 28 passed, including the new `e2e/customers.spec.js` at desktop and phone width (no sideways scroll, axe clean). The phone-width screenshot of the detail was checked by eye.
- Not checked against a live backend: carried over to TASK-015.

**Remaining (next slices)**
- Customer groups (`/customers/groups`): list and create through `/customer-groups?storeId=` (`customer.groups.manage`), and members through `GET /customer-groups/{groupId}/customers` (IDs only), joined with the customer list for names. Add and remove membership with `PUT|DELETE`. After a membership change, invalidate `customerKeys.all`.
- Field policy editor for `platform.customer.field_policy.manage` holders: `PUT /stores/{storeId}/customer-field-policy` with `STORE_SETTINGS_CHANGE` step-up (OD6-A). A body with `addressPhone` but not `addresses` is a `400` without `field` (S2-a).
- **Next action:** decide whether group management and the policy editor belong in TASK-010, or whether TASK-010 closes after the read slice and they get their own task.
