# TASK-042: Masked contact phones on the customer detail screen

- **Status:** Completed (autopilot run 23, 2026-12-04). PASSED host scoped gate at 148d541 (orchestrator, 2026-12-04): lint clean, vitest 514/514, build clean, changed Playwright specs 20/20 (`logs/host-gate-admin-scoped-148d541.log`).
- **Priority:** P3
- **Source:** `.rules/input/ORCH-NOTE-2026-12-04-return-shipments-contact-phones.md` section 2; store E06-T09 (`/mnd-store-api/.rules/tasks/completed/E06-T09-emergency-notification-contacts.md`, user decision S7). Approved under autopilot (run 23).
- **Depends on:** [TASK-010](./TASK-010-implement-customer-management.md)

## Contract (read from `CustomerContactPhoneController`, `CustomerContactPhoneService#listForStaff`, `CustomerContactPhoneMasking`)
- `GET /stores/{storeId}/customers/{customerId}/contact-phones`: `customer.read` in the store (403 without), plus a tie between customer and store (an order or a group; 404 without, also for a deleted customer). Always masked (`+84 *** *** 123`, or `*** *** 123` for a non-Vietnamese number), even with `customer.contact.read`. Items `{ id, customerId, contactType: EMERGENCY | NOTIFICATION, name, relationship, phone, primary, unverified, phoneVerificationId, phoneVerifiedAt }`, up to 2 per type, one primary. Staff cannot write them.

## Built
- `api/customer-api.js` `listContactPhones`; `hooks/useCustomers.js` `useContactPhones` (no refetch on focus: the backend logs each read; no retry of a 403/404 by the shared query rules).
- `components/ContactPhonesCard.jsx` on `/customers/:id`: phones grouped by type (Emergency contact, Important notifications), name, relationship, the number exactly as returned, "Primary" and "Unverified" badges, empty state, "not available for this customer in this store" for 403/404 (neutral, the rest of the page stays), retryable `ErrorState` for other failures. No button: read only. The card does not depend on the field policy (the backend does not apply it).
- `utils/customer-copy.js`: `groupContactPhones`, labels.

## ASSUMPTION (needs user confirmation)
- The card shows for everyone who can open the customer page, and is independent of the store's customer field policy (`policy.phone`), because the backend route ignores the policy. Show it only when the policy shows phones if the user prefers. `CustomerPage.jsx`.

## Verified
- vitest: `src/app/App.customers.test.jsx`, `App.customer-groups`, `App.customer-field-policy`, `src/features/customer` (7 files, 51 tests) pass; `npm run lint` clean; `npm run build` passes. `e2e/customers.spec.js --list`: 8 cases (desktop + mobile); Playwright run host-only. Live specs: SKIPPED: host-only (live suite). Full suite: not run (scoped per testing plan).
