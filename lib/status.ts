import type { OrderStatus } from "@/lib/api";

/*
 * Centralized order-status styling.
 *
 * Everything is expressed through semantic design tokens
 * (success / warning / destructive) so the exact colours follow the
 * active theme automatically instead of being hardcoded per component.
 */

export const orderStatusBadge: Record<OrderStatus, string> = {
  pending: "border-warning/30 bg-warning/10 text-warning",
  delivered: "border-success/30 bg-success/10 text-success",
  cancelled: "border-destructive/30 bg-destructive/10 text-destructive",
};

export const orderStatusText: Record<OrderStatus, string> = {
  pending: "text-warning",
  delivered: "text-success",
  cancelled: "text-destructive",
};

export const orderStatusDot: Record<OrderStatus, string> = {
  pending: "bg-warning",
  delivered: "bg-success",
  cancelled: "bg-destructive",
};

export function formatCurrency(value: number) {
  return `$${value.toFixed(2)}`;
}
