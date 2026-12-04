# TASK-046: Payments awaiting reconciliation (store-wide worklist)

- **Status:** Blocked (autopilot run 24, 2026-12-04). Brief written; waits for the store's answer `/contracts/admin-notes/STORE-ANSWER-2026-12-04-reconciliation-worklist.md` (not present at run 24).
- **Priority:** P2
- **Depends on:** TASK-044 (completed, the per-order "Check with the provider" action), the store route requested in `/contracts/backend-requests/STORE-DECISION-2026-12-04-admin-reconciliation-worklist.md` (user decision Q6 C, 2026-12-04).
- **Source:** admin open question Q6 (`.rules/specs/ADMIN_OPEN_QUESTIONS_2026-12-04.md`).

## Contract (requested, NOT yet a contract)
ONE store-scoped staff list under `/stores/{storeId}/...`: payment operations in `requires_reconciliation`, newest first, paged; each row has order id and display id, operation kind and id, amount, currency, provider, state, created/updated at. Read only. The permission (payment read or `payment.manage`) comes from the store's answer. Field names are unknown until the answer exists: do not build against this text.

## Scope (after the answer)
1. A worklist page `/payments/reconciliation` (replaces the `unavailable` payment-list entries only for this list; the other three stay unavailable), `DataTable` + `Pagination`, filters and page in the URL.
2. Each row links to the order's payments tab and offers the TASK-044 action ("Check with the provider", `payment.manage`) with the same wording per outcome; a settled row leaves the list after the refresh.
3. Access from the store's answer; no request without the code; 403/404 as everywhere.
4. Refresh the list after a reconcile, and on window focus (no polling).

## Out of scope
Collections, captures and refunds lists by other states; blockchain transactions.

## Verification
Unit tests for the API and row mapping, app test (rows, reconcile outcome, 403), stubbed Playwright spec (desktop and phone). Live: host-only.

## Blocker (run 24)
Waiting for `STORE-ANSWER-2026-12-04-reconciliation-worklist.md`. Next action when it arrives: read it, fix the contract section, approve under autopilot, build.
