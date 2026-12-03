# TASK-039: Chat moderation queue

- **Status:** Completed (autopilot run 19). Built and passed the host e2e at 50920f7; the four choices below are confirmed by user decision 2026-12-03 (H).
- **Priority:** P3
- **Plan:** [Operations and finance](../../plans/04-operations-and-finance.md)
- **Depends on:** TASK-013 (platform permission gating), TASK-020
- **Decision:** user decision 2026-12-04 (follow-up 8): build the chat moderation UI in this app behind `platform.chat.moderate`. Staff see the message text (confirmed by user decision 2026-12-04 (G)).
- **Backend source:** `ChatModerationController` / `ChatModerationService` / `ChatReportView` / `ResolveReportRequest` at `/mnd-store-api` (`modules/chat`), and the answer `/contracts/backend-requests/processed/MARKET-REQ-2026-12-03-buyer-seller-chat.ANSWER.md` ("platform staff UI" section).

## Contract (read from the live code)
- `GET /system/chat-reports?status=open|dismissed|actioned&page=&limit=`: default `open`, `limit` 1-100 (default 20), `page` from 0, OLDEST first; `data[]` `{id, status, reason (spam|abuse|scam|other), note, reportedAt, conversationId, orderId, storeId, message{id, sender, text, createdAt, hidden}, resolvedAt, resolutionNote}`; `meta {total, page, limit}`; 400 for a bad status or paging.
- `GET /system/chat-reports/{id}`: the same plus `transcript[]` (last 100 messages, oldest first, hidden ones marked); 404 `reportNotFound`.
- `POST /system/chat-reports/{id}/resolve` `{outcome: dismissed|actioned, note? <= 500}` -> the report (no transcript); `actioned` hides the message from both sides; a second resolution is 409 `alreadyResolved`.
- Every route needs `platform.chat.moderate` (empty without MFA; an API key gets 403).

## Built
- `src/features/system/`: `api/chat-report-api.js`, `hooks/useChatReports.js`, `utils/chat-copy.js` (labels, outcomes, `describeChatFailure` by stable `reason` then HTTP kind), `components/ChatNotice.jsx`, `ChatResolveDialog.jsx`, `pages/ChatReportsPage.jsx` (status filter, paging 20), `pages/ChatReportPage.jsx` (report, reported message, transcript with the reported message and hidden ones marked).
- Routes `/system/chat-reports` and `/system/chat-reports/:reportId` behind `Access.platform('platform.chat.moderate')`; nav entry "Chat reports" in System (icon `flag-outline`, already in `icons.scss`: no style change).
- Resolve is server-confirmed: "Dismiss report" and "Hide message" each open a confirmation that states the consequence and takes an optional note (max 500); nothing is sent before it; the answer is awaited, then the detail and lists are refetched (the answer has no transcript). 404/409 refresh and toast our wording (`alreadyResolved`: "already resolved by someone else"). An unknown outcome (network/5xx) keeps the dialog open with "Send again" and says to check the report first (a replay after it applied is a 409).
- A holder of only `platform.chat.moderate` lands on the home stand-in, not on the dashboard summary (the chat code is not a dashboard read code; no summary request).

## Choices (confirmed)
- **confirmed by user decision 2026-12-03 (H):** the queue shows the first 80 characters of the reported message as the link text and the full text only on the report page (`chat-copy.js` `excerpt`, `ChatReportsPage.jsx`).
- **confirmed by user decision 2026-12-03 (H):** both outcomes ask a confirmation (hiding is irreversible, dismissing closes the report for good) and the note is optional for both (`ChatResolveDialog.jsx`).
- **confirmed by user decision 2026-12-03 (H):** message text is shown on one flow without preserving line breaks (no new style); a link to the store's order is not offered (the order may belong to a store the person has no access to) (`ChatReportPage.jsx`).
- **confirmed by user decision 2026-12-03 (H):** the queue offers a status filter only; no filter by reason, store or order, because the route supports none.

## Tests
- `src/app/App.chat-reports.test.jsx` (11), `e2e/chat-reports.spec.js` (2 tests, desktop + mobile; `--list` only here). Gate: lint clean, build clean, Vitest of this file plus `src/app/routes`, `App.shell`, `App.workflows`, `App.dashboard` 47/47. Live: SKIPPED: host-only (live suite). Full suite: not run (scoped per testing plan).
- No new backend request.

## Host evidence
PASSED on host e2e (scoped + full) at 50920f7 (orchestrator, 2026-12-04): lint clean, vitest (changed) 448/448, build clean, changed specs 16/16; because the navigation changed, the FULL e2e also passed 160/160 (logs `logs/host-gate-admin-scoped-50920f7.log`, `logs/host-gate-admin-e2e-full-50920f7.log`). `main` = `sandbox/main` = `50920f7`.

## Host evidence (run 19, recorded run 20)
PASSED on host e2e (scoped + full, 1 load flake re-run green) at 9aa06a1 (orchestrator, 2026-12-03): lint clean, vitest (changed) 452/452, build clean, changed specs 54/54; FULL e2e 159/160, the one failure `catalog.spec.js` (phone width timeout while the store gate and a worker ran) passed 10/10 when re-run alone: a load flake (logs `logs/host-gate-admin-scoped-9aa06a1.log`, `logs/host-gate-admin-e2e-full-9aa06a1.log`). `main` = `sandbox/main` = `9aa06a1`.
