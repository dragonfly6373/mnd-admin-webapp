# TASK-038: Order returns inspection

- **Status:** Active (autopilot run 18). Built; host e2e PASSED (see Host evidence); reason codes adopted in run 18. Closes TASK-011's returns part (claims and labels stay blocked there).
- **Priority:** P2
- **Plan:** [Commerce workflows](../../plans/03-commerce-workflows.md)
- **Depends on:** TASK-011 (order reads), TASK-020
- **Backend source:** `/contracts/backend-notes/2026-12-04-order-returns-routes.md` (store-api run 33, `main` `44361314`); `OrderReturnController` at `/mnd-store-api`. User decision 26d: refund to the original payment method; restock only after inspection and only for undamaged units.

## Scope
- `GET /stores/{storeId}/returns?status=&page=&limit=` (`order.read`) -> `/returns`, status filter, paging (envelope `meta`), in the "Orders" navigation section for `order.read` holders.
- `GET …/returns/{returnId}` -> `/returns/:id`: status, refunded so far, order link (needs `order.read`), per-line requested / received / damaged. Line titles come from the order only if this session already read it (no extra audited order read); otherwise the order line ID.
- `POST …/inspect` (`order.manage`): per line received and damaged units as CUMULATIVE totals; the stored values are the minimum of each field (whole units, received <= requested, damaged <= received). "Review inspection" opens a confirmation that says the refund goes to the original payment method and stock is restocked only for undamaged units, with the count of newly accepted units. Repeating the same totals is safe on the server, so an unknown outcome offers "Send again".
- `POST …/cancel` (`order.manage`): offered only while status is `requested` and nothing was received.
- Server-confirmed: no optimistic state; the screen takes the backend's answer (`setQueryData`) and refreshes the lists and the order. 404/409 refresh and toast the backend's message.
- Removed the placeholder route `/orders/:id/returns` (unavailable); `/orders/:id/claims` stays unavailable (E08-T04 claims).

## ASSUMPTIONs (need user confirmation)
- **ASSUMPTION (needs user confirmation):** the list shows `refundAmount` in VND (the note says whole dong); no currency field exists on the view (`ReturnsPage.jsx`, `ReturnPage.jsx`).
- **ASSUMPTION (needs user confirmation):** 409 reasons are mapped by HTTP status only and show the backend message; store run 34 `reason` codes were not committed at `/mnd-store-api` when this was built (`ReturnInspectionForm.jsx` `ReturnFailure`, `return-copy.js` `describeReturnStale`). PROVISIONAL.
- **ASSUMPTION (needs user confirmation):** damaged units are entered as a total per line, defaulting to the stored value, and the form is rebuilt from each answer (`ReturnPage.jsx`).
- The staff routes use `order.read` / `order.manage` (backend ASSUMPTION in the note). A mixed-tender (part wallet credit) refund is not routed yet (backend E07-T04): an inspection on such an order may answer 409; the message is shown.

## Tests
- `src/app/App.returns.test.jsx` (9), `src/features/oms/api/return-api.test.js`, `src/features/oms/utils/return-copy.test.js`, `src/app/routes/route-table.test.js`, `breadcrumbs.test.js`; `e2e/returns.spec.js` (2 tests, desktop + mobile; `--list` only here). Gate: lint clean, build clean. Live: SKIPPED: host-only (live suite). Full suite: not run (scoped per testing plan).
- No new backend request.

## Host evidence (run 17, recorded run 18)
PASSED on host e2e (scoped + full) at 36afc34 (orchestrator, 2026-12-04): vitest (changed) 432/432, `e2e/returns.spec.js` 4/4, and because the navigation changed the FULL e2e 152/152 (logs `logs/host-gate-admin-scoped-36afc34.log`, `logs/host-gate-admin-e2e-full-36afc34.log`). The first scoped gate at `f3b82fb` failed 2 Vitest tests (`App.orders.test.jsx`, `App.shell.test.jsx` still opened the removed `/orders/:id/returns` placeholder); the orchestrator's test-only fix `36afc34` moved them to `/orders/:id/claims`. LESSON: when a route is removed or renamed, run `grep -rn "<old path>" src e2e` and fix the tests in the same commit.
