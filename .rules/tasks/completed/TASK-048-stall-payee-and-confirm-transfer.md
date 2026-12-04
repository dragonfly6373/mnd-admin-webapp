# TASK-048: Stall payee account and "Confirm transfer received" (VietQR direct)

- **Status:** Completed (autopilot run 24, 2026-12-04; user decision Q5 A). Host e2e pending.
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

## Built (run 24)
- `api/payee-api.js` (get, save, confirm), `hooks/usePayeeAccount.js` (`gcTime: 0`, `staleTime: 0`, no refetch on focus; save through `withStepUp` STORE_SETTINGS_CHANGE, target the store id), `useConfirmTransferReceived` in `usePayments.js`, `utils/payee-form.js` (bank list, normalization, checks), `pages/PayeeAccountPage.jsx` at `/settings/stall/payee` (`payment.manage`, listed through a "Payee account" button on the stall profile, which shows it only to `payment.manage` holders; the route entry has no navigation item).
- The form shows the store's consent text, the bank picker, the account number (letters and digits, max 19) and the holder name; the normalized name (upper case, no diacritics, `đ` as `D`) is previewed and is what is sent. Save is disabled until the draft differs from the saved account. A saved bank missing from the list stays selectable.
- `OrderPayments.jsx`: a collection with provider `vietqr_direct`, `codStatus` `PENDING_COLLECTION` and not canceled gets "Confirm transfer received" for `payment.manage`, behind a `ConfirmDialog` that says a wrong confirmation releases goods. A replay whose capture id is already on screen reads "Already confirmed"; 403/404/409 and a lost answer have their own wording by status. The generic manual Capture button is not offered for a direct transfer. Provider name "Bank transfer (VietQR)"; the status label "Awaiting transfer" / "Transfer received".

## ASSUMPTION (needs user confirmation)
- The bank list is the store's bundled 20-bank list copied into `utils/payee-form.js`; keep it equal to the store's `napas-banks.json`. The BIN is what is sent. Confirmed by user decision 2026-12-04 (`.rules/input/ADMIN-DECISION-2026-12-04-run24-questions.md`). Keep the copied list; ask the store for a read route only if it grows.
- The holder name accepts letters and spaces only after normalization. CONFIRMED, user decision 2026-12-04 (matches the VietQR input: uppercase, no diacritics).
- Direct transfers are confirmed only through "Confirm transfer received": the manual Capture button is hidden for `vietqr_direct`. `OrderPayments.jsx`.
- The payee page is open to `payment.manage` holders in any store; the link stays on the stall profile. CONFIRMED, user decision 2026-12-04.
- The confirm dialog is added as the user asked; the orchestrator's ASSUMPTION list for TASK-044 (no dialog on "Check with the provider") stays open.

## Verification
Unit tests (normalization, bank list, API, copy), app tests (form, step-up, 400 per field, confirm dialog, replay, 409), stubbed Playwright spec (desktop and phone). Live: host-only.

## Verified (run 24)
- vitest: `src/features/payment`, `src/features/localmarket`, `src/app/App.payee.test.jsx` (new, 8), `App.payments` (+5), `App.localmarket` (+2 link checks), `App.orders`, `tests/architecture`: 14 files, 128 tests pass; `npm run lint` clean; `npm run build` passes. `e2e/stall-payee.spec.js --list`: 2 cases (desktop + mobile); Playwright run host-only. Live: SKIPPED: host-only (live suite). Full suite: not run (scoped per testing plan).

## Host gate evidence (orchestrator, 2026-12-04)
FULL host gate at `d83180a` (`main` = `sandbox/main`): lint clean, vitest 1026/1026 (133 files), build clean, stubbed Playwright 178/178 (`logs/host-gate-admin-full-d83180a.log`). The first scoped gate at `b562bbe` was red on two test issues (route-table test lacked `/settings/team`; `e2e/order-messages.spec.js` lacked the `GET /stores/s1/sales-channels` stub), fixed in `d83180a`.
