# TASK-049: Order "Messages" tab (seller chat)

- **Status:** Completed (autopilot run 24, 2026-12-04; user decision Q2 A). Host e2e pending.
- **Priority:** P3
- **Depends on:** TASK-011 (order shell), TASK-039 (chat moderation; separate platform screen).
- **Source:** store E21-T02, backend ADR-084 A2/A3, `ChatStoreController`, `ChatService`, `ConversationView`, `ChatMessageView`, `SendMessageRequest`.

## Contract (verified in the store source)
- `GET /stores/{storeId}/order-conversations?limit=` (`order.read`) → `[ { id, orderId, storeId, createdAt, lastMessageAt } ]` (no text).
- `GET …/{conversationId}/messages?cursor=&limit=` (`order.read`) → `[ { id, sender: buyer|seller, text, createdAt } ]`, cursor paging (`meta.nextCursor`).
- `POST …/{conversationId}/messages` (`order.manage`) body `{ text }`, 1 to 1000 characters after trimming (the DTO caps at 1500, the service refuses over 1000), `201` → the message. Refusals (`409`/`429`, stable reasons in the store's `ChatRefusalReason`): invalid text, order closed, buyer has not written yet (a seller cannot start a conversation), rate limited.

## Scope
1. A "Messages" tab on the order shell (`/orders/:id/messages`), shown only with `order.read`; the conversation is the list entry whose `orderId` matches (no per-order route: read the store's list and pick it; none = "The buyer has not written yet").
2. The thread (oldest first, "Buyer" / "Seller" labels, no identity), "Load older" by cursor; refresh on window focus only (no polling, no unread badge).
3. A reply box with the 1000-character limit and a live counter, for `order.manage` only (read only otherwise, with the code named). Send once per click; after an unknown outcome do not resend blindly: reload the thread first. Reasons branched on the stable code, never on message text.

## Built (run 24)
- `api/order-chat-api.js`, `hooks/useOrderChat.js` (`useOrderConversation`, `useConversationMessages` as an infinite query by cursor, `useSendOrderMessage`), `utils/chat-copy.js`, `components/OrderMessages.jsx`, `pages/OrderMessagesPage.jsx` at `/orders/:id/messages` (`order.read`), and a "Messages" tab in `OrderShell.jsx`.
- The conversation is the store's list entry (`limit=100`) whose `orderId` matches: the store has no per-order read. An order whose conversation is older than the latest 100 reads as "No conversation yet" and the text says an older one may not be found. Request sent: `/contracts/backend-requests/ADMIN-REQ-2026-12-04-order-conversation-by-order.md` (optional `orderId` filter).
- The thread is shown oldest first (the store returns newest first; "Load older messages" follows `meta.cursor`). No polling and no unread badge: queries use the default stale time and refetch on focus.
- Reply box: live "n / 1000 characters" (trimmed length, as the store counts), blank or over-limit refused before sending, `order.manage` only (otherwise a view-only notice). Refusals by stable `errors[].reason` (`orderClosed`, `conversationNotStarted`, `rateLimited`, `invalidText`), then status. A send has no idempotency key, so after an unknown outcome the thread is reloaded and the button says "Send again" with a warning to check first.

## ASSUMPTION (needs user confirmation)
- The Messages tab is always shown to `order.read` holders; the empty state explains itself. CONFIRMED, user decision 2026-12-04.
- A message's sender is shown only as Buyer or Seller (the store returns no identity). `OrderMessages.jsx`.
- The Messages tab makes the order tab row one item longer; its fit at phone width is checked by the host Playwright run (`e2e/order-messages.spec.js`).

## Verified (run 24)
- vitest: `src/app/App.order-messages.test.jsx` (new, 10), `src/features/oms` (+2 files), `App.orders`, `App.payments`, `App.fulfillments`, `App.returns`: 14 files, 126 tests pass; `npm run lint` clean; `npm run build` passes. `e2e/order-messages.spec.js --list`: 2 cases (desktop + mobile); Playwright run host-only. Live: SKIPPED: host-only (live suite). Full suite: not run (scoped per testing plan).

## Host gate evidence (orchestrator, 2026-12-04)
FULL host gate at `d83180a` (`main` = `sandbox/main`): lint clean, vitest 1026/1026 (133 files), build clean, stubbed Playwright 178/178 (`logs/host-gate-admin-full-d83180a.log`). The first scoped gate at `b562bbe` was red on two test issues (route-table test lacked `/settings/team`; `e2e/order-messages.spec.js` lacked the `GET /stores/s1/sales-channels` stub), fixed in `d83180a`.

## Follow-up (run 25): `?orderId=`
Store answer `STORE-ANSWER-2026-12-04-order-conversation-by-order.md` (E21-T09). `findOrderConversation` reads `GET /stores/{storeId}/order-conversations?orderId=` and still matches the row on `orderId` (a store that ignored the parameter can never show another order's thread). The "latest 100" scan, `CONVERSATION_PAGE` and the empty-state caveat about an older conversation are removed. An empty list (no conversation, or another store's order) is the "No conversation yet" state. The request `ADMIN-REQ-2026-12-04-order-conversation-by-order` is answered.
Verified: vitest `src/features/oms`, `App.order-messages` (URL now `?orderId=ord_1`), `App.orders`: 67 pass; lint clean; build passes. `e2e/order-messages.spec.js` unchanged (the stub matches by path). Full suite: not run (scoped per testing plan).
