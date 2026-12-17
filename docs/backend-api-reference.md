# Backend API Reference

Product and inventory contracts follow the direct product workflow on dev.

## API overview

- NestJS API; listen port `4000`.
- Global prefix: `/api`.
- Base URL example: `http://localhost:4000/api`.
- CORS is configured for `http://localhost:3000`.
- No authentication guard or public auth module is implemented.
- Global `ValidationPipe`: `whitelist: true`, `forbidNonWhitelisted: true`.
- PostgreSQL and TypeORM; migration startup depends on the environment and `synchronize` is disabled.
- JSON is the normal response format. Validation failures are Nest-style objects or validation arrays. Network and 5xx errors must be handled by the frontend.
- Paginated list responses use:

```json
{
  "data": [],
  "meta": { "total": 0, "page": 1, "limit": 20, "totalPages": 0 }
}
```

## Products

All paths below include the API prefix. Product reads cover active products only.

- `GET /api/products` returns `{data,meta}` with admin fields. Filters are `search` (alias `name`), `brand`, `isAvailable`, `isVisible`, `stockStatus`, `page` (1) and `limit` (20, maximum 100). Search matches name, product number, brand or description. Use `in_stock` for more than 10 units, `low_stock` for 1–10 or `out_of_stock` for zero.
- `GET /api/inventory/summary` returns e.g. `{"products":6,"units":20,"lowStock":2,"outOfStock":3,"stockValue":"125.50"}`. The decimal string `stockValue` sums current unit cost times available quantity across all non-archived products, including hidden products. Search, stock filters and pagination do not affect this summary. Empty inventory returns `"0.00"`.
- `GET /api/products/search?name=serum` returns an array of admin products. An empty query returns an empty array. `GET /api/products/:slug` returns one admin product.
- `GET /api/products/storefront` and `GET /api/products/storefront/:slug` only show visible products. Images are URL strings. Internal stock, cost and visibility are omitted.

### Create and update

`POST /api/products` returns 201. `PATCH /api/products/:slug` returns 200. Both use multipart/form-data with one `data` field containing a JSON string and optional repeated `files` entries. Example creation with one image

```json
{"product":{"name":"Rose Serum","costPrice":4.75,"defaultSalePrice":12.5,"stockQuantity":8,"isVisible":false},"images":{"additions":[{"fileIndex":0,"type":"main","sortOrder":0}]}}
```

- Creation requires nonblank `name` (up to 150 characters), `costPrice` and `defaultSalePrice` (JSON numbers from 0 through 99999999.99 with up to two decimal places), and `stockQuantity` (integer from 0 through 2147483647). The server assigns `PRD-<id>` and a unique slug, reserving archived slugs too. Do not send productNumber, slug, archivedAt or isAvailable on create.
- Optional fields include `isVisible` (boolean, initially false) and nullable `brand` (100 characters), `shortDescription`, `description`, `benefits`, `ingredients`, `howToUse`, `size` (nonnegative number with up to two decimals) and `sizeUnit` (10 characters). Visibility is independent of availability. Positive active stock enables ordering.
- On PATCH, send a `product` object and omit unchanged fields. For example `{"product":{"costPrice":5.25,"stockQuantity":6}}` sets the absolute available quantity. Only changes in stock create signed `manual_adjustment` movements, including positive opening stock. Retained order lines keep their recorded costs. A PATCH may set a unique lowercase alphanumeric slug with single hyphen separators, up to 180 characters. The slugs `search`, `storefront` and `add-product` are reserved.
- Images are optional. Each new file needs one `images.additions` entry with its unique zero-based `fileIndex`, `type` (main, detail or feedback) and optional nonnegative integer `sortOrder` (default 0). Maximum 10 JPEG, PNG or WebP uploads per request, 5 MiB each. To edit existing images, use `images.updates` with image ID and optional type and sortOrder, or `images.deleteIds` for removal. Example gallery patch with no uploads is `{"product":{},"images":{"updates":[{"id":31,"sortOrder":0,"type":"main"}],"deleteIds":[32]}}`.

Both writes return the admin product directly. Example selected response fields

```json
{"id":17,"productNumber":"PRD-17","slug":"rose-serum","name":"Rose Serum","costPrice":"4.75","defaultSalePrice":"12.50","stockQuantity":8,"isAvailable":true,"isVisible":false,"images":[{"id":31,"productId":17,"url":"https://example.org/rose.webp","publicId":"rose","type":"main","sortOrder":0}]}
```

### Archive

`DELETE /api/products/:slug` takes no body. Success and retries return 200 with `{"id":17,"archived":true}`. A pending order blocks archival with 409. The server checks for pending lines under the same product lock used for reservations. Archived products retain identity, stock, images, movements and historical order links. A delivered cancellation can return stock once without making an archived product active or available.

Invalid fields return 400, missing or inactive resources return 404 and unique-key races can return 409. Nest error `message` can be text or an array. Refresh catalog, product details and inventory after successful writes. The Purchases API is retired. Historical invoice data and purchase movements are preserved.

## Orders

### `POST /api/orders`

JSON body:

```json
{
  "customerName": "Customer",
  "phone": "030123456",
  "orderId": "EXT-123",
  "address": "Address",
  "deliveryCost": 4,
  "deliveryCharged": 10,
  "adId": 1,
  "items": [
    { "productId": 10, "quantity": 2, "unitSalePrice": 25.5 }
  ]
}
```

`customerName` max 150, `phone` max 30, `orderId` max 10, `address` required, delivery fields >= 0, `adId` positive integer, items array. Creation snapshots product name/cost and reduces stock. No status field is accepted on create.

### `GET /api/orders`

Query: `page` 1+, `limit` 1-100, `status=pending|delivered|cancelled`, `search`, ISO `from`, ISO `to`, positive `adId`, `isPaymentReceived=true|false`.

Returns `{data, meta}`. Each order includes id, `orderNumber` (string such as `ORD-123`, potentially null), `orderId`, customer fields, status, totalAmount, deliveryCost, deliveryCharged, isPaymentReceived, deliveredAt, createdAt, updatedAt, `ad` relation, and `items`. Items include `productName` snapshots and may include a nullable `product` relation.

### `GET /api/orders/:id`

Internal numeric id. Returns the order entity relation data above.

### `PATCH /api/orders/:id`

Supports customer/address/payment/ad/items/delivery fields and `status`. Pending orders may be edited and may transition to delivered/cancelled. Delivered orders accept customerName, phone, address, orderId and adId, or a separate payment-only patch. Use the cancellation endpoint for cancellation. Cancelled orders cannot be modified.

Changing items reconciles stock and snapshots. Cancelling restores stock. Updating delivery fields recalculates `totalAmount` from product sales plus charged delivery; actual delivery cost remains separate.

### `PATCH /api/orders/:id/deliver`

Only pending -> delivered. Sets `deliveredAt`.

### `PATCH /api/orders/:id/cancel`

Only pending or cancelled? A second cancellation is a no-op. Pending cancellation restores stock and sets status to cancelled.

No order delete route exists.

## Inventory

Active stock and alerts use `GET /api/inventory`. Paginated historical movements use `GET /api/inventory/movements?productId=17&page=1&limit=20`, including archived products. The movement type `purchase` remains supported for old records.

## Ads

### `GET /api/ads`

Query: `search`, `status`, `isActive=true|false`, `campaignName`, `adSetName`, `page` default 1, `limit` default 20.

Paginated ad records include internal id, externalAdId, adName, campaign/ad-set fields, status, isActive, totalSpend and Windsor-derived metric fields. A summary is also returned.

### `GET /api/ads/:id`

Returns one ad with Windsor/delivered-order/profit/net-profit fields.

### `POST /api/ads/sync`

Syncs ads and daily spend from Windsor. Requires Windsor API configuration; mutates ad and daily-spend records.

## Advertising Performance

### `GET /api/advertising-performance`

Returns paginated ad performance, ad filter query parameters, date range parameters, and a summary.

### `GET /api/advertising-performance/:adId`

Internal ad id. Returns summary, date period, daily trends, and paginated linked orders. Cost-per-delivered-order is Windsor spend divided by delivered orders and must not be labeled a measured per-order CPA.

### `GET /api/reports/ad-performance/:adId`

Returns a report-style JSON response for an ad; linked navigation must use the internal order `orderId`, not `orderNumber`.

## Reports

Date range query:

- `range=today|yesterday|last-7-days|last-30-days|this-month|last-month|max|custom`
- custom requires both `from` and `to` (`YYYY-MM-DD`)
- default is `last-7-days`.

### `GET /api/reports`

Summary counts and financial totals. Delivered orders are the basis for financial calculations; date metadata uses `createdAt`.

### `GET /api/reports/delivery-metrics`

Delivered order count, actual delivery cost, charged delivery, and delivery rate.

### `GET /api/reports/top-products`

Top revenue products as JSON objects.

### `GET /api/reports/product-performance`

Three sorted arrays: `byUnits`, `byRevenue`, and `byProfit`, plus coverage/date metadata.

### `GET /api/reports/sales-by-day`

Array with date, sales, product revenue/cost, delivery fields, advertising spend, and net profit.

## Frontend integration examples

```ts
get("/api/products?page=1&limit=20&search=bear");
patch("/api/products/bear-slug", multipartData);
post("/api/orders", jsonBody);
patch("/api/orders/42/cancel", noBody);
post("/api/products", multipartData);
get("/api/inventory");
post("/api/ads/sync", noBody);
get("/api/advertising-performance/3?range=last-30-days&page=1&limit=50");
get("/api/reports?range=this-month");
```
