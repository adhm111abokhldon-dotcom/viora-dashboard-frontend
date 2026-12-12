"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle2, MoreHorizontal, XCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Link } from "@/i18n/navigation";
import type { Order } from "@/lib/api";
import { orderStatusText } from "@/lib/status";
import { useOrderStatusMutation } from "@/hooks/use-order-status-mutation";

export default function OrderActions({ order }: { order: Order }) {
  const mutation = useOrderStatusMutation();
  const isUpdating = mutation.isPending;
  const t = useTranslations("orders.actions");
  const tc = useTranslations("common");
  const [cancelOpen, setCancelOpen] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon"
              className="size-8"
              aria-label={t("aria", { id: order.orderNumber ?? `ORD-${order.id}` })}
              disabled={isUpdating}
            />
          }
        >
          <MoreHorizontal className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          {order.status === "delivered" && (
            <DropdownMenuItem
              disabled={isUpdating}
              onClick={() => mutation.mutate({
                id: order.id,
                action: "collection",
                received: !order.isPaymentReceived,
              })}
            >
              {t(order.isPaymentReceived ? "undoCollection" : "collect")}
            </DropdownMenuItem>
          )}
          {order.status === "pending" && (
            <>
              <DropdownMenuItem render={<Link href={`/orders/${order.id}/edit`} />}>
                {t("edit")}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                disabled={isUpdating}
                onClick={() => mutation.mutate({ id: order.id, action: "deliver" })}
              >
                <CheckCircle2
                  className={`size-4 ${orderStatusText.delivered}`}
                />
                {t("markDelivered")}
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={isUpdating}
                onClick={() => setCancelOpen(true)}
              >
                <XCircle className={`size-4 ${orderStatusText.cancelled}`} />
                {t("cancel")}
              </DropdownMenuItem>
            </>
          )}
          {order.status === "cancelled" && (
            <DropdownMenuItem disabled>{t("noChanges")}</DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("confirmCancel")}</DialogTitle>
            <DialogDescription>
              {t("confirmCancelDescription")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose
              render={<Button variant="outline" disabled={isUpdating} />}
            >
              {tc("cancel")}
            </DialogClose>
            <Button
              variant="destructive"
              disabled={isUpdating}
              onClick={() => {
                mutation.mutate({ id: order.id, action: "cancel" });
                setCancelOpen(false);
              }}
            >
              {t("confirmCancelAction")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
