export type OrderStatus = "pending" | "delivered" | "cancelled";

export const ORDER_STATUSES: readonly OrderStatus[] = [
  "pending",
  "delivered",
  "cancelled",
];

/** Single source for status colors. StatusBadge should read from here too. */
export const ORDER_STATUS_COLOR: Record<OrderStatus, string> = {
  pending: "bg-warning",
  delivered: "bg-success",
  cancelled: "bg-destructive",
};
