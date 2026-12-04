# DECISION 2026-12-04 (~14:30): search refinements R42 (store run 47 Q1-Q4) and admin run 24 questions

Decided by the user. Addressed to mnd-store-api (search), mnd-market-application (search, for information) and
mnd-admin-webapp (admin run 24 questions).

## Search refinements (store ADR-094; market R42 / E12-T04)
- **Q1 A:** add a sales channel -> region link and compute the price of each hit per page at query time (live price, one
  price resolution per result page).
- **Q2 A:** `minPrice` / `maxPrice` filters over an INDEXED price with a periodic refresh (staleness up to ~5 minutes
  for filtering only; the displayed hit price stays the live one from Q1). Build after Q1.
- **Q3 A:** `regionId` filter (market reading (a): narrows within the channel), built after the Q1 link.
- **Q4 B:** NO fulfillment-mode filter on search; it stays on the listing route. ADR-047 D1 is not amended.
- Category filter and `categoryIds` on a hit (store run 47, V105) stand as built.

## Admin run 24 questions
- Bank list: keep the copied 20-bank NAPAS BIN list in the admin; ask the store for a read route only if it grows.
- Payee page: open to `payment.manage` holders in any store (as the store allows); the link stays on the stall profile.
- Holder name letters and spaces only after normalization: CONFIRMED (matches the user's VietQR input: uppercase,
  no diacritics).
- Order Messages tab: always shown for `order.read` holders; the empty state explains itself.
- Store Team: member user ids only, no display name or email, until a profile read safe for store owners exists.
