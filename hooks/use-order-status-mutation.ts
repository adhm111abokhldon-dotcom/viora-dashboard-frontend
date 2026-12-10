"use client";

import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";

import { cancelOrder, deliverOrder } from "@/lib/api";
import { useAppToast } from "@/lib/toast";

export type OrderAction = "deliver" | "cancel";

/** Everything whose numbers change when an order's status changes. */
const ORDER_DEPENDENT_KEYS = [
  ["orders"],
  ["reports"],
  ["dashboard"],
  ["products"],
  ["advertisingPerformance"],
] as const;

export function invalidateOrderDependents(queryClient: QueryClient) {
  return Promise.all(
    ORDER_DEPENDENT_KEYS.map((queryKey) =>
      queryClient.invalidateQueries({ queryKey }),
    ),
  );
}

export function useOrderStatusMutation() {
  const queryClient = useQueryClient();
  const toast = useAppToast();

  return useMutation({
    mutationFn: ({ id, action }: { id: number; action: OrderAction }) =>
      action === "deliver" ? deliverOrder(id) : cancelOrder(id),

    // Awaiting keeps the mutation pending until fresh data is in,
    // so the row can't be clicked again against stale numbers.
    onSuccess: async (_order, { action }) => {
      toast.success(
        action === "deliver" ? "orderMarkedDelivered" : "orderCancelled",
      );
      await invalidateOrderDependents(queryClient);
    },

    onError: (error) => toast.error(error, "updateOrderStatus"),
  });
}
