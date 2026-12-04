# TASK-049: Order "Messages" tab (seller chat)

- **Status:** Approved under autopilot (run 24, 2026-12-04; user decision Q2 A).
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

## Verification
Unit tests (API, limit and trimming, reasons), app test (thread, send, refusals, 403), stubbed Playwright spec (desktop and phone). Live: host-only.
