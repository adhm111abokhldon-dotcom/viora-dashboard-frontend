Viora Store Backend — API Documentation

1. Base Configuration

Local Base URL

http://localhost:4000/api

Server

- Port: "4000"
- Global prefix: "/api"
- Content-Type: "application/json" for JSON requests.
- Multipart endpoints use "multipart/form-data".

Global validation

- Unknown DTO properties are rejected.
- Validation whitelist is enabled.
- Invalid request bodies return "400 Bad Request".

Important security note: No authentication guards or authorization decorators were found on the reviewed controllers. Treat all endpoints as currently unprotected. Do not expose this API publicly with real customer or financial data until access control is implemented.

---

2. Products

See [product API](docs/backend-api-reference.md#products) for direct multipart POST and PATCH, the gallery contract, archive semantics and stock rules.

3. Orders

Base path: "/api/orders"

Order statuses:

- "pending"
- "delivered"
- "cancelled"

POST /orders

Create a new order.

Content-Type: "application/json"

Request body

{
  "customerName": "Test Customer",
  "phone": "70123456",
  "orderId": "TEST001",
  "address": "Beirut, Lebanon",
  "deliveryCost": 4,
  "deliveryCharged": 2,
  "adId": 1,
  "items": [
    {
      "productId": 1,
      "quantity": 2,
      "unitSalePrice": 18
    }
  ]
}

Required fields

- "customerName": String, max 150 characters.
- "phone": String, max 30 characters.
- "orderId": String, max 10 characters.
- "address": Non-empty string.
- "items": Array of order items.

Item validation

- "productId": Positive integer.
- "quantity": Integer, minimum 1.
- "unitSalePrice": Number, minimum 0, max 2 decimals.

Optional fields

- "deliveryCost": Number, minimum 0. Defaults to 4 in service logic.
- "deliveryCharged": Number, minimum 0. Defaults to 0.
- "adId": Positive integer referring to an existing ad.

Business rules

- At least one product is required.
- Products must exist and be available.
- Duplicate product IDs are combined if their sale prices match.
- Stock is deducted during order creation.
- Product cost is snapshotted into the order item.
- New orders start with "pending" status.
- Payment starts as not received.
- The order is created with an automatically generated "orderNumber".

Response: Created order with its items and linked ad.

GET /orders

List orders with filtering and pagination.

Query parameters

Parameter| Type| Default| Description
page| integer| 1| Page number
limit| integer| 10| Results per page, max 100
status| string| —| pending, delivered, cancelled
search| string| —| Customer, phone, order number or order ID
from| date string| —| Created date start
to| date string| —| Created date end
adId| integer| —| Filter by ad
isPaymentReceived| boolean| —| Payment status

Example

GET /api/orders?page=1&limit=10&status=pending&search=Test

Date filtering: Uses "createdAt".

Response

{
  "data": [],
  "meta": {
    "total": 25,
    "page": 1,
    "limit": 10,
    "totalPages": 3
  }
}

GET /orders/:id

Get one order by its database ID.

Example

GET /api/orders/1

Response: Order including items and linked ad.

PATCH /orders/:id

Update an existing order.

Request body: Partial order update.

{
  "customerName": "Updated Customer",
  "phone": "70123456",
  "address": "Beirut",
  "deliveryCost": 4,
  "deliveryCharged": 3,
  "adId": 1,
  "items": [
    {
      "productId": 1,
      "quantity": 1,
      "unitSalePrice": 18
    }
  ],
  "isPaymentReceived": true
}

Optional fields

- "customerName"
- "orderId"
- "phone"
- "address"
- "deliveryCost"
- "deliveryCharged"
- "adId"
- "items"
- "status"
- "isPaymentReceived"

The item validation rules are the same as order creation.

Business rules

- Cancelled orders cannot be modified.
- Delivered orders accept customerName, phone, address, orderId (up to 24 characters) and adId (null to unlink). Send isPaymentReceived separately.
- Imported orders use the same endpoint. Their external orderId is editable. Import keys remain fixed.
- Inventory is reconciled when order items change.

PATCH /orders/:id/deliver

Mark a pending order as delivered.

Example

PATCH /api/orders/1/deliver

Rules

- Only pending orders can be delivered.
- Sets the status to "delivered".
- Sets "deliveredAt".

Response: Updated order.

PATCH /orders/:id/cancel

Cancel a pending or delivered order.

Example

PATCH /api/orders/1/cancel

Rules

- Pending and delivered orders can be cancelled.
- Restores the reserved product stock.
- Repeated cancellation of an already cancelled order is handled without repeating the stock restoration.

Response: Updated order.

---

5. Ads

Base path: "/api/ads"

POST /ads/sync

Synchronize ads and daily advertising spend from Windsor.ai.

Request body: None.

Example

POST /api/ads/sync

Configuration required

- "WINDSOR_API_KEY"
- "WINDSOR_FACEBOOK_ACCOUNT_ID"

Optional configuration

- "WINDSOR_SYNC_START_DATE": Defaults to "2026-01-01".
- "WINDSOR_AED_TO_USD_RATE": Defaults to "3.67".

The sync end date is calculated using the "Asia/Beirut" timezone.

Business rules

- Fetches ad details and daily spend from Windsor.
- Converts supported USD and AED spend to USD.
- Upserts ads using "externalAdId".
- Upserts daily spend using "adId + date".
- Re-running the sync updates existing records rather than creating duplicates.

Response shape

{
  "syncedAds": 10,
  "syncedAt": "2026-12-09T10:00:00.000Z",
  "data": []
}

Important: This endpoint modifies ad and spend records. Test it only with valid Windsor configuration.

GET /ads

Get all ads with advertising and profit metrics.

Example

GET /api/ads

Response: Array of ad records with metrics such as:

- "totalSpend"
- "windsorAdvertisingSpend"
- "advertisingSpendCoverage"
- "deliveredOrdersCount"
- "ordersProfit"
- "netProfit"

Spend metrics are based on synchronized Windsor daily records.

GET /ads/:id

Get one ad by its internal database ID.

Example

GET /api/ads/1

Response: Ad entity with the same calculated metrics as the list endpoint.

---

6. Advertising Performance

Base path: "/api/advertising-performance"

GET /advertising-performance

Get performance data for all ads.

Query parameters

Parameter| Type| Default
range| string| last-7-days
from| date| —
to| date| —
page| integer| 1
limit| integer| 50

Example

GET /api/advertising-performance?range=last-30-days&page=1&limit=20

The page and limit are passed to the service for each ad's linked-order pagination. They do not paginate the list of ads itself.

GET /advertising-performance/:adId

Get detailed performance for one ad.

Path parameter

- "adId": Internal database ad ID.

Query parameters

- "range"
- "from"
- "to"
- "page"
- "limit"

Example

GET /api/advertising-performance/1?range=last-30-days&page=1&limit=20

Supported range presets

- "today"
- "yesterday"
- "last-7-days"
- "last-30-days"
- "this-month"
- "last-month"
- "max"
- "custom"

Aliases:

- "all"
- "all-time"
- "thismonth"
- "lastmonth"

For a custom range, both "from" and "to" are required.

Example:

GET /api/advertising-performance/1?range=custom&from=2026-12-01&to=2026-12-09

Date rules

- Order date filtering uses "createdAt".
- Windsor spend uses its daily spend date.
- Reporting timezone: "Asia/Beirut".

Response includes

- Ad ID and selected period.
- Date basis metadata.
- Summary metrics.
- Daily performance data.
- Product performance.
- Linked orders.
- Linked-order pagination metadata.

Some Meta metrics such as clicks, messages and cost per message are currently returned as "null", because this service does not populate them.

---

7. Reports

Base path: "/api/reports"

All report endpoints support the same date range presets described in Advertising Performance.

Default range: "last-7-days".

GET /reports

Get the main business and financial summary.

Example

GET /api/reports?range=last-30-days

Response includes

- Order status counts.
- Total orders.
- Delivered orders.
- Product revenue and cost.
- Actual delivery cost.
- Delivery charged to customers.
- Profit before advertising.
- Windsor advertising spend.
- Allocated and unallocated advertising spend.
- Net profit after advertising.
- Product count.
- Date basis.

GET /reports/delivery-metrics

Get delivery performance metrics.

Example

GET /api/reports/delivery-metrics?range=this-month

Response includes

- "deliveredOrders"
- "totalDeliveryCost"
- "totalDeliveryCharged"
- "deliveryRate"
- "dateBasis"

GET /reports/top-products

Get top products by revenue.

Query parameters

- "range"
- "from"
- "to"
- "limit": Default 5.

Example

GET /api/reports/top-products?range=last-30-days&limit=10

GET /reports/product-performance

Get product rankings by units, revenue and profit.

Query parameters

- "range"
- "from"
- "to"
- "limit": Default 5.

Example

GET /api/reports/product-performance?range=this-month&limit=10

Response includes

- "byUnits"
- "byRevenue"
- "byProfit"
- Advertising spend coverage.
- Date basis.

GET /reports/sales-by-day

Get daily sales, costs and profit.

Example

GET /api/reports/sales-by-day?range=last-7-days

Response includes per day

- Sales.
- Product revenue.
- Delivery charged.
- Product cost.
- Delivery cost.
- Profit before advertising.
- Windsor advertising spend.
- Net profit after advertising.
- Date basis.

GET /reports/ad-performance/:adId

Get detailed performance for one ad through the reporting route.

Example

GET /api/reports/ad-performance/1?range=last-30-days

This endpoint returns the ad performance service result with report range metadata.

---

8. Inventory

Active stock and alerts use `GET /api/inventory`. Paginated historical movements use `GET /api/inventory/movements?productId=17&page=1&limit=20`, including archived products. The movement type `purchase` remains supported for old records.

9. Root / Health Check

GET /

Example

GET http://localhost:4000/api

Returns the application's hello response.

---

10. Recommended Testing Sequence

Use this order to avoid breaking inventory or creating inconsistent test data.

1. "GET /" — Verify the server is running.
2. "GET /products" — Inspect existing products and IDs.
3. "GET /ads" — Inspect existing ads and IDs.
4. "POST /ads/sync" — Run only if Windsor configuration is ready.
5. "GET /orders" — Inspect existing orders.
6. "POST /orders" — Create a test order using an available product and valid ad ID.
7. "GET /orders/:id" — Verify the created order.
8. "PATCH /orders/:id" — Test a safe update.
9. "PATCH /orders/:id/deliver" — Test delivery.
10. "GET /reports" — Verify financial calculations.
11. "GET /advertising-performance/:adId" — Verify ad-linked calculations.
12. "PATCH /orders/:id/cancel" — Test cancellation using a separate pending order.

Warning: Orders, product changes, delivery, cancellation and Windsor sync mutate data. Use disposable test records and verify stock before and after each operation.

---

11. Current Implementation Gaps

These are important when interpreting the API:

3. "GET /products" and "GET /products/:slug" return full product entities, including internal cost and stock fields.
5. Ads list has no pagination or search query parameters.
6. Advertising Performance's "page" and "limit" paginate linked orders, not the list of ads.
7. Some Meta advertising metrics are not populated and are returned as null.
8. No authentication or role-based authorization was found on the reviewed routes.
9. The root "main.ts" enables CORS for "http://localhost:4000"; this is separate from the API base URL.
10. The global validation pipe enables whitelist and forbidNonWhitelisted, but does not explicitly enable "transform: true".

This document describes the current controller and service implementation. It does not imply that unimplemented endpoints or features are available.

12. Frontend Integration Boundaries

- Products support direct creation, editing and confirmed archive.
- Orders can be created, updated, delivered, and cancelled. No order deletion endpoint is documented; cancellation is the supported action for stopping a pending order.
- Ads are records exposed through "/ads" and advertising-performance routes. Campaign management routes from older frontend versions are not part of this API contract.
- Inventory history includes prior invoices and manual adjustments.
- Report and advertising-performance responses are described by their concepts, but several nested response field names are not specified here. The frontend must use the backend DTO contract before rendering or calculating those metrics.