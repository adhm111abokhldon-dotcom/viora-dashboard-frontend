"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle2, Pencil, Trash2, XCircle, Wallet } from "lucide-react";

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
import { Link, useRouter } from "@/i18n/navigation";
import type { Order } from "@/lib/api";
import { useOrderStatusMutation } from "@/hooks/use-order-status-mutation";

export default function OrderActions({
  order,
  detail = false,
  onChanged,
}: {
  order: Order;
  detail?: boolean;
  onChanged?: () => void;
}) {
  const mutation = useOrderStatusMutation();
  const router = useRouter();
  const busy = mutation.isPending;
  const t = useTranslations("orders.actions");
  const op = useTranslations("operations");
  const tc = useTranslations("common");
  const [open, setOpen] = useState(false);
  const deleting = order.status === "cancelled";
  const id = order.id;
  return (
    <div
      className="flex flex-wrap items-center gap-1"
      role="group"
      aria-label={t("aria", { id: order.orderNumber ?? String(id) })}
    >
      {busy && (
        <span role="status" className="text-xs">
          {op("working")}
        </span>
      )}
      {order.status === "delivered" ? (
        <Button
          variant={order.isPaymentReceived ? "outline" : "default"}
          disabled={busy}
          onClick={() =>
            mutation.mutate(
              { id, action: "collection", received: !order.isPaymentReceived },
              { onSuccess: onChanged },
            )
          }
        >
          <Wallet />
          {t(order.isPaymentReceived ? "undoCollection" : "collect")}
        </Button>
      ) : (
        <>
          {!deleting && (
            <>
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                render={<Link href={`/orders/${id}/edit`} />}
              >
                <Pencil />
                {t("edit")}
              </Button>
              <Button
                size="sm"
                variant={detail ? "default" : "outline"}
                disabled={busy}
                onClick={() =>
                  mutation.mutate(
                    { id, action: "deliver" },
                    { onSuccess: onChanged },
                  )
                }
              >
                <CheckCircle2 />
                {t("markDelivered")}
              </Button>
            </>
          )}
          <Button
            size="sm"
            variant="destructive"
            disabled={busy}
            onClick={() => setOpen(true)}
          >
            {deleting ? <Trash2 /> : <XCircle />}
            {deleting ? op("delete") : t("cancel")}
          </Button>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>
                  {deleting ? op("confirm") : t("confirmCancel")} · #{id}
                </DialogTitle>
                <DialogDescription>
                  {deleting ? op("recover") : t("confirmCancelDescription")}
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose
                  render={<Button variant="outline" disabled={busy} />}
                >
                  {tc("cancel")}
                </DialogClose>
                <Button
                  variant="destructive"
                  disabled={busy}
                  onClick={() =>
                    mutation.mutate(
                      { id, action: deleting ? "delete" : "cancel" },
                      {
                        onSuccess: () => {
                          setOpen(false);
                          onChanged?.();
                          if (deleting && detail) router.replace("/orders");
                        },
                      },
                    )
                  }
                >
                  {busy
                    ? op("working")
                    : deleting
                      ? op("delete")
                      : t("confirmCancelAction")}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </>
      )}
    </div>
  );
}
