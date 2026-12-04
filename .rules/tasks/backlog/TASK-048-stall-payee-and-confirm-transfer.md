# TASK-048: Stall payee account and "Confirm transfer received" (VietQR direct)

- **Status:** Approved under autopilot (run 24, 2026-12-04; user decision Q5 A).
- **Priority:** P2
- **Depends on:** TASK-012 (payments tab, `PaymentOperationDialog`), TASK-026 (store kind), TASK-009 (step-up pattern).
- **Source:** store E07-T18 (`/mnd-store-api/.rules/tasks/completed/E07-T18-vietqr-direct-payee-account.md`), `PaymentPayeeAccountController`, `PayeeAccountService`, `PayeeAccountRequest`/`Response`, `PaymentStaffController#confirmDirectTransferReceived`.

## Contract (verified in the store source)
- `GET /stores/{storeId}/payments/payee-account` (`payment.manage`; `Cache-Control: no-store`) → `{ storeId, account: { bankBin, bankName, accountNumber, accountName, updatedAt } | null, consentNoticeCode, consentNotice }`. The account number and holder name come back unmasked.
- `PUT` same path (`payment.manage`, human session only, `STORE_SETTINGS_CHANGE` step-up in `X-Step-Up-Token`) body `{ bankBin: "[0-9]{6}", accountNumber: "[0-9A-Za-z]{1,19}", accountName: 1..50 chars }`. The store trims and collapses spaces in the name but does not upper-case it. `400` for a BIN not on its bank list, a bad number or name (`errors` per field); an unchanged save is a no-op `200`; `409` concurrent write.
- Bank list: 20 NAPAS BINs bundled in the store (`napas-banks.json`: MBBank 970422, Vietcombank 970436, VietinBank 970415, BIDV 970418, ACB 970416, Techcombank 970407, TPBank 970423, OCB 970448, VPBank 970432, ABBANK 970425, HDBank 970437, VietCapitalBank 970454, SCB 970429, VIB 970441, SHB 970443, Eximbank 970431, MSB 970426, Sacombank 970403, Agribank 970405, OceanBank 970414). No read route exposes it. The field is the 6-digit BIN, not the VietQR short id (`vcb`, `mb`…) of the user's input summary: the store contract wins.
- `POST /stores/{storeId}/payments/{collectionId}/confirm-received` (`payment.manage`, no body): captures a `pending_collection` `vietqr_direct` collection. Replay returns the same capture `200`; a canceled or non-direct collection is `409`; another store's is `404`. Answer is a `PaymentOperationResponse`.

## Scope
1. `/settings/stall/payee` ("Payee account", stall stores only, `payment.manage`): shows the saved account, the store's consent notice before saving, a bank picker over the fixed list above, an account number input restricted to letters and digits (max 19), a holder name input; the name is normalized to UPPER CASE without Vietnamese diacritics (`đ`→`D`) and the normalized value is shown before save (and is what is sent). One step-up per save (`STORE_SETTINGS_CHANGE`, target the store id); Save disabled until the draft differs from the saved value. The read is never cached (`gcTime: 0`, no refetch on focus), and nothing is masked client-side.
2. On the order payments tab: a "Confirm transfer received" action on a `vietqr_direct` collection awaiting collection, for `payment.manage`, behind a confirmation dialog that says a wrong confirmation releases the goods. A replay (`200` for an already confirmed collection) shows "Already confirmed"; 404/409 explain and refresh.
3. 403 and 404 states as elsewhere; no request without the code.

## ASSUMPTION (needs user confirmation)
- The bank list is the store's bundled list copied into the app (no read route); it must be kept equal to the store's list (an `ADMIN-REQ` for a read route is optional). A BIN the store later adds is not selectable until the list is updated.
- The name normalization is done in the client (the store accepts any 1..50 characters).

## Verification
Unit tests (normalization, bank list, API, copy), app tests (form, step-up, 400 per field, confirm dialog, replay, 409), stubbed Playwright spec (desktop and phone). Live: host-only.
