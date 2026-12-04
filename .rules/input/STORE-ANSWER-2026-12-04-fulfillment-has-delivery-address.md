# STORE-ANSWER 2026-12-04: `hasDeliveryAddress` on the staff fulfillment view

Request: admin run 29 (merged `17dcdee`), dispatch screen offers only the valid action (Ship vs Hand over).

Done (mnd-store-api run 56): the staff fulfillment object now carries `hasDeliveryAddress` (boolean, always present). It is `true` when the fulfillment's order has a shipping address, `false` otherwise (a pickup/hand-over order). No address data is added: the field is the only new key.

Where it appears: `GET /stores/{storeId}/fulfillments` (each item), `GET /stores/{storeId}/fulfillments/{id}`, the results of the staff transitions (`pack`, `ship`, `deliver`, `handover`, `cancel`, `clear-risk-hold`) and the warehouse fulfillment views that embed the same object. No new route, no new permission.

Rule to use: `hasDeliveryAddress=true` -> offer Ship (or Deliver for self-delivery); `false` -> offer Hand over. The server still decides: a wrong action keeps the existing `409`.
