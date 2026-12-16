const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api"
).replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function getErrorMessage(payload: unknown): string | undefined {
  if (typeof payload !== "object" || payload === null || !("message" in payload)) {
    return undefined;
  }

  const { message } = payload;
  if (typeof message === "string" && message.trim()) {
    return message;
  }
  if (
    Array.isArray(message) &&
    message.length > 0 &&
    message.every((item): item is string => typeof item === "string")
  ) {
    return message.join("; ");
  }
  return undefined;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: {
        ...(init?.body !== undefined && !(init.body instanceof FormData)
          ? { "Content-Type": "application/json" }
          : {}),
        ...init?.headers,
      },
    });
  } catch {
    throw new ApiError(
      "Unable to reach the API. Check the service and your network connection.",
      0,
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    payload = undefined;
  }

  if (!response.ok) {
    const message =
      response.status >= 500
        ? "The server could not complete the request. Please try again later."
        : getErrorMessage(payload) ??
          `The request failed with status ${response.status}.`;
    throw new ApiError(message, response.status);
  }

  return payload as T;
}

function jsonBody(value: unknown): string {
  return JSON.stringify(value);
}

function queryString(
  params: Record<string, string | number | undefined>,
): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && String(value).trim() !== "") {
      query.set(key, String(value));
    }
  }
  const serialized = query.toString();
  return serialized ? `?${serialized}` : "";
}

function getArrayResponse<T>(payload: unknown, resource: string): T[] {
  const items = Array.isArray(payload)
    ? payload
    : typeof payload === "object" &&
        payload !== null &&
        "data" in payload &&
        Array.isArray(payload.data)
      ? payload.data
      : undefined;

  if (!items) {
    throw new ApiError(`The API returned an invalid ${resource} response.`, 502);
  }

  return items as T[];
}

export type PaginationMeta = {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type ProductImage = {
  url?: string;
  id?: number;
  type?: "main" | "detail" | "feedback";
  sortOrder?: number;
};

export type Product = {
  id: number;
  name: string;
  productNumber?: string | null;
  brand?: string | null;
  slug: string;
  costPrice?: number | string;
  defaultSalePrice: number | string;
  stockQuantity?: number;
  isVisible?: boolean;
  isAvailable: boolean;
  shortDescription?: string | null;
  description?: string | null;
  benefits?: string | null;
  ingredients?: string | null;
  howToUse?: string | null;
  size?: number | null;
  sizeUnit?: string | null;
  images: Array<string | ProductImage>;
};

export type ProductListResponse = {
  data: Product[];
  meta: PaginationMeta;
};

export type ProductFilters = {
  page?: number;
  limit?: number;
  search?: string;
  brand?: string;
  isAvailable?: boolean;
  isVisible?: boolean;
};

export type ProductUpdateInput = {
  product: {
    name?: string;
    brand?: string | null;
    slug?: string;
    defaultSalePrice?: number;
    stockQuantity?: number;
    shortDescription?: string | null;
    description?: string | null;
    benefits?: string | null;
    ingredients?: string | null;
    howToUse?: string | null;
    size?: number | null;
    sizeUnit?: string | null;
    isVisible?: boolean;
  };
  images?: {
    deleteIds?: number[];
    updates?: Array<{
      id: number;
      type: ProductImage["type"];
      sortOrder: number;
    }>;
    additions?: Array<{
      fileIndex: number;
      type: ProductImage["type"];
      sortOrder: number;
    }>;
  };
};

export async function getProductPage(
  filters: ProductFilters = {},
): Promise<ProductListResponse> {
  return request<ProductListResponse>(
    `/products${queryString({
      page: filters.page,
      limit: filters.limit,
      search: filters.search,
      brand: filters.brand,
      isAvailable:
        filters.isAvailable === undefined
          ? undefined
          : String(filters.isAvailable),
      isVisible:
        filters.isVisible === undefined
          ? undefined
          : String(filters.isVisible),
    })}`,
  );
}

export async function getProducts(): Promise<Product[]> {
  const first = await getProductPage({ page: 1, limit: 100 });
  const products = [...first.data];
  for (let page = 2; page <= first.meta.totalPages; page++) {
    const result = await getProductPage({ page, limit: 100 });
    products.push(...result.data);
  }
  return products;
}

export async function searchProducts(name: string): Promise<Product[]> {
  return getArrayResponse<Product>(
    await request<unknown>(
      `/products/search${queryString({ name: name.trim() })}`,
    ),
    "products",
  );
}

export async function getProductBySlug(slug: string): Promise<Product> {
  return request<Product>(`/products/${encodeURIComponent(slug)}`);
}

export async function updateProduct(
  slug: string,
  input: ProductUpdateInput,
  files: File[] = [],
): Promise<Product> {
  if (files.length > 10) {
    throw new Error("A maximum of 10 image files can be uploaded at once.");
  }
  const body = new FormData();
  body.append("data", JSON.stringify(input));
  for (const file of files) {
    body.append("files", file);
  }
  return request<Product>(`/products/${encodeURIComponent(slug)}`, {
    method: "PATCH",
    body,
  });
}

export type OrderStatus = "pending" | "delivered" | "cancelled";

export type OrderItem = {
  id?: number;
  productId: number;
  productName?: string | null;
  quantity: number;
  unitSalePrice: number | string;
  unitCost: number | string;
  productImageUrl: string | null;
  product?: { name: string; images?: Product["images"] } | null;
};

export type Order = {
  legacyMongoId?: string | null;
  legacyOrderNumber?: string | null;
  id: number;
  orderId: string;
  orderNumber: string | null;
  totalAmount: number | string;
  customerName: string;
  phone: string;
  address: string | null;
  status: OrderStatus;
  deliveryCost: number | string;
  deliveryCharged: number | string;
  ad?: { id: number; adName?: string | null; externalAdId?: string | null } | null;
  adId?: number | null;
  isPaymentReceived: boolean | null;
  items: OrderItem[];
  createdAt: string;
  deliveredAt?: string | null;
};

export type CollectionSummary = {
  count: number;
  amount: string | null;
  deliveryCostTotal: string | null;
};

export type OrderListResponse = {
  data: Order[];
  meta: PaginationMeta;
  collections: Record<"collected" | "uncollected", CollectionSummary>;
};

export type OrderFilters = {
  page?: number;
  limit?: number;
  status?: OrderStatus;
  search?: string;
  from?: string;
  to?: string;
  adId?: number;
  isPaymentReceived?: boolean;
};

export type OrderItemInput = {
  productId: number;
  quantity: number;
  unitSalePrice: number;
};

export type CreateOrderInput = {
  customerName: string;
  phone: string;
  orderId: string;
  address: string;
  items: OrderItemInput[];
  deliveryCost?: number;
  deliveryCharged?: number;
  adId?: number;
};

export type UpdateOrderInput = Partial<Omit<CreateOrderInput, "adId">> & {
  adId?: number | null;
  status?: OrderStatus;
  isPaymentReceived?: boolean;
};

export async function getOrders(
  filters: OrderFilters = {},
): Promise<OrderListResponse> {
  checkDates(filters);
  return request<OrderListResponse>(
    `/orders${queryString({
      page: filters.page,
      limit: filters.limit,
      status: filters.status,
      search: filters.search,
      from: filters.from,
      to: filters.to,
      adId: filters.adId,
      isPaymentReceived:
        filters.isPaymentReceived === undefined
          ? undefined
          : String(filters.isPaymentReceived),
    })}`,
  );
}

export async function getOrder(id: number): Promise<Order> {
  return request<Order>(`/orders/${id}`);
}

export async function createOrder(input: CreateOrderInput): Promise<Order> {
  return request<Order>("/orders", {
    method: "POST",
    body: jsonBody(input),
  });
}

export async function updateOrder(
  id: number,
  input: UpdateOrderInput,
): Promise<Order> {
  return request<Order>(`/orders/${id}`, {
    method: "PATCH",
    body: jsonBody(input),
  });
}

export async function deliverOrder(id: number): Promise<Order> {
  return request<Order>(`/orders/${id}/deliver`, { method: "PATCH" });
}

export async function deleteOrder(id: number) {
  const result = await request<{ id: number; deleted: boolean }>("/orders/" + id, { method: "DELETE" });
  if (!result.deleted || result.id !== id) throw new Error("Deletion was not confirmed");
}

export async function restoreOrder(id: number) {
  const result = await request<{ id: number; deleted: boolean }>("/orders/" + id + "/restore", { method: "PATCH" });
  if (result.deleted !== false || result.id !== id) throw new Error("Restoration was not confirmed");
}

export async function cancelOrder(id: number): Promise<Order> {
  return request<Order>(`/orders/${id}/cancel`, { method: "PATCH" });
}

export type PurchaseItem = {
  id?: number;
  productId: number;
  quantity: number;
  unitCost: number | string;
  product?: { name: string } | null;
};

export type Purchase = {
  id: number;
  purchaseNumber?: string | null;
  supplierName: string;
  purchaseDate: string;
  notes?: string | null;
  productsCost?: number | string;
  deliveryCost: number | string;
  totalCost?: number | string;
  invoiceImageUrl?: string | null;
  invoice?: string | null;
  items: PurchaseItem[];
  createdAt?: string;
};

export type PurchaseListResponse = {
  data: Purchase[];
  meta: PaginationMeta;
};

export type PurchaseFilters = {
  page?: number;
  limit?: number;
  search?: string;
  supplier?: string;
  productId?: number;
  from?: string;
  to?: string;
};

export type NewPurchaseProduct = {
  name: string;
  brand?: string;
  defaultSalePrice: number;
};

export type PurchaseItemInput = {
  quantity: number;
  unitCost: number;
} & (
  | { productId: number; newProduct?: never }
  | { productId?: never; newProduct: NewPurchaseProduct }
);

export type CreatePurchaseInput = {
  supplierName: string;
  purchaseDate: string;
  notes?: string;
  deliveryCost?: number;
  items: PurchaseItemInput[];
};

export type UpdatePurchaseInput = CreatePurchaseInput & {
  items: Array<{
    productId: number;
    quantity: number;
    unitCost: number;
  }>;
};

export async function getPurchases(
  filters: PurchaseFilters = {},
): Promise<PurchaseListResponse> {
  checkDates(filters);
  return request<PurchaseListResponse>(
    `/purchases${queryString({
      page: filters.page,
      limit: filters.limit,
      search: filters.search,
      supplier: filters.supplier,
      productId: filters.productId,
      from: filters.from,
      to: filters.to,
    })}`,
  );
}

export async function getPurchase(id: number): Promise<Purchase> {
  return request<Purchase>(`/purchases/${id}`);
}

export async function createPurchase(
  input: CreatePurchaseInput,
  invoice?: File,
): Promise<Purchase> {
  const body = new FormData();
  body.append("data", JSON.stringify(input));
  if (invoice) {
    body.append("invoice", invoice);
  }
  return request<Purchase>("/purchases", { method: "POST", body });
}

export async function updatePurchase(
  id: number,
  input: UpdatePurchaseInput,
): Promise<Purchase> {
  return request<Purchase>(`/purchases/${id}`, {
    method: "PATCH",
    body: jsonBody(input),
  });
}

export async function deletePurchase(id: number): Promise<void> {
  await request<{ id: number }>(`/purchases/${id}`, { method: "DELETE" });
}

export type Ad = {
  id: number;
  adName?: string | null;
  externalAdId?: string | null;
  campaignId?: string | null;
  campaignName?: string | null;
  adSetId?: string | null;
  adSetName?: string | null;
  status?: "active" | "inactive" | "cancelled";
  isActive?: boolean;
  totalSpend?: number | string | null;
  windsorAdvertisingSpend?: number | string | null;
  advertisingSpendCoverage?: string | null;
  deliveredOrdersCount?: number | null;
  ordersProfit?: number | string | null;
  netProfit?: number | string | null;
};

export type AdsSyncResponse = {
  syncedAds: number;
  syncedAt: string;
  data: unknown[];
};

export type AdFilters = {
  campaignName?: string;
  search?: string;
  status?: "active" | "inactive";
};

export function getAdsPage(page: number, limit: number, filters: AdFilters = {}) {
  return request<{ data: Ad[]; meta: PaginationMeta }>(
    `/ads${queryString({ page, limit, ...filters })}`,
  );
}

// Order forms must retain existing selections, including ads on later pages.
export async function getAds(): Promise<Ad[]> {
  const first = await getAdsPage(1, 100);
  const ads = [...first.data];
  for (let page = 2; page <= first.meta.totalPages; page++) {
    const next = await getAdsPage(page, 100);
    ads.push(...next.data);
  }
  return ads;
}

export async function getAd(id: number): Promise<Ad> {
  return request<Ad>(`/ads/${id}`);
}

export async function syncAds(): Promise<AdsSyncResponse> {
  return request<AdsSyncResponse>("/ads/sync", { method: "POST" });
}

export type ReportRange =
  | "today"
  | "yesterday"
  | "last-7-days"
  | "last-30-days"
  | "this-month"
  | "last-month"
  | "max"
  | "custom";

export type DateRange = {
  range?: ReportRange;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
};

function checkDates({ from, to }: Pick<DateRange, "from" | "to">) {
  if (from && to && from > to) throw new RangeError("Invalid date range");
}

type PerformanceFilters = AdFilters & { adsPage?: number; adsLimit?: number };

function dateRangeQuery(dateRange: DateRange & PerformanceFilters = {}): string {
  checkDates(dateRange);
  const hasFrom = Boolean(dateRange.from);
  const hasTo = Boolean(dateRange.to);
  if (hasFrom !== hasTo) {
    throw new Error("Both from and to dates are required for a custom range.");
  }
  if (hasFrom && hasTo && dateRange.range && dateRange.range !== "custom") {
    throw new Error("Custom dates cannot be combined with a preset range.");
  }
  return queryString({
    range: hasFrom ? "custom" : dateRange.range ?? "last-7-days",
    from: dateRange.from,
    to: dateRange.to,
    adsPage: dateRange.adsPage,
    adsLimit: dateRange.adsLimit,
    search: dateRange.search,
    campaignName: dateRange.campaignName,
    status: dateRange.status,
    page: dateRange.page,
    limit: dateRange.limit,
  });
}

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export type ReportMetric = number | string;

export type SummaryReportResponse = {
  pending: number;
  delivered: number;
  cancelled: number;
  total: number;
  summary: {
    grossUnreceivedAmount?: ReportMetric | null;
    totalOrders: number;
    deliveredOrders: number;
    pendingOrders: number;
    cancelledOrders: number;
    productRevenue: ReportMetric;
    productCost: ReportMetric;
    actualDeliveryCost: ReportMetric;
    deliveryCharged: ReportMetric;
    productProfit: ReportMetric;
    profitBeforeAdvertising: ReportMetric;
    advertisingSpend: ReportMetric;
    allocatedAdvertisingSpend: ReportMetric;
    unallocatedAdvertisingSpend: ReportMetric;
    netProfitAfterAdvertising: ReportMetric;
  };
  dateBasis: string;
  financials: {
    productRevenue: ReportMetric;
    productCost: ReportMetric;
    actualDeliveryCost: ReportMetric;
    deliveryCharged: ReportMetric;
    profitBeforeAdvertising: ReportMetric;
    advertisingSpend: ReportMetric;
    netProfitAfterAdvertising: ReportMetric;
  };
  productCount: number;
  preset?: string;
  range?: string;
};

export type DeliveryReportResponse = {
  deliveredOrders: number;
  totalDeliveryCost: ReportMetric;
  totalDeliveryCharged: ReportMetric;
  deliveryRate: ReportMetric;
  dateBasis: string;
  preset?: string;
  range?: string;
};

export type SalesByDayReportItem = {
  date: string;
  sales: ReportMetric;
  productRevenue: ReportMetric;
  deliveryCharged: ReportMetric;
  productCost: ReportMetric;
  deliveryCost: ReportMetric;
  profitBeforeAdvertising: ReportMetric;
  windsorAdvertisingSpend: ReportMetric;
  advertisingSpend: ReportMetric;
  netProfitAfterAdvertising: ReportMetric;
  dateBasis?: string;
  advertisingSpendDateBasis?: string;
};

export type ProductPerformanceReportResponse = {
  byUnits: JsonValue[];
  byRevenue: JsonValue[];
  byProfit: JsonValue[];
  advertisingSpendCoverage: string;
  dateBasis: string;
  preset: string;
  range: string;
};

export type AdvertisingPerformanceSummary = {
  costPerDeliveredOrder?: ReportMetric | null;
  adCount: number;
  linkedOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  pendingOrders: number;
  productRevenue: ReportMetric;
  productCost: ReportMetric;
  actualDeliveryCost: ReportMetric;
  deliveryCharged: ReportMetric;
  profitBeforeAdvertising: ReportMetric;
  advertisingSpend: ReportMetric;
  allocatedAdvertisingSpend: ReportMetric;
  unallocatedAdvertisingSpend: ReportMetric;
  netProfitAfterAdvertising: ReportMetric;
};

export type AdvertisingPerformanceListResponse = {
  campaigns?: (AdvertisingPerformanceSummary & {
    campaignId: string | null;
    campaignName: string | null;
  })[];
  data: JsonValue[];
  meta: PaginationMeta;
  summary: AdvertisingPerformanceSummary;
};

export async function getSummaryReport(
  dateRange: DateRange = {},
): Promise<SummaryReportResponse> {
  return request<SummaryReportResponse>(`/reports${dateRangeQuery(dateRange)}`);
}

export async function getDeliveryReport(
  dateRange: DateRange = {},
): Promise<DeliveryReportResponse> {
  return request<DeliveryReportResponse>(
    `/reports/delivery-metrics${dateRangeQuery(dateRange)}`,
  );
}

export async function getTopProductsReport(
  dateRange: DateRange = {},
): Promise<JsonValue> {
  return request<JsonValue>(
    `/reports/top-products${dateRangeQuery(dateRange)}`,
  );
}

export async function getProductPerformanceReport(
  dateRange: DateRange = {},
): Promise<ProductPerformanceReportResponse> {
  return request<ProductPerformanceReportResponse>(
    `/reports/product-performance${dateRangeQuery(dateRange)}`,
  );
}

export async function getSalesByDayReport(
  dateRange: DateRange = {},
): Promise<SalesByDayReportItem[]> {
  return request<SalesByDayReportItem[]>(
    `/reports/sales-by-day${dateRangeQuery(dateRange)}`,
  );
}

export async function getAdPerformanceReport(
  adId: number,
  dateRange: DateRange = {},
): Promise<JsonValue> {
  return request<JsonValue>(
    `/reports/ad-performance/${adId}${dateRangeQuery(dateRange)}`,
  );
}

export async function getAdvertisingPerformance(
  adId: number,
  dateRange: DateRange = {},
): Promise<JsonValue> {
  return request<JsonValue>(
    `/advertising-performance/${adId}${dateRangeQuery(dateRange)}`,
  );
}

export async function getAdvertisingPerformanceList(
  dateRange: DateRange & PerformanceFilters = {},
): Promise<AdvertisingPerformanceListResponse> {
  return request<AdvertisingPerformanceListResponse>(
    `/advertising-performance${dateRangeQuery(dateRange)}`,
  );
}

export type InventoryStockStatus = "out_of_stock" | "low_stock" | "in_stock";

export type InventoryStockItem = {
  productImageUrl: string | null;
  id: number;
  name: string;
  productNumber: string | null;
  stockQuantity: number;
  isAvailable: boolean;
  stockStatus: InventoryStockStatus;
};

export type InventoryMovement = {
  id: number;
  productId: number;
  quantityChange: number;
  type: "purchase" | "order" | "order_update" | "order_cancel" | "manual_adjustment";
  referenceId: number | null;
  reason: string | null;
  createdAt: string;
  product?: Pick<Product, "id" | "name" | "slug" | "productNumber"> | null;
};

export type InventoryMovementListResponse = {
  data: InventoryMovement[];
  meta: PaginationMeta;
};

export async function getInventory(): Promise<InventoryStockItem[]> {
  return request<InventoryStockItem[]>("/inventory");
}

export async function getInventoryMovements(
  productId?: number,
  page = 1,
  limit = 20,
): Promise<InventoryMovementListResponse> {
  return request<InventoryMovementListResponse>(
    `/inventory/movements${queryString({ productId, page, limit })}`,
  );
}
