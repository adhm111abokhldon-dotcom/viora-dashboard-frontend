"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { toast as notify } from "sonner";
import { useTranslations } from "next-intl";
import { deleteOrder, cancelOrder, deliverOrder, updateOrder } from "@/lib/api";
import { invalidateOrder } from "@/lib/invalidate";
import { useAppToast } from "@/lib/toast";

type OrderAction =
  | { id: number; action: "deliver" | "cancel" | "delete" }
  | { id: number; action: "collection"; received: boolean };

export function useOrderStatusMutation() {
  const queryClient = useQueryClient();
  const op = useTranslations("operations");
  const toast = useAppToast();

  return useMutation({
    mutationFn: async (change: OrderAction) => {
      if (change.action === "delete") return deleteOrder(change.id);
      if (change.action === "collection") {
        return updateOrder(change.id, { isPaymentReceived: change.received });
      }
      return change.action === "deliver"
        ? deliverOrder(change.id)
        : cancelOrder(change.id);
    },
    onSuccess: async (_order, change) => {
      const { action, id } = change;
      if (action === "delete") notify.success(op("deleted", { id }));
      else if (action === "collection")
        notify.success(op(change.received ? "collected" : "undone"));
      else
        toast.success(
          action === "deliver" ? "orderMarkedDelivered" : "orderCancelled",
        );
      await invalidateOrder(queryClient, action, id);
    },
    onError: (error, { action }) =>
      action === "delete"
        ? notify.error(op("failed"))
        : toast.error(
            error,
            action === "collection" ? "updateOrder" : "updateOrderStatus",
          ),
  });
}
