# TASK-024: Let a store create an inventory item it owns, linked to one of its variants

- **Status:** Completed 2026-11-27 (created and activated the same day at the user's request, after TASK-023). Contract read from the [E04-T12 completed brief](../../backend-api/tasks/completed/E04-T12-store-owned-products.md) (decision Q1), Catalog SAD §11 "Inventory items" and the backend source at mnd-store-api `ed61e23`.
- **Priority:** P2
- **Plan:** [Commerce workflows](../../plans/03-commerce-workflows.md)
- **Depends on:** [TASK-023](../completed/TASK-023-adopt-store-owned-products.md) (owner rule, `WriteError`/`WRITE_REACH`), [TASK-007](../completed/TASK-007-implement-catalog-and-inventory.md) (inventory screens)

## Scope

A `market_stall` can create an inventory item only through the `variant` link on item create (E04-T12 Q1), so today it cannot stock its own products from the admin app. Add that path:
- "New item for this variant" in the variant's inventory-items drawer (`RequirementsDrawer`), which creates the item already linked with its quantity per unit.
- Explain the owner rule for links before the save, and the `403`/`404` after it with `WriteError`/`WRITE_REACH`.
- **Added by the user's choice (2026-11-27):** the drawer reads the variant's current links (`GET …/variants/{v}/inventory-items`, backend E04-T10, available since 2026-11-21 but never adopted). Without it the drawer starts empty, and saving it after a linked create would delete the new link.

## Acceptance criteria

- The linked create sends `variant {productId, variantId, requiredQuantity}` checked against `StaffInventoryItemCreateRequest`, with the quantity as an exact decimal string.
- The drawer shows the variant's current links from the backend and the new item after a linked create.
- A `403` (stall + shared product, or no permission) and a `404` (deleted, or another store's product) show the reach explanation, not a generic error. A standalone create refused with `403` points to the linked path.
- Stubbed Vitest and Playwright coverage. A live case only if it needs no phone code.

## Decisions (2026-11-27, the user's answers)

- **Entry point:** the requirements drawer only (not a second action in the variant row menu). The drawer keeps one `Drawer` and switches its body between the links and an item form, so focus goes back to the row menu when it closes.
- **Links read:** adopt it in this task.

## Contract (mnd-store-api `ed61e23`)

- `POST /stores/{storeId}/inventory-items` with `variant: { productId, variantId, requiredQuantity }` (`StaffInventoryItemCreateRequest.VariantLink`: both IDs `@NotBlank` ≤ 255, quantity `@NotNull @Positive @Digits(20, 18)`). `InventoryStaffWriteService.createItem` runs `requireManage` (`inventory.manage` or `platform.inventory.manage`), locks the product (`404 Product not found`), applies `CatalogOwnerGuard.owned` with the product's owner (another store's product: `404`; a stall with a shared product: `403`; the platform code passes), locks the variant of that product (`404 Variant not found`), checks the SKU (`409`), then saves the item and its link in one transaction. Returns `StaffInventoryItemDetail`. Without `variant` the item is shared (`CatalogOwnerGuard.shared`: a stall's `403`).
- The item's owner is derived from its live links (`CatalogOwnerGuard.itemOwner`): linked only to an owned product = that store's; no link or shared products only = shared.
- `PUT …/variants/{v}/inventory-items` rejects a **new** link whose item owner differs from the product's owner with `400` `VALIDATION_ERROR` and no field ("Every inventory item must belong to the product's owner, or be shared for a shared product"; reason `inventoryItemOwnerMismatch` in the log only). Existing links are not re-checked. The create path never raises it.
- `GET …/variants/{v}/inventory-items` (E04-T10, `InventoryStaffQueryService.variantRequirements`): `inventory.read` or `platform.inventory.read`, not owner-guarded; `404` for a missing product or variant. Same `StaffVariantRequirements { productId, variantId, manageInventory, sellable, items: [{ inventoryItemId, sku, title, requiredQuantity }] }` as the `PUT`.

## Backend requests

- [`ADMIN-REQ-2026-11-26-store-kind-in-store-summary`](../../backend-api/input/ADMIN-REQ-2026-11-26-store-kind-in-store-summary.md): **not answered** at `ed61e23` (the file is still in `input/`, untracked there; no ADR or task mentions it). The stall `403` still cannot be predicted.

## Built (2026-11-27)

- **Links read** (`fetchVariantRequirements`, `useVariantRequirements`, key `detail({ kind: 'requirements', id: variantId, storeId })`): the drawer loads the current links, with loading and retry states, and no longer starts empty or shows the "cannot be read here yet" warning. It now warns when a tracked variant has no items (`sellable: false`). Edits are kept apart from the saved links (`draftRows`), so a background refresh does not overwrite them.
- **"New item for this variant"** (`RequirementsDrawer.jsx`): the same drawer is retitled "New item for <variant>" and shows `ItemForm` (extracted from `ItemDrawer.jsx`) with a "Quantity per unit" field (default 1, exact decimal, > 0). The body is `createItemBody(draft, { productId, variantId })` (`inventory-form.js`). A backend `variant.*` field error goes to the quantity field (`itemFieldFor`). After the create the drawer shows the links again, with the new item and focus on the button. "Back to links" returns without a request. The button is disabled while link edits are unsaved (they would be lost), or when the variant already has 20 items.
- **Owner rule up front:** the drawer says which items the product can link (`LINK_RULE` by `ownershipOf`). A mismatch `400` has no field and no code, so it is shown as the backend's form error in the summary.
- **Reach copy:** `LINKED_ITEM_REACH` (403: permission or a stall with a shared product; 404: deleted or another store's product) and `CREATE_ITEM_REACH` for the standalone create on the Inventory items page (403: a stall points to the linked path). The form stays up when the refresh after its own `404` fails too.
- **`WriteError` scrolls into view** on each new error. On a phone it was off screen above the submit button. This also fixes the TASK-023 forms.

## Verification (2026-11-27)

- `npm run lint` clean; `npm test` 68 files, 513/513 (new: `App.variant-items.test.jsx` 8, `inventory-form.test.js` +1); `npm run build` clean.
- `npm run test:e2e` 78/78. New case in `e2e/catalog.spec.js` at desktop and phone width: links read, the in-place item form with focus on the quantity, the create body, the new link with focus back on the button, Escape returning focus to the row menu, and a stall `403` in view on a phone. No sideways scroll, axe clean. Screenshots reviewed. Mutation check: with the scroll in `WriteError` disabled, the phone case fails at `toBeInViewport`.
- Live (`playwright.live.config.js`, only `e2e/live/variant-items.live.spec.js` with the setup project): 1/1 at mnd-store-api `ed61e23`. The owner creates an owned product and a variant, creates a linked item through the drawer (the backend echoes the link at 0.25), and the drawer reads it back. Then the item and the product are deleted. **No phone code spent**: setup reused the stored device state, and catalog and inventory writes need no step-up. The first attempt failed on a spec locator (the retitled drawer) and left one product without an item. It was deleted with a throwaway spec, which was not kept. The rest of the live suite was not rerun.
- **Not verified live:** the stall `403` and the foreign-owner `404` (the seed has no stall and no second store). Stubbed only.

## Follow-ups (not in this task's scope)

- When the backend answers `ADMIN-REQ-2026-11-26-store-kind-in-store-summary`: in a stall, hide the standalone "New inventory item" and the link picker's shared items, and lead with "New item for this variant".
- The item picker in the drawer cannot filter by owner (`StaffInventoryItemSummary` has no owner), so a mismatching item can still be chosen and is refused on save. Ask the backend for an owner filter only if this becomes a real problem.
- On a phone, the links table scrolls sideways inside its card (TASK-007 layout; the per-row quantity label repeats the item name). Not changed here.
- Backend E03-T14 (`ed61e23`, ADR-065) makes currency codes upper-case everywhere and refuses others with `400 invalidCurrencyCode`. The admin currency inputs (store settings, regions, prices) were not checked against it here.
