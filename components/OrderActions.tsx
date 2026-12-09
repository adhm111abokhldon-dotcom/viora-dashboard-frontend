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
import type { Order, OrderStatus } from "@/lib/api";
import { orderStatusText as statusStyles } from "@/lib/status";

type OrderActionsProps = {
  order: Order;
  onStatusChange: (orderId: string, status: OrderStatus) => void;
  isUpdatingStatus: boolean;
};

export default function OrderActions({
  order,
  onStatusChange,
  isUpdatingStatus,
}: OrderActionsProps) {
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
              aria-label={t("aria", { id: order.orderNumber ?? "—" })}
              disabled={isUpdatingStatus}
            />
          }
        >
          <MoreHorizontal className="size-4" />
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem render={<Link href={`/orders/${order._id}/edit`} />}>
            {t("edit")}
          </DropdownMenuItem>

          {order.status === "Pending" && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                disabled={isUpdatingStatus}
                onClick={() => onStatusChange(order._id, "Delivered")}
              >
                <CheckCircle2 className={`size-4 ${statusStyles.Delivered}`} />
                {t("markDelivered")}
              </DropdownMenuItem>

              <DropdownMenuItem
                disabled={isUpdatingStatus}
                onClick={() => setCancelOpen(true)}
              >
                <XCircle className={`size-4 ${statusStyles.Cancelled}`} />
                {t("cancel")}
              </DropdownMenuItem>
            </>
          )}

          {order.status === "Cancelled" && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem disabled>{t("noChanges")}</DropdownMenuItem>
            </>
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
              render={<Button variant="outline" disabled={isUpdatingStatus} />}
            >
              {tc("cancel")}
            </DialogClose>
            <Button
              variant="destructive"
              disabled={isUpdatingStatus}
              onClick={() => {
                onStatusChange(order._id, "Cancelled");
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
