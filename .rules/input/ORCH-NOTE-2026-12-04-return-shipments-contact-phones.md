# ORCH-NOTE 2026-12-04: two store features built for staff, not yet in the admin app

From the orchestrator. Store-api built both in run 42 (merged at store `8ba60cfe`, current store `main` `d638b9e4`)
on user decisions S2 and S7 (2026-12-04). No store note was written for the admin app; this note replaces it.
Source of truth: the store code and briefs under `/mnd-store-api/` (read-only).

## 1. Staff-recorded return shipments (user decision S2, store E08-T06-C)
- Phase 1: staff record a return shipment manually (buyer drop-off or self-ship). No carrier pickup booking.
- `POST /stores/{storeId}/returns/{returnId}/shipments` (`order.manage`): records a shipment; replay with the same
  tracking code returns the first shipment (no new event); a canceled or received return is `409` reason
  `returnNotShippable`; another store's return is `404`.
- `GET /stores/{storeId}/returns/{returnId}/shipments` (`order.read`): store-scoped list.
- `method` defaults to `BUYER_DROP_OFF` (store ASSUMPTION). Read the exact request/response fields from
  `/mnd-store-api/.rules/tasks/completed/E08-T06-C-return-shipments-and-order-events.md` and the controller/DTOs
  (`ReturnShipment*` under `/mnd-store-api/src/main/java/`).
- Admin home: the returns screens of TASK-038 (`src/features/oms/`).

## 2. Customer contact phones, masked for staff (user decision S7, store E06-T09)
- `GET /stores/{storeId}/customers/{customerId}/contact-phones`: staff need `customer.read` plus a store tie (an
  order or group) and ALWAYS get the masked number (e.g. `+84 *** *** 123`), even with `customer.contact.read`
  (store ASSUMPTION). Up to 2 entries per contact type, one primary, unverified numbers flagged `unverified`.
- Staff cannot write them (the owner routes under `/customers/{customerId}/contact-phones` are buyer-only).
- Brief: `/mnd-store-api/.rules/tasks/completed/E06-T09-emergency-notification-contacts.md`;
  code `CustomerContactPhoneController` / `CustomerContactPhoneService#listForStaff`.
- Admin home: the customer detail screen (find it in `src/features/`).
