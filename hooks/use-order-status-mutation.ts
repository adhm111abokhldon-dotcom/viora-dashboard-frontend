"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { cancelOrder, deliverOrder, updateOrder } from "@/lib/api";
import { invalidateOrder } from "@/lib/invalidate";
import { useAppToast } from "@/lib/toast";

type OrderAction =
  | { id: number; action: "deliver" | "cancel" }
  | { id: number; action: "collection"; received: boolean };

export function useOrderStatusMutation() {
  const queryClient = useQueryClient();
  const toast = useAppToast();

  return useMutation({
    mutationFn: (change: OrderAction) => {
      if (change.action === "collection") {
        return updateOrder(change.id, { isPaymentReceived: change.received });
      }
      return change.action === "deliver" ? deliverOrder(change.id) : cancelOrder(change.id);
    },
    onSuccess: async (_order, { action, id }) => {
      const messages = {
        collection: "orderUpdated",
        deliver: "orderMarkedDelivered",
        cancel: "orderCancelled",
      } as const;
      toast.success(messages[action]);
      await invalidateOrder(queryClient, action, id);
    },
    onError: (error, { action }) =>
      toast.error(error, action === "collection" ? "updateOrder" : "updateOrderStatus"),
  });
}
