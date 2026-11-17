# TASK-019: Implement review moderation (feedback, first slice)

- **Status:** Completed 2026-11-17, against the backend contract read from source. A live-backend check is carried to TASK-015.
- **Priority:** P2. This is the only domain whose staff API exists today.
- **Plan:** [Commerce workflows](../../plans/03-commerce-workflows.md) (feedback was added to the admin app scope on 2026-11-17 by user decision)
- **Depends on:** [TASK-005](../completed/TASK-005-add-route-access-and-navigation-rules.md), [TASK-018](../completed/TASK-018-build-data-widgets.md)
- **Backend dependency:** store IDs come from `GET /iam/me` (`ADMIN-REQ-2026-11-17-current-identity-permissions.md`, pending). A provisional store picker is used until then (decision D2).

## Scope

Review moderation for one store:
- **Reviews list:** published/hidden filter, reported-only, newest first, paginated.
- **Hide or restore** a review with a reason code and an optional note.
- **Store reply:** create, edit (version-checked) and delete.
- **Reports queue:** open, resolved and dismissed reports, with resolve or dismiss.

Store surveys and ideas are follow-up tasks (decision D1).

## Contract (backend source `mnd-store-api` `ab920a5`, `modules/feedback`)

All endpoints are authorized server-side: `IAM_AUTHENTICATED` at the filter, then the **`feedback.moderate`** store permission in the service (403 without it).

| Operation | Endpoint | Notes |
| --- | --- | --- |
| List reviews | `GET /stores/{storeId}/reviews?status=&reported=&page=&limit=` | `status` is `published`, `hidden` or omitted for both; `reported=true` returns only reviews with open reports; limit 1–100. **The response's `data` is `{ data: [...], total, page, limit }`** (pagination inside `data`, not in the envelope `meta`). Items are `ModerationReviewResponse`: id, productId, variantId, rating, title, body, status, verifiedPurchase, createdAt, publishedAt, helpfulCount, openReportCount, reply. |
| Hide/restore | `POST /stores/{storeId}/reviews/{reviewId}/moderation` `{ action: HIDE\|RESTORE, reasonCode, note? }` | `reasonCode` must match `^[a-z][a-z0-9_]{0,39}$`; note ≤ 500. 409 if already in that state; 404 if unknown, withdrawn or another store's. |
| Put reply | `PUT /stores/{storeId}/reviews/{reviewId}/reply` `{ body, version? }` | No `version` creates the reply; the current `version` replaces it. 409 if the version is stale or missing, the reply is gone, or one already exists; 400 if blank, over 1000 characters or unchanged. |
| Delete reply | `DELETE …/reply` | 204; 404 if there is no reply. |
| List reports | `GET /stores/{storeId}/review-reports?status=&page=&limit=` | `status` is `open` (default), `resolved` or `dismissed`. Same nested pagination. Items: id, reviewId, reasonCode, note, status, createdAt, resolvedAt. |
| Resolve report | `POST /stores/{storeId}/review-reports/{reportId}/resolution` `{ outcome: RESOLVE\|DISMISS }` | Changes the report's status only; hiding the review is a separate action. |

Customer report reasons (`ReviewReport.REASON_CODES`): `spam`, `offensive`, `off_topic`, `personal_data`, `other`. The UI offers these as hide reasons, and `moderation_error`, `appeal_accepted` and `other` as restore reasons. All of them match the backend pattern.

## Decisions (2026-11-17, user-approved)

- **D1: Scope.** Review moderation first; store surveys and ideas later.
- **D2: Store ID.** A provisional store picker in the header: the user enters a store ID once, and it is remembered in this browser (`localStorage`; an identifier, not a secret). It is clearly marked provisional and will be replaced by the store list from `GET /iam/me`.

## Acceptance criteria

- The routes `/feedback/reviews` and `/feedback/reports` exist with the `Access.store('feedback.moderate')` rule, navigation entries, and a "choose a store" state when no store is set.
- Every list has loading, empty, error, filter and pagination states, with filters in the URL. Every action shows pending, success (toast) and failure (403, 404, 409 and 400 explained) states.
- Mutations invalidate the affected lists: moderating a review refreshes the review lists; resolving a report refreshes reports and reviews (open report counts change); reply changes refresh the review lists.
- The version conflict on replies is handled: on 409 the user is told the reply changed, and the lists refresh.
- Lint, tests (including axe) and build pass. A browser check runs against a stub backend; there is no working real backend (the local one returns 500 on `/auth/*`).

## Implementation (2026-11-17)

- **`features/storeconfig`** (provisional store context, D2):
  - `StoreProvider` and `useCurrentStore()` (`{ storeId, setStoreId, provisional }`);
  - `StorePicker` (header popover with a "Provisional" badge);
  - `RequireStore` (asks for a store in place);
  - `StoreIdForm` (trimmed; no whitespace; at most 255 characters).
  - The ID is remembered in `localStorage` (`mnd-admin.store-id`), with every access guarded.
- **`features/feedback`:**
  - **`api/moderation-api.js`:** the six endpoints; store and review IDs are URL-encoded; the nested `{ data, total, page, limit }` pagination is normalized to `{ rows, total, page, limit }`.
  - **`hooks/useModeration.js`:** `useReviews`/`useReports` keep the previous page while loading. Every write refreshes all feedback lists on success, and also on 409/404 (the screen is known to be stale).
  - **`ReviewsPage`** (`/feedback/reviews`):
    - status and "only reported" filters in the URL; a review cell with title, excerpt and verified badge; rating as "2 / 5" with a screen-reader "out of"; product ID; status and open-report badges; reply yes/no; posted date;
    - row actions: hide/restore, reply/edit reply, delete reply.
  - **`ModerateDialog`:** a reason select (hide: the customer report reasons; restore: hidden by mistake, appeal accepted, other) and a note (at most 500). A 409/404 closes it with a warning toast; other errors stay inline.
  - **`ReplyDrawer`:** a 1000-character counter. Each save sends the *current* version from the refreshed list, so after a 409 the draft survives and the retry succeeds. Delete uses `ConfirmDialog`.
  - **`ReportsPage`** (`/feedback/reports`): a status filter (open by default), a link to reported reviews, resolve/dismiss for open reports, and a note that resolving does not hide the review.
- **App:**
  - route-table "Feedback" section (`star-outline`, `flag-outline`) with `Access.store('feedback.moderate')`;
  - lazy page registration in the router; `StorePicker` in the header (replacing the TASK-009 slot marker); `StoreProvider` in `AppProviders`.
- **Widget and style fixes found here:**
  - **Widgets:** `TextInput` defaults to `type="text"`.
  - **Table cells:** words wrap only between words (`overflow-wrap: normal`), so they no longer break mid-letter; badges never wrap; small text in row headers is regular weight.
  - **New class:** `.stack--tight`.
  - **Reset:** `blockquote` margins (in both style trees).
- **Stub backend in tests:** it now records full request URLs, so tests can assert query strings.

## Verification (2026-11-17)

- **`npm run lint`:** 0 problems. **`npm test`:** 35 files, 270 passed. **`npm run build`:** passes.
- **Unit tests:** store preference (normalization, blocked storage); moderation API (query building, ID encoding, nested pagination, request bodies, 204 delete, `open` default).
- **`App.feedback.test.jsx`** (10, through the real app):
  - choose a store (validation, remembered, header);
  - list rendering; filters reaching the request query and the URL;
  - hide (body, toast, refresh); restore 409 (warning toast, refresh, dialog closed);
  - reply edit 409 → draft kept → retry sends the new version (`[2, 3]`); new reply sends no version;
  - delete confirmation starting on Cancel; 403 → access denied;
  - axe with a dialog open; reports resolve (body, toast, queue refresh); closed reports have no actions.
- **Mutation checks:** I broke five behaviours one at a time (no refresh after a 409, no refresh after a write, the retry reusing a stale version, pagination read from `meta`, pages running without a store). Each was caught; every file was restored.
- **Chrome** (dev server, stateful stub backend):
  - sign in → choose store `s1` → list; axe clean (contrast included) on the list and the hide dialog;
  - hide → "Review hidden" and the row shows Hidden; edit reply saved with version 2;
  - after a reload the session is gone (memory-only tokens) but the store is remembered;
  - reports at 390 px have no overflow; no page errors.
  - It also found and fixed the visual bugs listed above.

## Limitations and follow-ups

- **No live backend:** the backend at `https://localhost` still returns 500 on `/auth/*`. The contract comes from source (`ab920a5`), and the live check is carried to TASK-015.
- **Provisional store ID:** it is typed in by hand until `GET /iam/me` exists. Replace `StorePicker`/`useCurrentStore` with the store list from grants then; the API stays the same.
- **Identifiers only:** reviews show product IDs, not names (there is no staff catalog API, `ADMIN-REQ … admin-api-inventory` §1), and reports show review IDs.
- **No static designs:** feedback was added after the design track; static pages for it are not drawn.
- **Next feedback tasks:** store surveys (builder, versions, results, responses) and ideas (triage, categories).

