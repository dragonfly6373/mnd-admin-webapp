# TASK-041: Return shipments on the returns screen

- **Status:** Completed (autopilot run 23, 2026-12-04). PASSED host scoped gate at 148d541 (orchestrator, 2026-12-04): lint clean, vitest 514/514, build clean, changed Playwright specs 20/20 (`logs/host-gate-admin-scoped-148d541.log`).
- **Priority:** P2
- **Source:** `.rules/input/ORCH-NOTE-2026-12-04-return-shipments-contact-phones.md` section 1; store E08-T06-C (`/mnd-store-api/.rules/tasks/completed/E08-T06-C-return-shipments-and-order-events.md`, user decision S2); follow-up of TASK-038. Approved under autopilot (run 23).
- **Depends on:** [TASK-038](./TASK-038-order-returns-inspection.md)

## Contract (read from `ReturnShipmentController`, `ReturnShipmentBody`, `ReturnShipmentView`, `ReturnShipmentService`)
- `GET /stores/{storeId}/returns/{returnId}/shipments` (`order.read`): list, oldest first. `POST` (`order.manage`) body `{ method: BUYER_DROP_OFF | SELF_SHIP (required), carrierName<=100, trackingCode<=100, shippedAt (instant), note<=500 }` answers the `ReturnShipmentView` `{ id, returnId, method, carrierName, trackingCode, shippedAt, note, recordedAt }`.
- A replay with the same tracking code answers the FIRST shipment (no new one), so the answer looks like a fresh record. Without a tracking code a repeat adds another shipment. A canceled or received return: `409` reason `returnNotShippable`. Another store's return: `404`. Blank optional fields are stored as null.

## Built
- `api/return-api.js`: `listReturnShipments`, `recordReturnShipment`. `hooks/useReturns.js`: `useReturnShipments`, `useRecordShipment` (a 404/409 refreshes the shipments and the return).
- `utils/return-copy.js`: method labels, limits, `mayRecordShipment` (open return only), `checkShipment` (body from trimmed fields, `datetime-local` to an instant), `isReplaySafeShipment`, wording for `returnNotShippable`.
- `components/ReturnShipments.jsx`, a "Shipments" card on `/returns/:id`: read-only table for `order.read`; the form only with `order.manage` on a canceled-free, not-fully-received return; otherwise a sentence says why (or names the missing code).
- "Already recorded": the answer's `id` is already in the list on screen, so a toast says nothing new was added instead of an error.
- Unknown outcome: inputs lock. With a tracking code "Send again" resends the same body (safe). Without one, the button becomes "Reload the list" (reads the list, then unlocks), because a resend could duplicate.
- `409 returnNotShippable` and `404` toast our wording, refresh the return, and the form disappears for a canceled/received return.

## ASSUMPTION (needs user confirmation)
- No confirmation dialog before recording (the action adds a row and an outbox event, and has no delete route). Add one if the user wants it. `ReturnShipments.jsx`.
- "Already recorded" is decided from the list on screen; after an unknown outcome whose first try applied, a resend shows "Shipment recorded" because the replay answer cannot be told apart.

## Verified
- vitest: `src/app/App.returns.test.jsx`, `src/features/oms` (8 files, 51 tests) pass; `npm run lint` clean; `npm run build` passes. `e2e/returns.spec.js --list`: 8 cases (desktop + mobile), strict stubs; the Playwright run is host-only. Live specs: SKIPPED: host-only (live suite). Full suite: not run (scoped per testing plan).
