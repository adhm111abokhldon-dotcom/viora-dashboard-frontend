# Backend API Reference

Verified against the `viora-store-backend` default branch commit `14c1198a` (2026-12-09).

## API overview

- NestJS API; listen port `4000`.
- Global prefix: `/api`.
- Base URL example: `http://localhost:4000/api`.
- CORS is configured for `http://localhost:3000`.
- No authentication guard or public auth module is implemented.
- Global `ValidationPipe`: `whitelist: true`, `forbidNonWhitelisted: true`.
- PostgreSQL and TypeORM; migrations run at startup and `synchronize` is disabled.
- JSON is the normal response format. Validation failures are Nest-style objects or validation arrays. Network and 5xx errors must be handled by the frontend.
- Paginated list responses use:

```json
{
  "data": [],
  "meta": { "total": 0, "page": 1, "limit": 20, "totalPages": 0 }
}
```

## Products

### `GET /api/products`

Query: `search`, `name` (alias for `search`), `brand`, `isAvailable=true|false`, `isVisible=true|false`, `page` (default 1), `limit` (default 20, maximum 100).

Returns public product records with `data` and `meta`. Public serialization includes id, name, productNumber, brand, slug, defaultSalePrice, isAvailable, descriptions, size fields, URL strings in `images`, createdAt, and updatedAt. It does **not** expose costPrice, stockQuantity, or isVisible.

### `GET /api/products/search?name=...`

Returns an array of public product records. An empty name returns `[]`.

### `GET /api/products/:slug`

Returns one public product only when `isVisible=true`. It does not return the backend entity's costPrice, stockQuantity, or isVisible fields.

### `PATCH /api/products/:slug`

Multipart form fields:

- `data`: JSON string matching `ProductUpdateRequestDto`.
- `files`: up to 10 multipart image files, 5 MB each; JPG, PNG, or WEBP.

`product` is required:

- `name`: string, max 150.
- `brand`: string or null, max 100.
- `slug`: string or string? The update DTO accepts it but the service does not apply it.
- `defaultSalePrice`: number, max 2 decimal places, >= 0.
- descriptions and text fields: strings or null.
- `size`: number or null, max 2 decimal places, >= 0.
- `sizeUnit`: string or null, max 10.
- `isVisible`: boolean.

`images` may contain `deleteIds`, `updates`, and `additions`. Existing image IDs/types/sort order are not returned by public serialization, so frontend delete/update operations are currently blocked.

No product create or delete route is implemented in this backend.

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

## Purchases

### `POST /api/purchases`

Multipart form:

- `data`: JSON string.
- `invoice`: optional JPG/PNG/WEBP file, 5 MB.

Data:

```json
{
  "supplierName": "Supplier",
  "purchaseDate": "2026-12-09",
  "notes": "Optional",
  "deliveryCost": 12.5,
  "items": [
    { "productId": 10, "quantity": 5, "unitCost": 8.25 },
    {
      "newProduct": {
        "name": "New Product",
        "brand": "Brand",
        "defaultSalePrice": 20
      },
      "quantity": 3,
      "unitCost": 7
    }
  ]
}
```

Each item requires exactly one of `productId` or `newProduct`. Quantity and unit cost constraints are positive integer/number with up to 2 decimals. Existing products have cost updated and stock increased. New products start unavailable/hidden with zero stock.

### `GET /api/purchases`

Query: `page`, `limit` (1-100), `search`, `from`, `to`, `supplier`, `productId`.

Response contains purchaseNumber, supplierName, purchaseDate, notes, productsCost, deliveryCost, totalCost, invoiceImageUrl, invoicePublicId, referenceNumber, items with product relations, and timestamps.

### `GET /api/purchases/:id`

Numeric id, purchase with item and product relations.

### `PATCH /api/purchases/:id`

JSON body uses `CreatePurchaseDto` shape. Editing is rejected if it includes `newProduct`. Existing purchase stock is reversed and reapplied for the submitted items. Invoice upload is not supported on edit.

### `DELETE /api/purchases/:id`

Removes stock for each item, removes item records, and deletes the purchase.

## Inventory

### `GET /api/inventory`

Returns `{}`. No movement history, stock adjustment, or inventory analytics operation is implemented. Stock changes occur internally during purchase create/edit/delete and order create/update/deliver/cancel.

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
post("/api/purchases", multipartData);
get("/api/inventory");
post("/api/ads/sync", noBody);
get("/api/advertising-performance/3?range=last-30-days&page=1&limit=50");
get("/api/reports?range=this-month");
```
