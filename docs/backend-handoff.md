# Backend handoff

## Catalog and inventory

See [product API](backend-api-reference.md#products). Product creation and editing share one multipart form. Confirming Delete archives the product. Old purchase links redirect to Products.

Active stock and alerts use `GET /api/inventory`. Paginated historical movements use `GET /api/inventory/movements?productId=17&page=1&limit=20`, including archived products. The movement type `purchase` remains supported for old records.

## Critical — Protect business API routes

- **Affected area:** All dashboard pages and mutations.
- **Current behavior:** The API documentation says no authentication or
  role-based authorization was found on the reviewed routes. The frontend's
  local session check cannot protect API data or writes.
- **Why the frontend is blocked:** Client-side access control is not a security
  boundary for customer, order, cost, and inventory data.
- **Routes:** All `/api` routes, especially order, product update,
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
