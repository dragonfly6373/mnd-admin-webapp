# DECISION 2026-12-04 (session 19): activate store Epic 12 (warehouse operations), autopilot

Source: the user, answering the orchestrator in chat (session 19). Both as recommended. Quote as "user decision 2026-12-04 (E12)".

## E12-A: client location = mnd-admin-webapp
- The Epic 12 warehouse screens are built INSIDE mnd-admin-webapp as a "Warehouse" area (reuse its auth, store context, shared widgets, and the existing catalog/inventory screens of TASK-007 and fulfillment screens of TASK-011; extend them, never duplicate them). No new repository or app.
- This settles the store roadmap "Frontend location" rule for E12 (`.rules/tasks/README.md`): client = mnd-admin-webapp (React/Vite, existing deployment). E11 stays as decided by ADR-002 B (platform screens in mnd-system-webapp).
- mnd-store-api owns the backend side: E12-T01 contracts plus any backend routes and schema the screens need (catalog owns inventory mutation; OMS owns locations and fulfillment; no duplicate services for the UI).

## E12-B: scope = phase-1 slice
- BUILD: E12-T01 (warehouse roles, location-scoped permissions, operation DTOs, the "near-real-time" definition and refresh strategy), E12-T02 (stock and location screens), E12-T03 (picking; pick-progress persistence if the schema does not model it), packing WITHOUT carrier labels, E12-T05 (ship/deliver/status for SELF_DELIVERY and stall pickup through valid OMS transitions), E12-T06 (validation of the phase-1 slice).
- PARKED: E12-T04 label generation/reprint and carrier tracking, until store E09-T05 carrier booking (phase 2, user decision 2026-12-04 (S8): non-stall carrier logistics deferred). The packing part of E12-T04 that needs no carrier is in scope.
- Phase 1 remains the local residential market (self-delivery with flat fee, stall pickup, wallet credit, direct QR / COD). Nothing in E12 may enable carrier purchases or a paid provider.

## Working rules
- Autopilot ON (as for both modules). New permission codes in IAM are a cross-module request (IAM-REQ), not invented silently; conservative defaults are marked "ASSUMPTION (needs user confirmation)".
- Order: store run builds E12-T01 and the backend parts first and answers admin in `/contracts/admin-notes/`; the admin run then builds the screens on those contracts.
