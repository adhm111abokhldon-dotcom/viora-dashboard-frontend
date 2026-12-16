"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  Ellipsis,
  CheckCircle2,
  Pencil,
  Trash2,
  XCircle,
  Wallet,
} from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { apiErrorMessage } from "@/lib/errors";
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
  onChanged?: (action: "cancel" | "deliver" | "collection" | "delete") => void;
}) {
  const mutation = useOrderStatusMutation();
  const router = useRouter();
  const busy = mutation.isPending;
  const t = useTranslations("orders.actions");
  const op = useTranslations("operations");
  const tc = useTranslations("common");
  const errors = useTranslations("errors");
  const desk = useTranslations("salesDesk");
  const [confirm, setConfirm] = useState<
    "deliver" | "cancel" | "delete" | null
  >(null);
  const { id, status, isPaymentReceived: paid } = order;
  const pending = status === "pending";
  const delivered = status === "delivered";
  const editable = pending || delivered;
  const editLink = <Link href={"/orders/" + id + "/edit"} />;
  const delivery = confirm === "deliver";
  const deleting = confirm === "delete";
  const submit = () => {
    if (!confirm || busy) return;
    mutation.mutate(
      { id, action: confirm },
      {
        onSuccess: () => {
          setConfirm(null);
          onChanged?.(confirm);
          if (deleting && detail) router.replace("/orders");
        },
      },
    );
  };
  const toggle = () => {
    if (!busy && delivered)
      mutation.mutate(
        { id, action: "collection", received: !paid },
        { onSuccess: () => onChanged?.("collection") },
      );
  };
  const label = t("aria", { id: order.orderNumber ?? String(id) });
  const collectionText = t(paid ? "undoCollection" : "collect");
  return (
    <div role="group" aria-label={label} aria-busy={busy}>
      <DropdownMenu>
        <DropdownMenuTrigger
          disabled={busy}
          render={
            <Button
              variant="outline"
              size="icon-lg"
              aria-label={label}
              title={op("actions")}
            />
          }
        >
          <Ellipsis className="size-5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="w-56 [&_[role=menuitem]]:min-h-10"
        >
          {editable && (
            <DropdownMenuItem render={editLink}>
              <Pencil />
              {t("edit")}
            </DropdownMenuItem>
          )}
          {pending && (
            <DropdownMenuItem onClick={() => setConfirm("deliver")}>
              <CheckCircle2 />
              {t("markDelivered")}
            </DropdownMenuItem>
          )}
          {delivered && (
            <DropdownMenuItem onClick={toggle}>
              <Wallet />
              {collectionText}
            </DropdownMenuItem>
          )}
          {(pending || delivered) && (
            <DropdownMenuItem
              variant="destructive"
              onClick={() => setConfirm("cancel")}
            >
              <XCircle />
              {t("cancel")}
            </DropdownMenuItem>
          )}
          {status === "cancelled" && (
            <DropdownMenuItem
              variant="destructive"
              onClick={() => setConfirm("delete")}
            >
              <Trash2 />
              {op("delete")}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog
        open={!!confirm}
        onOpenChange={(open) => {
          if (!open && !busy) {
            mutation.reset();
            setConfirm(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {delivery
                ? desk("confirmDelivery")
                : deleting
                  ? op("confirm")
                  : t("confirmCancel")}{" "}
              · <bdi>{order.orderNumber ?? "ORD-" + id}</bdi>
            </DialogTitle>
            <DialogDescription>
              {delivery
                ? desk("deliverNote")
                : deleting
                  ? op("recover")
                  : t("confirmCancelDescription")}
            </DialogDescription>
          </DialogHeader>
          {mutation.error && (
            <p role="alert" className="text-sm text-destructive">
              {apiErrorMessage(
                mutation.error,
                errors,
                deleting ? op("failed") : errors("updateOrderStatus"),
              )}
            </p>
          )}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" disabled={busy} />}>
              {delivery ? tc("cancel") : desk("keep")}
            </DialogClose>
            <Button
              variant={delivery ? "default" : "destructive"}
              disabled={busy}
              onClick={submit}
            >
              {busy
                ? op("working")
                : delivery
                  ? t("markDelivered")
                  : deleting
                    ? op("delete")
                    : t("confirmCancelAction")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
