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

Base path: "/api/products"

GET /products

Get all products, including related images.

Query parameters: None.

Example

GET http://localhost:4000/api/products

Response: Array of product entities, including fields such as:

[
  {
    "id": 1,
    "name": "Example Product",
    "productNumber": "PRD-1",
    "brand": "Example Brand",
    "slug": "example-product",
    "costPrice": "5.00",
    "defaultSalePrice": "18.00",
    "stockQuantity": 20,
    "isVisible": true,
    "isAvailable": true,
    "images": []
  }
]

Note: This endpoint returns internal product fields such as "costPrice" and "stockQuantity". Do not treat it as a safe public storefront endpoint.

GET /products/search

Search products by name, brand, or description.

Query parameters

Parameter| Type| Required| Default
name| string| No| Empty string

Example

GET /api/products/search?name=345

An empty search returns an empty array.

Response: Array of matching product entities with images.

GET /products/:slug

Get a product by its slug.

Path parameter

- "slug": Product slug.

Example

GET /api/products/345-cream

Response: Product entity with related images.

Important: The controller calls "findOneBySlug(slug)" without enabling the "visibleOnly" option. It can therefore return products regardless of storefront visibility, and returns the full entity including internal fields.

PATCH /products/:slug

Update product details and manage product images.

Content-Type: "multipart/form-data"

Form fields

Field| Type| Required
data| JSON string| Yes
files| File array| No

The "data" field contains:

{
  "product": {
    "name": "Updated Product Name",
    "brand": "Brand",
    "defaultSalePrice": 18,
    "shortDescription": "Short description",
    "description": "Full description",
    "benefits": "Benefits",
    "ingredients": "Ingredients",
    "howToUse": "How to use",
    "size": 50,
    "sizeUnit": "ml",
    "isVisible": true
  },
  "images": {
    "deleteIds": [4],
    "updates": [
      {
        "id": 2,
        "type": "main",
        "sortOrder": 0
      }
    ],
    "additions": [
      {
        "fileIndex": 0,
        "type": "detail",
        "sortOrder": 1
      }
    ]
  }
}

Product update fields

Field| Type| Validation
name| string| Max 150 characters
brand| string or null| Max 100 characters
slug| string| Max 180 characters
defaultSalePrice| number| Minimum 0, max 2 decimals
shortDescription| string or null| Optional
description| string or null| Optional
benefits| string or null| Optional
ingredients| string or null| Optional
howToUse| string or null| Optional
size| number or null| Minimum 0
sizeUnit| string or null| Max 10 characters
isVisible| boolean| Optional

Image types

- "main"
- "detail"
- "feedback"

Image rules

- Maximum 10 uploaded files.
- Maximum 5 MB per file.
- Accepted formats: JPG, PNG, WEBP.
- "fileIndex" is a zero-based index into the uploaded "files" array.
- Image IDs must belong to the product being updated.

Example response: Updated product entity with its image records.

---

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

4. Purchases

Base path: "/api/purchases"

POST /purchases

Create a purchase, update product costs, and add inventory.

Content-Type: "multipart/form-data"

Form fields

Field| Type| Required
data| JSON string| Yes
invoice| Image file| No

Example "data"

{
  "supplierName": "Korean Supplier",
  "purchaseDate": "2026-12-09",
  "notes": "December shipment",
  "deliveryCost": 10,
  "items": [
    {
      "productId": 1,
      "quantity": 20,
      "unitCost": 5
    },
    {
      "newProduct": {
        "name": "New Serum",
        "brand": "Example Brand",
        "defaultSalePrice": 18
      },
      "quantity": 10,
      "unitCost": 6
    }
  ]
}

Each item must contain exactly one of:

- "productId"
- "newProduct"

Item fields

- "quantity": Positive integer.
- "unitCost": Number, minimum 0, max 2 decimals.

New product fields

- "name": String, max 150 characters.
- "brand": Optional string, max 100 characters.
- "defaultSalePrice": Number, minimum 0, max 2 decimals.

Purchase fields

- "supplierName": String, max 150 characters.
- "purchaseDate": ISO date.
- "notes": Optional string.
- "deliveryCost": Optional number, minimum 0.
- "items": Required array, minimum one item.

Invoice rules

- Maximum 5 MB.
- JPG, PNG, WEBP only.

Business rules

- Existing product cost price is updated.
- New products start with zero stock and hidden visibility.
- Inventory is increased through inventory movements.
- Purchase totals are calculated and stored.
- Invoice is uploaded to Cloudinary when provided.

Response: Created purchase with purchase items and related products.

GET /purchases

List purchases with filters and pagination.

Query parameters

Parameter| Type| Default| Description
page| integer| 1| Page
limit| integer| 10| Results per page, max 100
search| string| —| Purchase number, supplier or product
from| date string| —| Purchase date start
to| date string| —| Purchase date end
supplier| string| —| Supplier name
productId| integer| —| Product filter

Example

GET /api/purchases?page=1&limit=10&supplier=Korean

Response

{
  "data": [],
  "meta": {
    "total": 10,
    "page": 1,
    "limit": 10,
    "totalPages": 1
  }
}

GET /purchases/:id

Get one purchase by ID, including its items and related products.

Example

GET /api/purchases/1

PATCH /purchases/:id

Edit an existing purchase.

Content-Type: "application/json"

Request body: Same purchase data structure as the "data" JSON in POST, but sent directly as JSON.

Important restrictions

- New products cannot be added through purchase editing.
- Existing product IDs cannot be repeated.
- The service reverses the old purchase inventory effect and applies the new items.
- Product cost prices are updated.

Example

{
  "supplierName": "Updated Supplier",
  "purchaseDate": "2026-12-09",
  "notes": "Updated purchase",
  "deliveryCost": 5,
  "items": [
    {
      "productId": 1,
      "quantity": 15,
      "unitCost": 5.5
    }
  ]
}

DELETE /purchases/:id

Delete a purchase.

Example

DELETE /api/purchases/1

Business rules

- Removes purchase items.
- Reverses the stock added by that purchase.
- Deletes the purchase record.

Response

{
  "id": 1
}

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

Base path: "/api/inventory"

GET /inventory

Example

GET /api/inventory

Current implementation response

{}

Important: The current controller returns an empty object. Although the project contains an InventoryService, its stock-changing logic is called internally by orders and purchases. There are currently no public inventory adjustment endpoints in this controller.

---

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
12. "POST /purchases" — Test purchase creation only after recording the initial stock.
13. "GET /purchases" — Verify purchase data.
14. "PATCH /purchases/:id" — Test purchase editing carefully.
15. "DELETE /purchases/:id" — Test deletion only with a disposable test purchase.
16. "PATCH /orders/:id/cancel" — Test cancellation using a separate pending order.

Warning: Orders, purchases, delivery, cancellation and Windsor sync mutate data. Use disposable test records and verify stock before and after each operation.

---

11. Current Implementation Gaps

These are important when interpreting the API:

1. There is no "POST /products" endpoint, even though a create-product DTO exists.
2. There is no public storefront products controller route. Storefront helper methods exist in the service but are not exposed by the reviewed controller.
3. "GET /products" and "GET /products/:slug" return full product entities, including internal cost and stock fields.
4. The inventory controller currently returns "{}" and has no stock adjustment routes.
5. Ads list has no pagination or search query parameters.
6. Advertising Performance's "page" and "limit" paginate linked orders, not the list of ads.
7. Some Meta advertising metrics are not populated and are returned as null.
8. No authentication or role-based authorization was found on the reviewed routes.
9. The root "main.ts" enables CORS for "http://localhost:4000"; this is separate from the API base URL.
10. The global validation pipe enables whitelist and forbidNonWhitelisted, but does not explicitly enable "transform: true".

This document describes the current controller and service implementation. It does not imply that unimplemented endpoints or features are available.

12. Frontend Integration Boundaries

- Products can be listed, searched, retrieved by slug, and updated with "PATCH /products/:slug". Product creation and deletion are not exposed by the documented API.
- Orders can be created, updated, delivered, and cancelled. No order deletion endpoint is documented; cancellation is the supported action for stopping a pending order.
- Ads are records exposed through "/ads" and advertising-performance routes. Campaign management routes from older frontend versions are not part of this API contract.
- Purchases support create, list, detail, update, and delete. Invoice upload is supported only during purchase creation.
- Inventory currently exposes only "GET /inventory", whose response is "{}". No inventory analytics or adjustment API should be inferred from this route.
- Report and advertising-performance responses are described by their concepts, but several nested response field names are not specified here. The frontend must use the backend DTO contract before rendering or calculating those metrics.