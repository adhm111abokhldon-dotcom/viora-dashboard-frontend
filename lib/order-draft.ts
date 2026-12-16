import type { Order, OrderItem, Product } from "./api";
import { toMetric } from "./metrics";

export type OrderLine = {
  key: number;
  productId: string;
  quantity: string;
  unitSalePrice: string;
};

// Match Nest FinanceService.toCents before multiplying by quantity.
function cents(value: unknown) {
  const amount = toMetric(value);
  if (amount === undefined || amount < 0) return null;
  const [digits, exponent = "0"] = amount.toString().split("e");
  return Math.round(Number(`${digits}e${Number(exponent) + 2}`));
}

export function calculateDraft(
  lines: OrderLine[],
  products: Map<number, Product>,
  deliveryCharged: number | string,
  deliveryCost: number | string,
  saved: OrderItem[] = [],
) {
  const snapshots = new Map(saved.map((item) => [item.productId, item]));
  const requested = new Map<number, number>();
  const prices = new Map<number, number>();
  let problem:
    "invalidQuantity" | "differentPrices" | "incompleteLine" | undefined;
  let sales: number | null = 0;
  let cost: number | null = 0;
  const subtotals = lines.map((line) => {
    const id = Number(line.productId);
    const product = products.get(id);
    const original = snapshots.get(id);
    const quantity = Number(line.quantity);
    const count = (requested.get(id) ?? 0) + quantity;
    requested.set(id, count);
    const available = product?.isAvailable ? product.stockQuantity : 0;
    const price = cents(line.unitSalePrice);
    const valid = Number.isSafeInteger(quantity) && quantity >= 1;
    if (!id || price === null) problem ??= "incompleteLine";
    else if (
      !valid ||
      !Number.isSafeInteger(count) ||
      (available !== undefined && count > (original?.quantity ?? 0) + available)
    ) {
      problem ??= "invalidQuantity";
    } else if (prices.has(id) && prices.get(id) !== price) {
      problem ??= "differentPrices";
    } else prices.set(id, price);

    // A missing historical cost must not fall back to today's catalog price.
    const unitCost = cents(original ? original.unitCost : product?.costPrice);
    const subtotal = id && valid && price !== null ? price * quantity : null;
    sales = sales === null || subtotal === null ? null : sales + subtotal;
    cost =
      cost === null || !valid || unitCost === null
        ? null
        : cost + unitCost * quantity;
    return subtotal;
  });
  const charged = cents(deliveryCharged);
  const delivery = cents(deliveryCost);
  const total = sales === null || charged === null ? null : sales + charged;
  const profit =
    total === null || cost === null || delivery === null
      ? null
      : total - cost - delivery;
  return { problem, subtotals, sales, cost, charged, delivery, total, profit };
}

// A delivered order is a snapshot. Two lines can have different costs even
// when they refer to the same catalog product.
export function savedSummary(order: Order) {
  const subtotals = order.items.map((item) => {
    const price = cents(item.unitSalePrice);
    return price === null ? null : price * item.quantity;
  });
  const sum = (values: (number | null)[]) =>
    values.reduce<number | null>(
      (total, value) =>
        total === null || value === null ? null : total + value,
      0,
    );
  const cost = sum(
    order.items.map((item) => {
      const price = cents(item.unitCost);
      return price === null ? null : price * item.quantity;
    }),
  );
  const total = cents(order.totalAmount);
  const delivery = cents(order.deliveryCost);
  return {
    problem: undefined,
    subtotals,
    sales: sum(subtotals),
    cost,
    charged: cents(order.deliveryCharged),
    delivery,
    total,
    profit:
      total === null || cost === null || delivery === null
        ? null
        : total - cost - delivery,
  };
}
