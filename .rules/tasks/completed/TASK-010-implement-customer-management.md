# TASK-010: Implement customer management

- **Status:** **Completed** 2026-11-23. Read slice (`c4e2496`), customer-groups slice (`e8e9cc6`) and field-policy editor against backend [E06-T12](../../backend-api/tasks/completed/E06-T12-staff-customers.md) and E06-T07. Customer writes do not exist on the backend (`customer.manage` is not defined). The live-backend check is carried to TASK-015.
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
- **Next action:** ~~decide whether group management and the policy editor belong in TASK-010~~. Decided 2026-11-23: both stay in TASK-010 as further slices.

## Customer-groups slice (2026-11-23): backend E06-T07

Checked against backend source (`mnd-store-api` `main` `5434ced`: `CustomerGroupController`, `CustomerGroupService`, `CustomerGroupSummary`, `CustomerGroupCreateRequest`, `CustomerGroupMemberView`, `CustomerGroupMembershipRepository`, `CustomerStaffSpecifications`, `IamSecurityConfiguration`).

**Contract as built**
- Human sessions reach `/customer-groups/**` through the `anyRequest()` → `IAM_AUTHENTICATED` rule. Every route checks `customer.groups.manage` in the group's store (`requireGroupAdministrator`). `DefaultStoreRoles` gives it to `owner` and `manager`.
- `GET /customer-groups?storeId=` returns the store's active groups as a list in `data`, not paged, ordered by name: `{ id, storeId, name, createdBy, metadata, createdAt }`. A missing `storeId` gets a `400`.
- `POST /customer-groups` with `{ storeId, name, metadata? }`: `name` is required and at most 255 characters (`400`, field `name`). `201` returns the summary. An active group in the store with the same name gets a `409` ("An active customer group in this store already uses this name"). An inactive store gets a `404`.
- `GET /customer-groups/{groupId}/customers` returns `[{ membershipId, customerId, groupId, groupName }]`, not paged, ordered by `customerId`. It lists only active memberships of non-deleted customers in a non-deleted group. A missing group gets a `404`.
- `PUT /customer-groups/{groupId}/customers/{customerId}` takes an optional body (`{ metadata }`). It accepts **any** active customer, not only those related to the store, and is idempotent (an existing membership comes back unchanged with `200`). An unknown customer or group gets a `404`, and an invalid ID a `400`.
- `DELETE …/{customerId}` returns `204` and is idempotent: a customer who is not a member also gets `204`. An unknown customer gets a `404`.
- There is no single-group `GET`, and no rename or delete endpoint.

**Decisions**
- **Member names:** the customer list with `groupId` (`CustomerStaffSpecifications.groupRelation`) selects exactly the member endpoint's set: an active membership, a non-deleted customer, and a non-deleted group of the path store. With `customer.read`, the members table is therefore `GET /stores/{storeId}/customers?groupId=`, which brings names, server paging and search. That join costs one request. Joining IDs through the detail endpoint would cost one request per row and would write a contact-view audit entry for each row (OD4-A). Without `customer.read`, the table shows the member endpoint's IDs, paged in the browser, with a notice.
- **Group page:** `/customers/groups/:groupId` (new route, `customer.groups.manage`). It finds the group in the store's group list. A group that is not one of the current store's active groups shows "Group not found". The member endpoint alone would answer for another store's group when the caller manages both stores.
- **Adding:** a dialog with a customer ID field. With `customer.read`, a "Find a customer" search fills the ID field in. The search only finds customers already related to the store, so a new customer is added by exact ID, which the backend accepts.
- **Refreshing:** every membership change, and a `404` from one, invalidates `customerKeys.all`, which covers the list, the details, the groups and the members. Group queries are keyed under `customerKeys` (`list({ kind: 'groups' | 'groupMembers' })`). Creating a group refreshes the store's group list, and so does a `409`.
- **Not offered:** group `metadata` (free JSON), and renaming or deleting a group (no endpoint).

**Delivered**
- `src/features/customer/api/customer-group-api.js`, `hooks/useCustomerGroups.js`, `pages/CustomerGroupsPage.jsx` (list and create dialog), `pages/CustomerGroupPage.jsx` (members, add dialog, remove confirmation), and `describeGroupFailure`, `GROUP_NAME_MAX` and `CUSTOMER_ID_MAX` in `utils/customer-copy.js`. `useCustomers` takes `{ enabled }`, and `useCustomerAccess` adds `canManageGroups`.
- `Combobox` gains `autoFocus`, which sets `data-autofocus` so a `Dialog` focuses the input first.
- Route `/customers/groups/:groupId`. Both group pages are registered in `router.jsx`.

**Verified (2026-11-23)**
- `npm run lint`: clean. `npm test`: 56 files, 426 tests passed. New: `customer-group-api.test.js`, 11 app tests in `src/app/App.customer-groups.test.jsx` (access, create, 409, empty, members with and without `customer.read`, unknown group, add from search, add by ID with a 404, remove), and a `Combobox` `autoFocus` test. `npm run build`: passes.
- `npm run test:e2e`: 30 passed. New: the groups test in `e2e/customers.spec.js` at desktop and phone width (no sideways scroll, axe clean, focus in the dialog). The phone screenshots were checked by eye.
- Not checked against a live backend: carried over to TASK-015.

**Housekeeping:** the backend's self-referencing symlink `mnd-store-api/.rules/.rules -> …/mnd-store-api/.rules` is still there (checked 2026-11-23). `vite.config.js` still ignores `.rules/`, so it does not break anything here. It is the backend's file and is left untouched.

**Remaining**
- Field-policy editor for holders of `platform.customer.field_policy.manage`: `GET|PUT /stores/{storeId}/customer-field-policy` with `STORE_SETTINGS_CHANGE` step-up (OD6-A). A body with `addressPhone` but not `addresses` gets a `400` without `field` (S2-a). Read `CustomerFieldPolicyController` and its DTOs before writing code.
- Then close TASK-010 once the acceptance criteria are checked.

## Field-policy slice (2026-11-23): backend E06-T12 OD6

Checked against backend source (`mnd-store-api` `main` `543adcf`: `CustomerFieldPolicyController`, `CustomerFieldPolicyService`, `CustomerFieldPolicyView`, `CustomerFieldPolicyRequest`, `CustomerFieldPolicyWebMvcTest`).

**Contract as built**
- `GET /stores/{storeId}/customer-field-policy`: `customer.read` in the path store **or** `platform.customer.field_policy.manage` (`requireStoreOrPlatformPermission`), then an active store (`404` otherwise). Returns `{ storeId, email, phone, addresses, addressPhone, riskScore, updatedAt }`. A store that never saved one reads as every flag `false` with `updatedAt: null`. `updatedBy` is not returned.
- `PUT` takes the whole policy: all five flags are `@NotNull` (a missing one is a `400` with that `field`). The order of checks: the platform code (`403`), then `addressPhone && !addresses` → `400` "addressPhone: requires addresses" with no `field` (S2-a; our client parses the `addressPhone:` prefix into a field error), then an active store (`404`), then one `STORE_SETTINGS_CHANGE` proof bound to the store, consumed in the same transaction. **An unchanged save still consumes its proof**, and returns the stored policy. A change is audited with flag names only.
- API keys get `403`; human sessions only.

**Decisions**
- **Where it lives:** `/settings/customer-fields` ("Customer fields", Settings layout and navigation), not the customer detail: the policy belongs to the store, not to one customer, and its write takes the same step-up action as the other store settings. Route access mirrors the backend read: `Access.any(Access.store('customer.read'), Access.platform('platform.customer.field_policy.manage'))`.
- **Read-only vs edit:** with `customer.read` only, the switches are shown disabled with a "View only" notice. Only the platform code (`useCustomerAccess().canManageFieldPolicy`, from `grants.platform`) shows Save and Discard.
- **S2-a in the browser:** "Address phones" is disabled while "Addresses" is off, and turning addresses off turns address phones off (`withPolicyFlag`). A server `400` is still shown in the error summary and next to the switch.
- **No empty saves:** Save is disabled until a flag differs from the saved policy, because an unchanged save would still spend a step-up proof.
- **Refreshing:** a save puts the returned policy in the cache and invalidates `customerKeys.all` (policy, list, details and groups); a `404` does the same. The policy query is keyed `customerKeys.detail({ kind: 'fieldPolicy', storeId })`.
- **Customer detail:** the "Not shown in this store" line now links to the policy page.
- **Known limit:** a platform administrator can only open the policy of a store in their own store list (the current-store context comes from `GET /iam/me`). There is no platform store directory in the app yet; not requested.

**Delivered**
- `src/features/customer/api/customer-field-policy-api.js`, `hooks/useCustomerFieldPolicy.js`, `pages/CustomerFieldPolicyPage.jsx`; `policyDraft`, `withPolicyFlag`, `samePolicy`, field help texts and `Codes.PLATFORM_FIELD_POLICY_MANAGE` in `utils/customer-copy.js`; `canManageFieldPolicy` in `useCustomerAccess`.
- Route `/settings/customer-fields` in `route-table.js` and `router.jsx`; icon `account-eye-outline` added to `icons.scss` (both copies).

**Verified (2026-11-23)**
- `npm run lint`: clean. `npm test`: 58 files, 440 tests passed. New: `customer-field-policy-api.test.js`, policy-draft tests in `customer-copy.test.js`, and 9 app tests in `src/app/App.customer-field-policy.test.jsx` (access with neither code, read-only with `customer.read`, a backend 403, the platform code without `customer.read`, never-saved, the address-phone rule, save with step-up and refresh, the server 400, cancelled verification, a non-step-up 403 and discard). Updated: settings navigation expectations and the customer detail's policy link. `npm run build`: passes.
- `npm run test:e2e`: 32 passed. New: the field-policy test in `e2e/customers.spec.js` at desktop and phone width (edit, step-up, save, no sideways scroll, axe clean). The screenshots were checked by eye.
- Not checked against a live backend: carried over to TASK-015.

## Acceptance check (2026-11-23)

- **PII only to approved roles, masking followed:** contact fields come only from the backend's policy and masking; the page renders from `policy`, shows masked values as received and says when views are audited. Only the platform code can widen the policy. ✅
- **Search, pagination, detail, empty/error states and approved mutations tested:** list and detail (`App.customers.test.jsx`), group create and membership (`App.customer-groups.test.jsx`), policy save (`App.customer-field-policy.test.jsx`), plus e2e at two widths. ✅
- **Changes invalidate affected customer and group views:** membership changes and policy saves invalidate `customerKeys.all`; group creation refreshes the store's group list. ✅
