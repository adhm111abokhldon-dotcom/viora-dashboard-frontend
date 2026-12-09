# Backend handoff

## Source-verified status

This file was rechecked against `viora-store-backend` commit `14c1198a`
(2026-12-09). Backend source confirms that ad names exist as `adName`, orders
expose an `ad` relation and item `productName` snapshots, purchase totals and
`invoiceImageUrl` are real fields, and the inventory controller returns only
`{}`. The following frontend-blocking gaps remain.

This handoff records API gaps found while implementing the frontend against
`API_DOCUMENTATION.md`. No backend code or production data was changed. The
backend was unavailable for runtime response inspection, so undocumented DTO
fields below are identified as contract gaps rather than assumed to be absent.

## Critical — Protect business API routes

- **Affected area:** All dashboard pages and mutations.
- **Current behavior:** The API documentation says no authentication or
  role-based authorization was found on the reviewed routes. The frontend's
  local session check cannot protect API data or writes.
- **Why the frontend is blocked:** Client-side access control is not a security
  boundary for customer, order, cost, and inventory data.
- **Routes:** All `/api` routes, especially order, purchase, product update,
  and Windsor synchronization operations.
- **Requirement:** Enforce server-side authentication and appropriate
  authorization for reads and mutations. Document the credential/session
  contract so the frontend can send and refresh credentials safely.
- **Priority:** Critical.
- **Frontend workaround:** None that provides security; hiding UI controls is
  not a substitute for backend authorization.

## High — Return human-readable ad identity and linked-order details

- **Affected area:** Advertising overview and ad details; order list, details,
  creation, and editing.
- **Current behavior:** `GET /ads` documents spend and order metrics but does
  not define an ad name field. The frontend `Ad` type currently has only the
  internal ID and external ID. `Order` exposes `adId`, while the advertising
  performance response describes linked orders without defining their nested
  fields.
- **Why the frontend is blocked:** The UI cannot reliably display an ad name
  instead of a database ID or show the requested customer, product, and
  financial context for attributed orders without inventing fields.
- **Routes:** `GET /api/ads`, `GET /api/ads/:id`, `GET /api/orders`,
  `GET /api/orders/:id`, and `GET /api/advertising-performance/:adId`.
- **Required response contract:**
  - Include a stable human-readable `name` (and `externalAdId` when available)
    in ad records, and expose the same identity with an order's ad relation.
  - Document linked orders as records containing `id`, `orderNumber`,
    `orderId`, `createdAt`, `customerName`, `status`, and item product names
    and quantities. Include revenue or profit fields only where the backend
    can provide authoritative values with documented definitions.
  - Document the linked-order pagination metadata and its exact field names.
- **Priority:** High.
- **Frontend workaround:** None for ad names. The current details view renders
  only fields it can safely recognize and does not fabricate order values.

## High — Expose a purchase number and authoritative total

- **Affected area:** Purchase history and purchase details.
- **Current behavior:** Purchase search is documented to support a purchase
  number, but the documented response shape and frontend `Purchase` type do
  not define a purchase-number or stored-total field. The list and detail UI
  therefore avoid showing the raw database ID as the purchase label and do
  not calculate an aggregate total.
- **Why the frontend is blocked:** The user-facing purchase identifier and
  authoritative total cannot be displayed without an explicit response
  contract. Recomputing a total in the frontend could silently diverge from
  backend accounting rules.
- **Routes:** `GET /api/purchases` and `GET /api/purchases/:id`.
- **Required response contract:** Include a stable human-readable
  `purchaseNumber` and an authoritative `totalAmount` (number or decimal
  string). Specify whether `totalAmount` includes delivery cost and ensure the
  same fields are returned by list and detail routes.
- **Priority:** High.
- **Frontend workaround:** Supplier, date, item quantities, unit costs, and
  delivery cost remain available; the frontend does not infer a total.

## High — Return inventory balances and movement history

- **Affected area:** Inventory page and stock-related product operations.
- **Current behavior:** `GET /api/inventory` is documented to return `{}`.
  There are no documented public stock-adjustment or movement-history routes.
  The product list can show the `stockQuantity` and `isAvailable` fields
  returned by `GET /api/products`, but cannot distinguish on-hand, reserved,
  and available quantities or explain stock changes.
- **Why the frontend is blocked:** Inventory analytics and movement history
  cannot be implemented accurately from an empty endpoint or inferred from
  orders and purchases.
- **Routes:** `GET /api/inventory`; no movement or adjustment route is
  currently documented.
- **Required response contract:** Return per-product inventory balances with
  clearly defined on-hand and available quantities, and reserved quantity if
  the backend tracks reservations. Expose a paginated, read-only movement
  history with movement date, quantity delta, resulting balance, reason/source,
  and related order or purchase reference. If stock adjustments are supported,
  provide an authorized mutation endpoint and validation/audit semantics.
- **Priority:** High.
- **Frontend workaround:** The inventory page remains read-only and shows only
  product stock fields supplied by the products endpoint; no movements or
  adjustments are simulated.

## Medium — Document product creation and image URLs

- **Affected area:** Product creation and product image presentation.
- **Current behavior:** The documented product routes support list, search,
  detail, and `PATCH /products/:slug`; no `POST /products` route is exposed.
  Image records are documented and typed with IDs, type, and sort order, but
  no renderable image URL is specified.
- **Why the frontend is blocked:** The Add Product route correctly explains
  that creation is unavailable. Product pages can show image metadata but
  cannot render actual product images from the documented fields.
- **Routes:** `/api/products`, `/api/products/:slug`; `POST /api/products` and
  image URL fields are not currently documented.
- **Requirement:** If product creation is intended to be supported, expose a
  create route and document its request DTO and image-upload behavior. Include
  a safe image URL (or documented image-serving mechanism) in product image
  records. Do not infer the create payload from the update DTO.
- **Priority:** Medium.
- **Frontend workaround:** Product creation remains unavailable; image records
  are not presented as if they were actual images.

## Medium — Add server-side product filtering for orders

- **Affected area:** Order list.
- **Current behavior:** `GET /api/orders` supports pagination, status, search,
  date, ad, and payment filters, but no product filter.
- **Why the frontend is blocked:** Filtering only the currently loaded page
  would produce incomplete results and incorrect pagination.
- **Route:** `GET /api/orders`.
- **Requirement:** Add an optional `productId` query parameter that filters
  orders containing that product while preserving the existing pagination
  response.
- **Priority:** Medium.
- **Frontend workaround:** No product filter is shown; the frontend does not
  filter a partial page and present it as a complete result.
