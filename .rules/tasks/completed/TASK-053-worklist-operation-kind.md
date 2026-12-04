# TASK-053: Reconciliation worklist kind filter

- **Status:** Completed (autopilot run 27, 2026-12-04; brief approved under autopilot, user task list). Host e2e pending.
- **Priority:** P3
- **Depends on:** TASK-046, store E07-T35 (`/contracts/admin-notes/STORE-ANSWER-2026-12-04-worklist-operation-kind.md`).

## Contract
`GET /stores/{storeId}/payment-reconciliation-worklist?page&limit&operationKind=capture|refund`: optional, lowercase only, any other value is `400 VALIDATION_ERROR`; `meta.total` counts the filtered kind only.

## Built
- `utils/worklist-kind.js` (`normalizeWorklistKind`, `worklistQuery`): only `capture` or `refund` ever reaches the request. `listReconciliationWorklist` and `useReconciliationWorklist` take `operationKind` (part of the query key).
- `ReconciliationWorklistPage.jsx`: "Operation" select (All / Capture / Refund), URL key `kind` (left out when All), `useUrlFilters` resets `page` on change, an unknown URL value is treated as All and never sent. The pagination line shows the filtered total ("Showing 1–30 of N"). Empty state for a kind: "No refund is waiting for the provider" / "Every refund in this store has been settled. Choose All to see both kinds."

## ASSUMPTION (needs user confirmation)
- The kind is not part of the saved view (still page size only): it is a view of the list, like the page. `ReconciliationWorklistPage.jsx` `SAVED_KEYS`.

## Verified (run 27)
- vitest: `worklist-kind.test.js` (2), `payment-api.test.js` (+1), `App.payments` (+3: query and URL round trip with page reset, unknown value is All, empty wording), `App.saved-views`, `App.routes`: 53 + 41 pass; `npm run lint` clean; `npm run build` passes. `e2e/payments-worklist.spec.js --list`: new desktop-only case (4 cases listed per project set); Playwright run host-only. Live: SKIPPED: host-only (live suite). Full suite: not run (scoped per testing plan).

## Host gate (run 28 evidence)
Host scoped gate at `c39c79b`: lint, vitest 553/553, build, Playwright 11/11 + 1 mobile skip by design (log `logs/host-gate-admin-scoped-c39c79b.log`, exit=0). Decision (user, run 28): the kind filter is NOT part of the saved view (ASSUMPTION confirmed). The kind-filter Playwright case now also runs on the mobile project (the desktop-only skip was removed; the desktop case is green on the host); mobile run: host-only.
